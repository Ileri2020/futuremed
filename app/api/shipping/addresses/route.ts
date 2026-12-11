import { auth } from "@/auth";
import { MapProviderError, resolveOpenMapPlace, reverseGeocodeOpenMapLocation } from "@/lib/open-maps";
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
    let resolvedAddress;
    if (typeof body.placeId === "string" && body.placeId.trim()) {
      resolvedAddress = await resolveOpenMapPlace(body.placeId.trim());
    } else if (
      Number.isFinite(body.latitude) &&
      Number.isFinite(body.longitude) &&
      body.latitude >= -90 &&
      body.latitude <= 90 &&
      body.longitude >= -180 &&
      body.longitude <= 180
    ) {
      resolvedAddress = await reverseGeocodeOpenMapLocation(body.latitude, body.longitude);
    } else {
      return NextResponse.json({ error: "Select a verified address or share your current location." }, { status: 400 });
    }

    const address = await prisma.shippingAddress.create({
      data: {
        userId,
        address: resolvedAddress.formattedAddress,
        formattedAddress: resolvedAddress.formattedAddress,
        placeId: resolvedAddress.placeId,
        latitude: resolvedAddress.latitude,
        longitude: resolvedAddress.longitude,
        city: resolvedAddress.city,
        state: resolvedAddress.state,
        zip: resolvedAddress.zip,
        country: resolvedAddress.country || "Nigeria",
        phone: typeof body.phone === "string" ? body.phone : undefined,
      },
    });
    return NextResponse.json(address, { status: 201 });
  } catch (error) {
    if (error instanceof MapProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to save verified shipping address:", error);
    return NextResponse.json({ error: "Failed to save this shipping address." }, { status: 500 });
  }
}
