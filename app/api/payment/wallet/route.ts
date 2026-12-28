import { auth } from "@/auth";
import { MapProviderError, getOpenMapDeliveryQuote } from "@/lib/open-maps";
import { notifyPaidPrescriptionOrder } from "@/lib/pharmacy-review";
import { prisma } from "@/lib/prisma";
import { getProductPrice } from "@/lib/stock-pricing";
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval";
import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    if (typeof body.cartId !== "string") {
      return NextResponse.json({ error: "A valid cart is required." }, { status: 400 });
    }
    const cart = await prisma.cart.findFirst({
      where: { id: body.cartId, userId },
      include: { products: { include: { product: { include: { stock: { where: APPROVED_STOCK_WHERE } } } } } },
    });
    if (!cart || !cart.products.length) {
      return NextResponse.json({ error: "The order could not be found." }, { status: 404 });
    }
    if (["paid", "completed", "unconfirmed"].includes(cart.status)) {
      return NextResponse.json({ error: "This order is already paid or awaiting payment verification." }, { status: 409 });
    }

    let deliveryFee = 0;
    let deliveryAddressId: string | null = null;
    if (body.deliveryMode !== "pickup") {
      if (typeof body.addressId !== "string") {
        return NextResponse.json({ error: "Select a verified delivery address or choose pickup." }, { status: 400 });
      }
      const address = await prisma.shippingAddress.findFirst({
        where: { id: body.addressId, userId },
        select: { id: true, latitude: true, longitude: true },
      });
      if (!address || !Number.isFinite(address.latitude) || !Number.isFinite(address.longitude)) {
        return NextResponse.json({ error: "Select an address verified through map search." }, { status: 400 });
      }
      deliveryFee = (await getOpenMapDeliveryQuote(address.latitude!, address.longitude!)).deliveryFee;
      deliveryAddressId = address.id;
    }

    let subtotal = 0;
    const pricedItems = [];
    for (const item of cart.products) {
      const quantity = Number(item.quantity);
      if (!Number.isSafeInteger(quantity) || quantity <= 0) {
        return NextResponse.json({ error: "This order contains an invalid quantity." }, { status: 400 });
      }
      if (item.isSpecial) {
        const price = Number(item.customPrice);
        if (!Number.isFinite(price) || price <= 0) {
          return NextResponse.json({ error: "This order contains an invalid custom price." }, { status: 400 });
        }
        subtotal += price * quantity;
        pricedItems.push({ id: item.id, price, quantity, total: price * quantity });
        continue;
      }
      if (!item.product || item.product.regulatoryClassification === "Controlled Medicine") {
        return NextResponse.json({ error: "This order contains a product that cannot be sold online." }, { status: 400 });
      }
      const price = getProductPrice(item.product);
      if (!Number.isFinite(price) || price <= 0) {
        return NextResponse.json({ error: `"${item.product.name}" has no valid selling price.` }, { status: 400 });
      }
      subtotal += price * quantity;
      pricedItems.push({ id: item.id, price, quantity, total: price * quantity });
    }

    const subtotalRounded = Math.ceil(subtotal / 5) * 5;
    let discount = 0;
    if (cart.couponCode) {
      const coupon = await prisma.coupon.findUnique({ where: { code: cart.couponCode } });
      if (!coupon || !coupon.active || (coupon.expiresAt && coupon.expiresAt < new Date())) {
        return NextResponse.json({ error: "The promo code on this order is invalid or expired." }, { status: 400 });
      }
      discount = coupon.type === "percentage"
        ? (subtotalRounded * coupon.discount) / 100
        : coupon.discount;
    }
    const discountRounded = Math.ceil(Math.min(subtotalRounded, Math.max(0, discount)) / 5) * 5;
    const total = Math.max(0, subtotalRounded - discountRounded + deliveryFee);
    if (total <= 0) {
      return NextResponse.json({ error: "The amount due must be greater than zero." }, { status: 400 });
    }
    const tx_ref = `HC-WALLET-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;

    const updatedUser = await prisma.$transaction(async (transaction) => {
      const debit = await transaction.user.updateMany({
        where: { id: userId, walletBalance: { gte: total } },
        data: { walletBalance: { decrement: total } },
      });
      if (debit.count !== 1) {
        throw new Error("INSUFFICIENT_WALLET_BALANCE");
      }

      for (const item of pricedItems) {
        await transaction.cartItem.update({
          where: { id: item.id },
          data: { unitPrice: item.price, total: item.total },
        });
      }
      await transaction.cart.update({
        where: { id: cart.id },
        data: {
          total,
          deliveryFee,
          deliveryAddressId,
          discountAmount: discountRounded,
          status: "paid",
        },
      });
      await transaction.payment.upsert({
        where: { cartId: cart.id },
        update: { tx_ref, method: "wallet", amount: total },
        create: { cartId: cart.id, tx_ref, method: "wallet", amount: total },
      });
      return transaction.user.findUniqueOrThrow({
        where: { id: userId },
        select: { walletBalance: true },
      });
    });

    try {
      await notifyPaidPrescriptionOrder(cart.id);
    } catch (notificationError) {
      console.error(`Could not notify pharmacy staff about paid order ${cart.id}:`, notificationError);
    }
    return NextResponse.json({ success: true, total, walletBalance: updatedUser.walletBalance });
  } catch (error) {
    if (error instanceof MapProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    if (error instanceof Error && error.message === "INSUFFICIENT_WALLET_BALANCE") {
      return NextResponse.json({ error: "Insufficient wallet balance. Please add funds or choose another payment method." }, { status: 400 });
    }
    console.error("Wallet checkout failed:", error);
    return NextResponse.json({ error: "Wallet checkout failed." }, { status: 500 });
  }
}
