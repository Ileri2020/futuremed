import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    { error: "This endpoint is no longer supported. Sign in through the Auth.js credentials flow." },
    { status: 410 }
  );
}
