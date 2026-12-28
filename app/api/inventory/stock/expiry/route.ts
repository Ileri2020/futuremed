import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval"

export async function PATCH(req: Request) {
  try {
    const session = await auth()
    if (session?.user?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 })
    const body = await req.json()
    const { productName, expiry } = body

    const name = typeof productName === "string" ? productName.trim() : ""
    if (!name) {
      return NextResponse.json({ error: "Product name is required" }, { status: 400 })
    }

    const expiryDate = expiry ? new Date(expiry) : null
    if (expiryDate && Number.isNaN(expiryDate.getTime())) {
      return NextResponse.json({ error: "Invalid expiry date" }, { status: 400 })
    }

    const product = await prisma.product.findFirst({
      where: { name: { equals: name, mode: "insensitive" } },
      select: { id: true, name: true },
    })
    if (!product) {
      return NextResponse.json({ error: "No stock record found for product" }, { status: 404 })
    }

    const latestStock = await prisma.stock.findFirst({
      where: { productId: product.id, ...APPROVED_STOCK_WHERE },
      orderBy: { createdAt: "desc" },
    })

    if (!latestStock) {
      return NextResponse.json({ error: "No stock record found for product" }, { status: 404 })
    }

    await prisma.stock.update({
      where: { id: latestStock.id },
      data: { expiry: expiryDate },
    })

    return NextResponse.json({ success: true, productName: product.name, expiry: expiryDate })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to update stock expiry date" }, { status: 500 })
  }
}
