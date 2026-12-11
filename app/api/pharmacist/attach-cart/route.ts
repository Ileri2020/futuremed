import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

type AttachItem = {
  productId: string;
  quantity: number;
};

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const sessionUser = session?.user as { id?: string } | undefined;
    if (!sessionUser?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const staffUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { role: true },
    });
    if (staffUser?.role !== "admin" && staffUser?.role !== "staff") {
      return NextResponse.json({ error: "Only pharmacy staff can attach products." }, { status: 403 });
    }

    const body = await request.json();
    const customerId = typeof body.customerId === "string" ? body.customerId : "";
    if (
      !/^[a-f\d]{24}$/i.test(customerId) ||
      !Array.isArray(body.items) ||
      body.items.length === 0 ||
      body.items.length > 50
    ) {
      return NextResponse.json({ error: "A customer and at least one product are required." }, { status: 400 });
    }

    const quantities = new Map<string, number>();
    for (const item of body.items as AttachItem[]) {
      if (
        !item ||
        typeof item.productId !== "string" ||
        !/^[a-f\d]{24}$/i.test(item.productId) ||
        !Number.isSafeInteger(item.quantity) ||
        item.quantity < 1
      ) {
        return NextResponse.json({ error: "Each product must have a valid positive quantity." }, { status: 400 });
      }
      const quantity = (quantities.get(item.productId) || 0) + item.quantity;
      if (!Number.isSafeInteger(quantity)) {
        return NextResponse.json({ error: "Product quantity is too large." }, { status: 400 });
      }
      quantities.set(item.productId, quantity);
    }

    const customer = await prisma.user.findUnique({
      where: { id: customerId },
      select: { id: true, role: true },
    });
    if (!customer || customer.role === "admin" || customer.role === "staff") {
      return NextResponse.json({ error: "The selected customer could not be found." }, { status: 404 });
    }

    const products = await prisma.product.findMany({
      where: { id: { in: Array.from(quantities.keys()) } },
      select: {
        id: true,
        name: true,
        price: true,
        requiresPrescription: true,
        regulatoryClassification: true,
      },
    });
    if (products.length !== quantities.size) {
      return NextResponse.json({ error: "One or more selected products are no longer available." }, { status: 400 });
    }
    if (products.some((product) => !Number.isFinite(product.price) || product.price < 0)) {
      return NextResponse.json({ error: "One or more selected products have an invalid price." }, { status: 400 });
    }
    if (products.some((product) => product.regulatoryClassification === "Controlled Medicine")) {
      return NextResponse.json({ error: "Controlled medicines cannot be attached to online orders." }, { status: 400 });
    }

    const productById = new Map<string, (typeof products)[number]>();
    products.forEach((product) => productById.set(product.id, product));
    const cartItems = Array.from(quantities, ([productId, quantity]) => ({
      productId,
      quantity,
    }));
    const total = cartItems.reduce((sum, item) => {
      const product = productById.get(item.productId);
      if (!product) return sum;
      return sum + product.price * item.quantity;
    }, 0);
    if (!Number.isFinite(total)) {
      return NextResponse.json({ error: "The selected products total is invalid." }, { status: 400 });
    }

    const message = `A pharmacy team member added ${cartItems
      .map((item) => `${productById.get(item.productId)?.name} (x${item.quantity})`)
      .join(", ")} to your cart. Review the items and complete checkout when you're ready.`;

    const cart = await prisma.$transaction(async (transaction) => {
      const attachedCart = await transaction.cart.create({
        data: {
          userId: customer.id,
          name: "Pharmacist recommendation",
          total,
          status: "pharmacist_attached",
          products: {
            create: cartItems.map((item) => {
              const product = productById.get(item.productId);
              const unitPrice = product?.price ?? 0;
              return {
                ...item,
                unitPrice,
                total: unitPrice * item.quantity,
                pharmacyApprovalStatus: product?.requiresPrescription ||
                  product?.regulatoryClassification === "Prescription Medicine"
                    ? "pending"
                    : "not_required",
              };
            }),
          },
        },
        select: { id: true },
      });

      await transaction.message.create({
        data: {
          senderId: sessionUser.id,
          receiverId: customer.id,
          content: message,
        },
      });

      return attachedCart;
    });

    return NextResponse.json({ cartId: cart.id }, { status: 201 });
  } catch (error) {
    console.error("Failed to attach pharmacist cart:", error);
    return NextResponse.json({ error: "Failed to attach products to the customer cart." }, { status: 500 });
  }
}
