import { NextResponse } from "next/server"
import bcrypt from "bcryptjs"
import { auth } from "@/auth"
import { appSlug } from "@/data/env"
import { prisma } from "@/lib/prisma"
import { STAFF_PERMISSION_KEYS } from "@/lib/staff-permissions"
import { normalizeAccountEmail, normalizeAccountPhone } from "@/lib/account-identity"

const isValidRole = (role: unknown): role is "customer" | "wholesaler" | "staff" | "admin" =>
  typeof role === "string" && ["customer", "wholesaler", "staff", "admin"].includes(role)

async function requireAdmin() {
  const session = await auth()
  return session?.user?.role === "admin" && session.user.id ? session : null
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Admin access required" }, { status: 403 })

  let payload: unknown
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 })
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return NextResponse.json({ error: "Request body must be an object." }, { status: 400 })
  }
  const body = payload as Record<string, unknown>

  try {
    const name = typeof body.name === "string" ? body.name.replace(/\s+/g, " ").trim() : ""
    const rawEmail = typeof body.email === "string" ? body.email.trim() : ""
    const rawPhone = typeof body.phone === "string" ? body.phone.trim() : ""
    const email = rawEmail ? normalizeAccountEmail(rawEmail) : null
    const phone = rawPhone ? normalizeAccountPhone(rawPhone) : null
    const password = typeof body.password === "string" ? body.password : ""
    const role = body.role
    const permissions = body.staffPermissions

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json({ error: "Enter a name between 2 and 120 characters." }, { status: 400 })
    }
    if (!email && !phone) {
      return NextResponse.json({ error: "Provide an email address or phone number." }, { status: 400 })
    }
    if ((rawEmail && !email) || (rawPhone && !phone)) {
      return NextResponse.json({ error: "Enter a valid email address and phone number." }, { status: 400 })
    }
    if (password.length < 8 || password.length > 128) {
      return NextResponse.json({ error: "Password must be between 8 and 128 characters." }, { status: 400 })
    }
    if (!isValidRole(role)) {
      return NextResponse.json({ error: "Choose a valid account role." }, { status: 400 })
    }
    if (permissions !== undefined && (!Array.isArray(permissions) || permissions.some((permission) =>
      typeof permission !== "string" || !STAFF_PERMISSION_KEYS.includes(permission as typeof STAFF_PERMISSION_KEYS[number])
    ))) {
      return NextResponse.json({ error: "Invalid staff permissions." }, { status: 400 })
    }

    const existing = await prisma.user.findFirst({
      where: { OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])] },
      select: { id: true },
    })
    if (existing) {
      return NextResponse.json({ error: "An account with this email or phone number already exists." }, { status: 409 })
    }

    const account = await prisma.user.create({
      data: {
        name,
        email,
        phone,
        contact: phone ?? undefined,
        password: await bcrypt.hash(password, 12),
        role,
        staffPermissions: role === "staff" && Array.isArray(permissions) ? [...new Set(permissions)] : [],
        verificationStatus: "verified",
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        role: true,
        staffPermissions: true,
        createdAt: true,
      },
    })
    return NextResponse.json(account, { status: 201 })
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      return NextResponse.json({ error: "An account with this email or phone number already exists." }, { status: 409 })
    }
    console.error("Unable to create account", error)
    return NextResponse.json({ error: "Unable to create account." }, { status: 500 })
  }
}

