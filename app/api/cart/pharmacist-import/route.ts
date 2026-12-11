import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

async function getCustomerId() {
  const session = await auth();
  const sessionUser = session?.user as { id?: string; role?: string } | undefined;
  if (!sessionUser?.id) return { error: "Unauthorized", status: 401 as const };

  const user = await prisma.user.findUnique({
    where: { id: sessionUser.id },
    select: { id: true, role: true },
  });
  if (!user || user.role === "admin" || user.role === "staff") {
    return { error: "Unauthorized", status: 403 as const };
  }
  return { customerId: user.id };
}

export async function GET() {
  try {
    const customer = await getCustomerId();
    if ("error" in customer) {
      return NextResponse.json({ error: customer.error }, { status: customer.status });
    }

    const carts = await prisma.cart.findMany({
      where: { userId: customer.customerId, status: "pharmacist_attached" },
      include: {
        products: {
          include: {
            product: { include: { category: { select: { name: true } } } },
          },
        },
      },
    });
    return NextResponse.json({ carts });
  } catch (error) {
    console.error("Failed to load pharmacist-added products:", error);
    return NextResponse.json({ error: "Failed to load pharmacist-added products." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const customer = await getCustomerId();
    if ("error" in customer) {
      return NextResponse.json({ error: customer.error }, { status: customer.status });
    }

    const body = await request.json();
    if (
      !Array.isArray(body.cartIds) ||
      body.cartIds.length > 100 ||
      body.cartIds.some((id: unknown) => typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id))
    ) {
      return NextResponse.json({ error: "A list of cart IDs is required." }, { status: 400 });
    }

    const cartIds = Array.from(new Set(body.cartIds as string[]));
    if (cartIds.length > 0) {
      await prisma.cart.updateMany({
        where: {
          id: { in: cartIds },
          userId: customer.customerId,
          status: "pharmacist_attached",
        },
        data: { status: "pharmacist_added" },
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to mark pharmacist-added products as imported:", error);
    return NextResponse.json({ error: "Failed to update pharmacist-added cart status." }, { status: 500 });
  }
}
