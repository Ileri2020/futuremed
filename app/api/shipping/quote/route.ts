import { auth } from "@/auth";
import { MapProviderError, getOpenMapDeliveryQuote } from "@/lib/open-maps";
import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    if (typeof body.addressId !== "string") {
      return NextResponse.json({ error: "A saved delivery address is required." }, { status: 400 });
    }

    const address = await prisma.shippingAddress.findFirst({
      where: { id: body.addressId, userId },
      select: { latitude: true, longitude: true },
    });
    if (!address) {
      return NextResponse.json({ error: "The selected delivery address was not found." }, { status: 404 });
    }
    if (!Number.isFinite(address.latitude) || !Number.isFinite(address.longitude)) {
      return NextResponse.json(
        { error: "This saved address has no verified map location. Add it again using address search or your current location." },
        { status: 400 }
      );
    }
    const quote = await getOpenMapDeliveryQuote(address.latitude!, address.longitude!);
    return NextResponse.json(quote);
  } catch (error) {
    if (error instanceof MapProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to calculate delivery quote:", error);
    return NextResponse.json({ error: "Failed to calculate delivery price." }, { status: 500 });
  }
}
