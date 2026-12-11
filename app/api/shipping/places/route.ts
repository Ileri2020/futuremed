import { auth } from "@/auth";
import { MapProviderError, searchOpenMapPlaces } from "@/lib/open-maps";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const input = request.nextUrl.searchParams.get("q")?.trim() || "";
    if (input.length < 3) {
      return NextResponse.json({ suggestions: [] });
    }
    return NextResponse.json({ suggestions: await searchOpenMapPlaces(input) });
  } catch (error) {
    if (error instanceof MapProviderError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("Failed to search OpenStreetMap:", error);
    return NextResponse.json({ error: "Failed to search for addresses." }, { status: 500 });
  }
}
