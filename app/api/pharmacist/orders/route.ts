import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

const isPrescriptionItem = (item: {
  isSpecial: boolean;
  product: { requiresPrescription: boolean; regulatoryClassification: string } | null;
}) =>
  item.isSpecial ||
  item.product?.requiresPrescription === true ||
  item.product?.regulatoryClassification === "Prescription Medicine";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    const sessionUser = session?.user as { id?: string; role?: string } | undefined;
    if (!sessionUser?.id) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const isStaff = sessionUser.role === "admin" || sessionUser.role === "staff";
    const requestedUserId = request.nextUrl.searchParams.get("userId");
    if (requestedUserId && !isStaff && requestedUserId !== sessionUser.id) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 403 });
    }

    const carts = await prisma.cart.findMany({
      where: {
        status: "paid",
        channel: "online",
        userId: isStaff ? requestedUserId || undefined : sessionUser.id,
      },
      include: {
        user: { select: { id: true, name: true } },
        products: {
          include: {
            product: {
              select: { id: true, name: true, requiresPrescription: true, regulatoryClassification: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });

    return NextResponse.json(
      carts.flatMap((cart) => {
        const products = cart.products.filter(isPrescriptionItem).map((item) => ({
          id: item.id,
          name: item.product?.name || item.customName || "Requested product",
          quantity: item.quantity,
          status: item.pharmacyApprovalStatus === "not_required"
            ? "pending"
            : item.pharmacyApprovalStatus || "pending",
        }));
        return products.length > 0
          ? [{ id: cart.id, createdAt: cart.createdAt, customer: cart.user, products }]
          : [];
      }),
    );
  } catch (error) {
    console.error("Failed to load prescription review orders:", error);
    return NextResponse.json({ error: "Unable to load prescription review orders." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await auth();
    const sessionUser = session?.user as { id?: string; role?: string } | undefined;
    if (!sessionUser?.id) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (sessionUser.role !== "admin" && sessionUser.role !== "staff") {
      return NextResponse.json({ error: "Only pharmacy staff can review prescriptions." }, { status: 403 });
    }

    const body: unknown = await request.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "A valid review request is required." }, { status: 400 });
    }
    const { orderId, cartItemId, status } = body as {
      orderId?: unknown;
      cartItemId?: unknown;
      status?: unknown;
    };
    if (
      typeof orderId !== "string" ||
      typeof cartItemId !== "string" ||
      (status !== "approved" && status !== "rejected")
    ) {
      return NextResponse.json({ error: "A valid order, item, and review status are required." }, { status: 400 });
    }

    const item = await prisma.cartItem.findFirst({
      where: { id: cartItemId, cartId: orderId },
      include: {
        cart: { select: { id: true, userId: true, status: true, channel: true } },
        product: { select: { name: true, requiresPrescription: true, regulatoryClassification: true } },
      },
    });
    if (!item || item.cart.status !== "paid" || item.cart.channel !== "online" || !isPrescriptionItem(item)) {
      return NextResponse.json({ error: "This paid prescription order item could not be reviewed." }, { status: 404 });
    }
    if (item.pharmacyApprovalStatus !== "pending" && item.pharmacyApprovalStatus !== "not_required") {
      return NextResponse.json({ error: "This item has already been reviewed." }, { status: 409 });
    }

    const productName = item.product?.name || item.customName || "Requested product";
    const statusText = status === "approved" ? "approved" : "not approved";
    await prisma.$transaction([
      prisma.cartItem.update({
        where: { id: item.id },
        data: { pharmacyApprovalStatus: status },
      }),
      prisma.message.create({
        data: {
          senderId: sessionUser.id,
          receiverId: item.cart.userId,
          content: `Pharmacy ${statusText} ${productName} in your paid order #${item.cart.id}.`,
        },
      }),
    ]);

    return NextResponse.json({ success: true, status });
  } catch (error) {
    console.error("Failed to review prescription order item:", error);
    return NextResponse.json({ error: "Unable to update prescription approval." }, { status: 500 });
  }
}
