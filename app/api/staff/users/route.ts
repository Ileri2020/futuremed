import { NextResponse } from "next/server"
import { randomBytes } from "node:crypto"
import bcrypt from "bcryptjs"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { normalizeAccountEmail, normalizeAccountPhone } from "@/lib/account-identity"

const canManageAccounts = async () => {
  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  return role === "admin" || role === "staff"
}

export async function POST(request: Request) {
  if (!(await canManageAccounts())) return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })

  try {
    const body = await request.json()
    const name = typeof body.name === "string" ? body.name.replace(/\s+/g, " ").trim() : ""
    const rawEmail = typeof body.email === "string" ? body.email.trim() : ""
    const rawPhone = typeof body.phone === "string"
      ? body.phone.trim()
      : typeof body.contact === "string"
        ? body.contact.trim()
        : ""
    const email = rawEmail ? normalizeAccountEmail(rawEmail) : null
    const phone = rawPhone ? normalizeAccountPhone(rawPhone) : null

    if (name.length < 2 || name.length > 120) return NextResponse.json({ error: "Enter a name between 2 and 120 characters" }, { status: 400 })
    if (rawEmail && !email) return NextResponse.json({ error: "Enter a valid email address" }, { status: 400 })
    if (rawPhone && !phone) return NextResponse.json({ error: "Enter a valid phone number" }, { status: 400 })
    if (!email && !phone) return NextResponse.json({ error: "Provide an email address or phone number" }, { status: 400 })

    const existing = await prisma.user.findFirst({
      where: { OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])] },
      select: { id: true },
    })
    if (existing) return NextResponse.json({ error: "An account with this email or phone number already exists" }, { status: 409 })

    const temporaryPassword = randomBytes(18).toString("base64url")
    const password = await bcrypt.hash(temporaryPassword, 10)
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        contact: phone ?? undefined,
        password,
        role: "customer",
        verificationStatus: "unverified",
      },
      select: { id: true, name: true, email: true, phone: true, role: true, contact: true, createdAt: true },
    })

    return NextResponse.json({ user, temporaryPassword }, { status: 201 })
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email or phone number already exists" }, { status: 409 })
    }
    console.error("Unable to create staff-registered user", error)
    return NextResponse.json({ error: "Unable to create customer account" }, { status: 500 })
  }
}
