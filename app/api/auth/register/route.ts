import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { prisma } from "@/lib/prisma";
import { normalizeAccountEmail, normalizeAccountPhone } from "@/lib/account-identity";

const ACCOUNT_ROLES = ["customer"] as const;

export async function POST(request: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
  const rawPhone = typeof body.phone === "string" ? body.phone.trim() : "";
  const email = rawEmail ? normalizeAccountEmail(rawEmail) : null;
  const phone = rawPhone ? normalizeAccountPhone(rawPhone) : null;
  const password = typeof body.password === "string" ? body.password : "";
  const role = typeof body.role === "string" ? body.role : "customer";

  if (
    !name ||
    name.length > 120 ||
    (!email && !phone) ||
    (rawEmail.length > 0 && !email) ||
    (rawPhone.length > 0 && !phone) ||
    password.length < 8
  ) {
    return NextResponse.json(
      { error: "Provide a valid name, an email address or phone number, and a password of at least 8 characters." },
      { status: 400 },
    );
  }
  if (!ACCOUNT_ROLES.includes(role as (typeof ACCOUNT_ROLES)[number])) {
    return NextResponse.json({ error: "Invalid account type." }, { status: 400 });
  }

  try {
    const existing = await prisma.user.findFirst({
      where: {
        OR: [
          ...(email ? [{ email }] : []),
          ...(phone ? [{ phone }] : []),
        ],
      },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: "An account with this email or phone number already exists." }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        contact: phone ?? undefined,
        password: await bcrypt.hash(password, await bcrypt.genSalt()),
        role,
        verificationStatus: "unverified",
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        verificationStatus: true,
        acceptedTerms: true,
        acceptedPrivacy: true,
        acceptedReturns: true,
      },
    });
    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email or phone number already exists." }, { status: 409 });
    }
    console.error("Account registration failed:", error);
    return NextResponse.json({ error: "Account registration failed." }, { status: 500 });
  }
}