export async function GET() {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Admin access required" }, { status: 403 })

  try {
    const accounts = await prisma.user.findMany({
      where: { role: { not: "deleted" } },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        avatarUrl: true,
        role: true,
        staffPermissions: true,
        createdAt: true,
      },
      orderBy: [{ name: "asc" }],
    })
    return NextResponse.json(accounts)
  } catch (error) {
    console.error("Unable to load admin accounts", error)
    return NextResponse.json({ error: "Unable to load accounts" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: "Admin access required" }, { status: 403 })

  try {
    const body = await request.json()
    const id = typeof body.id === "string" ? body.id : ""
    const role = body.role
    const permissions = body.staffPermissions
    const verificationStatus = body.verificationStatus
    if (!id || !isValidRole(role)) return NextResponse.json({ error: "A valid account and role are required" }, { status: 400 })
    if (permissions !== undefined && (!Array.isArray(permissions) || permissions.some((permission) =>
      typeof permission !== "string" || !STAFF_PERMISSION_KEYS.includes(permission as typeof STAFF_PERMISSION_KEYS[number])
    ))) {
      return NextResponse.json({ error: "Invalid staff permissions" }, { status: 400 })
    }
    if (verificationStatus !== undefined && !["unverified", "pending", "verified", "rejected"].includes(verificationStatus)) {
      return NextResponse.json({ error: "Invalid verification status" }, { status: 400 })
    }

    const current = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } })
    if (!current) return NextResponse.json({ error: "Account not found" }, { status: 404 })
    if (current.id === session.user.id && role !== "admin") {
      return NextResponse.json({ error: "You cannot remove your own administrator role" }, { status: 400 })
    }
    if (current.role === "admin" && role !== "admin") {
      const administratorCount = await prisma.user.count({ where: { role: "admin" } })
      if (administratorCount <= 1) return NextResponse.json({ error: "The last administrator cannot be demoted" }, { status: 400 })
    }

    const account = await prisma.user.update({
      where: { id },
      data: {
        role,
        staffPermissions: role === "staff" && Array.isArray(permissions) ? [...new Set(permissions)] : [],
        ...(verificationStatus !== undefined ? { verificationStatus } : {}),
      },
      select: { id: true, name: true, email: true, phone: true, avatarUrl: true, role: true, staffPermissions: true, createdAt: true },
    })
    return NextResponse.json(account)
  } catch (error) {
    console.error("Unable to update account role or permissions", error)
    return NextResponse.json({ error: "Unable to update account" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const session = await requireAdmin()
  if (!session) return NextResponse.json({ error: "Admin access required" }, { status: 403 })

  try {
    const body = await request.json()
    const id = typeof body.id === "string" ? body.id : ""
    if (!id) return NextResponse.json({ error: "Account id is required" }, { status: 400 })
    if (id === session.user.id) return NextResponse.json({ error: "You cannot delete your own account" }, { status: 400 })

    const account = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } })
    if (!account) return NextResponse.json({ error: "Account not found" }, { status: 404 })
    if (account.role === "admin" && await prisma.user.count({ where: { role: "admin" } }) <= 1) {
      return NextResponse.json({ error: "The last administrator account cannot be deleted" }, { status: 400 })
    }

    const carts = await prisma.cart.findMany({ where: { userId: id }, select: { id: true } })
    const cartIds = carts.map((cart) => cart.id)
    if (cartIds.length) {
      let archiveUser = await prisma.user.findFirst({ where: { role: "deleted" }, select: { id: true } })
      if (!archiveUser) {
        archiveUser = await prisma.user.create({
          data: {
            name: "Deleted account",
            email: `${appSlug}-deleted-account@deleted.invalid`,
            role: "deleted",
            password: null,
            avatarUrl: null,
          },
          select: { id: true },
        })
      }
      await prisma.cart.updateMany({
        where: { userId: id },
        data: { userId: archiveUser.id, customerName: null, deliveryAddressId: null },
      })
    }
    await prisma.shippingAddress.deleteMany({ where: { userId: id } })

    const affiliate = await prisma.affiliate.findUnique({ where: { userId: id }, select: { id: true } })
    if (affiliate) {
      await prisma.affiliateReferral.deleteMany({ where: { affiliateIdFk: affiliate.id } })
      await prisma.affiliatePayout.deleteMany({ where: { affiliateIdFk: affiliate.id } })
      await prisma.affiliate.delete({ where: { id: affiliate.id } })
    }

    await Promise.all([
      prisma.review.deleteMany({ where: { userId: id } }),
      prisma.priceFeedback.deleteMany({ where: { userId: id } }),
      prisma.wishlist.deleteMany({ where: { userId: id } }),
      prisma.post.deleteMany({ where: { authorId: id } }),
      prisma.notification.deleteMany({ where: { userId: id } }),
      prisma.message.deleteMany({ where: { OR: [{ senderId: id }, { receiverId: id }] } }),
      prisma.heavilyDiscountedProduct.deleteMany({ where: { creatorId: id } }),
      prisma.comment.deleteMany({ where: { userId: id } }),
      prisma.like.deleteMany({ where: { userId: id } }),
    ])
    await prisma.user.delete({ where: { id } })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error("Unable to delete account", error)
    return NextResponse.json({ error: "Unable to delete account" }, { status: 500 })
  }
}
