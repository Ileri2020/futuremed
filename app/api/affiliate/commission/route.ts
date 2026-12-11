import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "Affiliate rewards are issued only after a payment is verified." },
    { status: 410 }
  );
}