import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { sendAdminCustomEmail } from "@/lib/nodemailer";
import { auth } from "@/auth";


export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const role = (session?.user as { role?: string } | undefined)?.role;
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const staffId = session?.user?.id;
    const body = await req.json();
    const cartId = typeof body.cartId === "string" ? body.cartId : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!staffId || !cartId || !message) {
      return NextResponse.json({ error: "Cart ID and message are required" }, { status: 400 });
    }
    if (message.length > 2000) {
      return NextResponse.json({ error: "Message must be 2000 characters or fewer" }, { status: 400 });
    }

    const cart = await prisma.cart.findUnique({
      where: { id: cartId },
      include: {
        user: true,
        products: {
          include: { product: true }
        },
        payment: true
      }
    });

    if (!cart || cart.user.role === "deleted") {
      return NextResponse.json({ error: "Cart or user not found" }, { status: 404 });
    }

    const customerMessage = `Order #${cart.id.slice(-8).toUpperCase()}: ${message}`;
    const chatMessage = await prisma.message.create({
      data: {
        content: customerMessage,
        senderId: staffId,
        receiverId: cart.userId,
      },
    });

    if (!cart.user.email) {
      return NextResponse.json({
        success: true,
        emailSent: false,
        message: "Message sent to the customer page; this account has no email address.",
      });
    }

    const emailProducts = cart.products.filter((item) =>
      !item.isSpecial &&
      !item.product?.requiresPrescription &&
      item.product?.regulatoryClassification !== "Prescription Medicine" &&
      item.product?.regulatoryClassification !== "Controlled Medicine"
    );

    const result = await sendAdminCustomEmail(cart.user.email, {
      customerName: cart.user.name || "Customer",
      message: customerMessage,
      cartId: cart.id,
      tx_ref: cart.payment?.tx_ref || "N/A",
      products: emailProducts,
      total: cart.total
    });

    if (result) {
      return NextResponse.json({ success: true, message: "Email and pharmacist-page message sent successfully" });
    }
    try {
      await prisma.message.delete({ where: { id: chatMessage.id } });
    } catch (cleanupError) {
      console.error("Could not remove chat message after email delivery failed", cleanupError);
    }
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  } catch (error) {
    console.error("Admin Email API Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
