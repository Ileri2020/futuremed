import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

export const STAFF_PERMISSION_KEYS = [
  "editSales",
  "inputStock",
  "editStock",
  "enterExpenses",
  "editExpenses",
] as const

export type StaffPermission = (typeof STAFF_PERMISSION_KEYS)[number]
type StaffPermissionKey = StaffPermission | "enterSales" | "stockCount"

export async function requireStaffPermission(permission: StaffPermissionKey) {
  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  if (role === "admin") return null
  if (role !== "staff" || !session?.user?.id) {
    return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
  }

  if (permission === "enterSales" || permission === "stockCount") {
    return null
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { staffPermissions: true },
  })
  if (user?.staffPermissions.includes(permission)) return null

  return NextResponse.json({ error: `Staff permission required: ${permission}` }, { status: 403 })
}
