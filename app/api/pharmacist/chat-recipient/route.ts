import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    const recipient = await prisma.user.findFirst({
      where: { role: { in: ["admin", "staff"] } },
      select: { id: true, role: true },
      orderBy: { createdAt: "asc" },
    });

    if (!recipient) {
      return NextResponse.json({ error: "Pharmacy chat is not configured." }, { status: 503 });
    }

    return NextResponse.json({
      id: recipient.id,
      role: recipient.role,
      name: "Pharmacist",
      avatarUrl: "",
    });
  } catch (error) {
    console.error("Failed to load pharmacy chat recipient:", error);
    return NextResponse.json({ error: "Could not load pharmacy chat." }, { status: 500 });
  }
}
