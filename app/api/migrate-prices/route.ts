import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    { error: "Price migration is disabled. Product prices are the database selling prices." },
    { status: 410 },
  );
}
