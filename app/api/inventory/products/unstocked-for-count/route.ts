import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireStaffPermission } from "@/lib/staff-permissions"

export async function GET() {
  const denied = await requireStaffPermission("stockCount")
  if (denied) return denied

  try {
    const products = await prisma.product.findMany({
      where: { price: { lte: 0 }, stock: { none: {} } },
      select: { name: true },
      orderBy: { name: "asc" },
    })
    return NextResponse.json(products.map((product) => product.name))
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load unstocked products" }, { status: 500 })
  }
}
