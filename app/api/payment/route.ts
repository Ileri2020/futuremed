import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import crypto from "crypto";
import axios from "axios";
import { sendOrderNotification, sendPaymentConfirmationEmail } from "@/lib/nodemailer";
import { auth } from "@/auth";
import { notifyPaidPrescriptionOrder } from "@/lib/pharmacy-review";
import { getOpenMapDeliveryQuote, MapProviderError } from "@/lib/open-maps";
import { getProductPrice } from "@/lib/stock-pricing";
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval";


function generateTxRef() {
  return `HC-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
}

export async function POST(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action");
    const body = await req.json();
    const session = await auth();
    const sessionUser = session?.user as { id?: string; role?: string } | undefined;
    if (!sessionUser?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const isStaff = sessionUser.role === "admin" || sessionUser.role === "staff";

    // ---------------- CONFIRM PAYMENT ----------------
    if (action === "confirm") {
      const { tx_ref: confirm_tx_ref, method } = body;
      if (!confirm_tx_ref) return NextResponse.json({ error: "tx_ref is required" }, { status: 400 });
      const existingPayment = await prisma.payment.findUnique({
        where: { tx_ref: confirm_tx_ref },
        select: { cart: { select: { userId: true, status: true } } },
      });
      if (!existingPayment) return NextResponse.json({ error: "Transaction not found" }, { status: 404 });
      if (!isStaff && existingPayment.cart.userId !== sessionUser.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      if (existingPayment.cart.status === "paid" || existingPayment.cart.status === "completed") {
        return NextResponse.json({ success: true, message: "Payment was already verified." });
      }

      // Verification Logic
      let isVerified = false;

      if (method === 'monnify') {
        try {
          const apiKey = process.env.NEXT_PUBLIC_MONNIFY_API_KEY;
          const secretKey = process.env.MONNIFY_SECRET_KEY;
          
          if (apiKey && secretKey) {
            // Get Access Token
            const authRes = await axios.post("https://api.monnify.com/api/v1/auth/login", {}, {
              headers: {
                Authorization: `Basic ${Buffer.from(`${apiKey}:${secretKey}`).toString("base64")}`
              }
            });
            const token = authRes.data.responseBody.accessToken;

            // Verify Transaction
            const verifyRes = await axios.get(`https://api.monnify.com/api/v2/transactions/verify/${confirm_tx_ref}`, {
              headers: { Authorization: `Bearer ${token}` }
            });

            if (verifyRes.data.responseBody.paymentStatus === 'PAID') {
              const payment = await prisma.payment.findUnique({ where: { tx_ref: confirm_tx_ref } });
              const paidAmount = verifyRes.data.responseBody.amount;
              const expectedAmount = payment?.amount || 0;
              
              if (paidAmount >= expectedAmount) {
                isVerified = true;
              } else {
                console.error(`Amount mismatch: Paid ₦${paidAmount}, Expected ₦${expectedAmount}`);
                return NextResponse.json({ success: false, message: "Amount mismatch detected" });
              }
            }
          } else {
            console.error("Monnify verification keys are not configured.");
            return NextResponse.json(
              { success: false, message: "Payment verification is unavailable. Please contact the pharmacy." },
              { status: 503 }
            );
          }
        } catch (err) {
          console.error("Monnify verification error:", err);
          // Return failure if verification fails
          return NextResponse.json({ success: false, message: "Verification failed" });
        }
      } else if (method === 'flutterwave') {
        return NextResponse.json(
          { success: false, message: "This payment method is not available." },
          { status: 400 }
        );
      } else if (method === 'manual_transfer') {
        const payment = await prisma.payment.findUnique({ where: { tx_ref: confirm_tx_ref } });
        if (payment) {
          await prisma.cart.update({
            where: { id: payment.cartId },
            data: { status: "unconfirmed" },
          });
          await prisma.payment.update({
            where: { tx_ref: confirm_tx_ref },
            data: { method: "manual_transfer" }
          });

          // Notify Admin
          const adminEmail = process.env.GOOGLE_EMAIL ?? 'adepojuololade2020@gmail.com';
          await sendOrderNotification(adminEmail, {
            status: "unconfirmed",
            tx_ref: confirm_tx_ref,
            amount: payment.amount,
            method: "Bank Transfer",
            payeeName: "Customer"
          });

          return NextResponse.json({ success: true, message: "Manual transfer noted" });
        }
      }

      if (isVerified) {
        const payment = await prisma.payment.findUnique({ 
          where: { tx_ref: confirm_tx_ref },
          include: { 
            cart: {
              include: {
                user: true,
                products: {
                  include: { product: true }
                }
              }
            }
          }
        });

        if (payment && payment.cart) {
          const invalidItem = payment.cart.products.find(
            (item) => !item.isSpecial && item.productId && (!Number.isFinite(item.unitPrice) || item.unitPrice <= 0)
          );
          if (invalidItem) {
            return NextResponse.json(
              { success: false, message: "This order contains a product without a valid price." },
              { status: 400 }
            );
          }
          const cartPaid = await prisma.cart.updateMany({
            where: { id: payment.cartId, status: { notIn: ["paid", "completed"] } },
            data: { status: "paid" },
          });
          if (cartPaid.count !== 1) {
            return NextResponse.json({ success: true, message: "Payment was already verified." });
          }
          await prisma.payment.update({
            where: { tx_ref: confirm_tx_ref },
            data: { method: method || "online" }
          });

          try {
            await notifyPaidPrescriptionOrder(payment.cart.id);
          } catch (notificationError) {
            console.error(`Could not notify pharmacy staff about paid order ${payment.cart.id}:`, notificationError);
          }

          // Check for affiliate referral and credit commission
          if (payment.cart.affiliateId) {
            try {
              const affiliate = await prisma.affiliate.findUnique({
                where: { affiliateId: payment.cart.affiliateId },
              });

              if (affiliate) {
                const ownerCommission = payment.cart.total * 0.035;
                const userBonus = payment.cart.total * 0.015;

                await prisma.affiliate.update({
                  where: { id: affiliate.id },
                  data: { earnings: { increment: ownerCommission } },
                });

                await prisma.user.update({
                  where: { id: affiliate.userId },
                  data: { walletBalance: { increment: ownerCommission } },
                });

                await prisma.affiliateReferral.create({
                  data: {
                    affiliateIdFk: affiliate.id,
                    referredUserId: payment.cart.user?.id || null,
                    cartId: payment.cart.id,
                    orderId: payment.cart.id,
                    totalAmount: payment.cart.total,
                    affiliateCommission: ownerCommission,
                    referredBonus: userBonus,
                    status: 'paid',
                  },
                });

                await prisma.user.update({
                  where: { id: payment.cart.user.id },
                  data: { walletBalance: { increment: userBonus } },
                });

                console.log(`Affiliate commission credited: ₦${ownerCommission} to ${affiliate.affiliateId}, bonus ₦${userBonus} to buyer`);
              }
            } catch (commissionError) {
              console.error('Error crediting affiliate commission:', commissionError);
            }
          }

          // Send confirmation email to user
          if (payment.cart.user?.email) {
            await sendPaymentConfirmationEmail(payment.cart.user.email, {
              customerName: payment.cart.user.name || "Customer",
              contact: payment.cart.user.contact || "N/A",
              address: payment.cart.deliveryAddressId || "N/A", // Usually need to fetch address string, but using ID for now as fallback
              products: payment.cart.products,
              total: payment.cart.total,
              deliveryFee: payment.cart.deliveryFee || 0,
              orderId: payment.cart.id
            });
          }

          return NextResponse.json({ success: true, message: "Payment confirmed" });
        }
      }
      
      return NextResponse.json({ success: false, message: "Transaction not found or unverified" });
    }

    // ---------------- INITIATE CHECKOUT ----------------
    const {
      userId,
      items,
      cartId,
      deliveryAddressId,
      deliveryMode = "delivery",
      couponCode,
      affiliateId,
    } = body;

    if (!userId || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
    }
    if (couponCode !== undefined && couponCode !== null &&
      (typeof couponCode !== "string" || couponCode.length > 100)) {
      return NextResponse.json({ error: "The promo code is invalid." }, { status: 400 });
    }
    if (!isStaff && userId !== sessionUser.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    if (cartId) {
      const existingCart = await prisma.cart.findUnique({
        where: { id: cartId },
        select: { userId: true, status: true },
      });
      if (!existingCart) return NextResponse.json({ error: "Cart not found." }, { status: 404 });
      if (!isStaff && existingCart.userId !== userId) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      if (["paid", "completed", "unconfirmed"].includes(existingCart.status)) {
        return NextResponse.json({ error: "This order is already paid or awaiting payment verification." }, { status: 409 });
      }
    }

    let deliveryFee = 0;
    if (deliveryMode !== "pickup") {
      if (typeof deliveryAddressId !== "string") {
        return NextResponse.json({ error: "Select a verified delivery address or choose pickup." }, { status: 400 });
      }
      const deliveryAddress = await prisma.shippingAddress.findFirst({
        where: { id: deliveryAddressId, userId },
        select: { latitude: true, longitude: true },
      });
      if (
        !deliveryAddress ||
        !Number.isFinite(deliveryAddress.latitude) ||
        !Number.isFinite(deliveryAddress.longitude)
      ) {
        return NextResponse.json({ error: "Select an address verified through map search." }, { status: 400 });
      }
      const deliveryQuote = await getOpenMapDeliveryQuote(deliveryAddress.latitude!, deliveryAddress.longitude!);
      deliveryFee = deliveryQuote.deliveryFee;
    }

    // Server-side total calculation
    const regularItems = items.filter((item: any) => !item.isSpecial && !item.productId?.startsWith("special-"));
    if (regularItems.some((item: any) => typeof item.productId !== "string" || !item.productId)) {
      return NextResponse.json({ error: "A valid product is required for every cart item." }, { status: 400 });
    }
    const products = await prisma.product.findMany({
      where: { id: { in: regularItems.map((item: any) => item.productId).filter(Boolean) } },
      include: { stock: { where: APPROVED_STOCK_WHERE } },
    });
    const productsById = new Map<string, (typeof products)[number]>(
      products.map((product) => [product.id, product])
    );
    for (const item of regularItems) {
      const quantity = Number(item.quantity);
      if (!Number.isFinite(quantity) || quantity <= 0) {
        return NextResponse.json({ error: "Cart quantities must be positive numbers." }, { status: 400 });
      }
      const product = productsById.get(item.productId);
      if (!product) {
        return NextResponse.json({ error: "A product in this cart is no longer available." }, { status: 400 });
      }
      if (product.regulatoryClassification === "Controlled Medicine") {
        return NextResponse.json({ error: `"${product.name}" is not available for online sale.` }, { status: 400 });
      }
      const unitPrice = getProductPrice(product);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        return NextResponse.json({ error: `"${product.name}" cannot be purchased until a price is set.` }, { status: 400 });
      }
    }

    let subtotal = 0;
    for (const item of items) {
      if (item.isSpecial || item.productId?.startsWith("special-")) {
        subtotal += Number(item.customPrice || 0) * Number(item.quantity);
        continue;
      }

      const product = productsById.get(item.productId);
      if (!product) {
        return NextResponse.json({ error: "A product in this cart is no longer available." }, { status: 400 });
      }

      subtotal += getProductPrice(product) * Number(item.quantity);
    }

    const subtotalRounded = Math.ceil(subtotal / 5) * 5;
    const deliveryFeeRounded = deliveryFee;
    let discount = 0;
    if (couponCode) {
      const coupon = await prisma.coupon.findUnique({ where: { code: couponCode } });
      if (!coupon || !coupon.active || (coupon.expiresAt && coupon.expiresAt < new Date())) {
        return NextResponse.json({ error: "The selected promo code is invalid or expired." }, { status: 400 });
      }
      discount = coupon.type === "percentage"
        ? (subtotalRounded * coupon.discount) / 100
        : coupon.discount;
    }
    const discAmountRounded = Math.ceil(Math.min(subtotalRounded, Math.max(0, discount)) / 5) * 5;

    let total = Math.max(0, (subtotalRounded - discAmountRounded) + deliveryFeeRounded);
    if (total <= 0) {
      return NextResponse.json({ error: "The amount due must be greater than zero." }, { status: 400 });
    }

    const cartItemsData = items.map((item: any) => {
      const isSpecial = !!item.isSpecial || !!item.productId?.startsWith("special-");
      const product = products.find((candidate) => candidate.id === item.productId);
      const unitPrice = isSpecial
        ? Number(item.customPrice || 0)
        : product
          ? getProductPrice(product)
          : 0;
      const quantity = Number(item.quantity);
      return {
        productId: isSpecial ? null : item.productId,
        quantity,
        bulkPriceId: null,
        customName: item.customName || (item.productId?.startsWith("special-") ? item.name : null),
        customPrice: item.customPrice,
        isSpecial,
        unitPrice,
        total: unitPrice * quantity,
        pharmacyApprovalStatus: isSpecial || product?.requiresPrescription ||
          product?.regulatoryClassification === "Prescription Medicine" ? "pending" : "not_required",
      };
    });
    
    let cart;
    if (cartId) {
      // Re-initiate existing cart
      await prisma.cartItem.deleteMany({ where: { cartId } });
      cart = await prisma.cart.update({
        where: { id: cartId },
        data: {
          total,
          deliveryFee: deliveryFeeRounded,
          deliveryAddressId: deliveryMode === "pickup" ? null : deliveryAddressId,
          status: body.status || "pending",
          couponCode: couponCode || null,
          discountAmount: discAmountRounded,
          affiliateId: affiliateId || null,
          products: {
            create: cartItemsData
          }
        }
      });
    } else {
      // Create new cart
      cart = await prisma.cart.create({
        data: {
          userId,
          total,
          deliveryFee: deliveryFeeRounded,
          deliveryAddressId: deliveryMode === "pickup" ? null : deliveryAddressId,
          status: body.status || "pending",
          couponCode: couponCode || null,
          discountAmount: discAmountRounded,
          affiliateId: affiliateId || null,
          products: {
            create: cartItemsData
          }
        }
      });
    }

    const tx_ref = generateTxRef();
    await prisma.payment.upsert({
      where: { cartId: cart.id },
      update: {
        tx_ref,
        method: "online",
        amount: total,
      },
      create: {
        cartId: cart.id,
        tx_ref,
        method: "online",
        amount: total,
      }
    });

    return NextResponse.json({ cartId: cart.id, tx_ref, amount: total, currency: "NGN" });
  } catch (error) {
    if (error instanceof MapProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Payment API Error:", error);
    return NextResponse.json({ error: "Checkout initiation failed" }, { status: 500 });
  }
}
