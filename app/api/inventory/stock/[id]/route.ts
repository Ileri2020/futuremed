import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { resolveStockProducts, stockCreateData } from "@/lib/stock-input"

const productKey = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid stock purchase id" }, { status: 400 })
  }
  const inventory = await prisma.inventory.findUnique({
    where: { id },
    include: { stocks: { include: { product: { select: { name: true } } } } },
  })
  if (!inventory) return NextResponse.json({ error: "Stock purchase not found" }, { status: 404 })
  return NextResponse.json({
    ...inventory,
    stocks: inventory.stocks.map((stock) => ({ ...stock, productName: stock.product.name })),
  })
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (session?.user?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 })
    const { id } = await params
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid stock purchase id" }, { status: 400 })
    }
    const body = await request.json()
    const rows = Array.isArray(body.rows) ? body.rows : []
    if (rows.some((row: any) => !String(row.productName || "").trim())) {
      return NextResponse.json({ error: "Every stock row must select a product" }, { status: 400 })
    }
    const products = await resolveStockProducts(rows.map((row: any) => String(row.productName).trim()))
    const amountPaid = Number(body.amountPaid) || 0
    const total = rows.reduce((sum: number, row: any) => sum + (Number(row.costPrice) || 0), 0)
    const inventory = await prisma.inventory.update({
      where: { id },
      data: {
        date: body.date?.date ? new Date(body.date.date) : undefined,
        rangeFrom: body.date?.from ? new Date(body.date.from) : undefined,
        rangeTo: body.date?.to ? new Date(body.date.to) : undefined,
        total,
        amountPaid,
        stocks: {
          deleteMany: {},
          create: rows.map((row: any) => {
            const product = products.get(productKey(String(row.productName)))
            if (!product) throw new Error(`Product "${row.productName}" was not found`)
            return stockCreateData(row, product.id, body.companyName ? String(body.companyName) : undefined, body.repName ? String(body.repName) : undefined)
          }),
        },
      },
      include: { stocks: { include: { product: { select: { name: true } } } } },
    })
    return NextResponse.json({
      ...inventory,
      stocks: inventory.stocks.map((stock) => ({ ...stock, productName: stock.product.name })),
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to update stock" }, { status: 500 })
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (session?.user?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 })
    const { id } = await params
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid stock row id" }, { status: 400 })
    }

    const body = await request.json()
    const expiry = typeof body.expiry === "string" && body.expiry
      ? new Date(`${body.expiry}T00:00:00.000Z`)
      : null
    if (expiry && Number.isNaN(expiry.getTime())) {
      return NextResponse.json({ error: "Invalid expiry date" }, { status: 400 })
    }

    const stock = await prisma.stock.update({
      where: { id },
      data: { expiry },
    })
    return NextResponse.json(stock)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to update stock expiry" }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await auth()
    if (session?.user?.role !== "admin") return NextResponse.json({ error: "Admin access required" }, { status: 403 })
    const { id } = await params
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json({ error: "Invalid stock purchase id" }, { status: 400 })
    }

    const existing = await prisma.inventory.findUnique({ where: { id }, select: { id: true } })
    if (!existing) return NextResponse.json({ error: "Stock purchase not found" }, { status: 404 })

    await prisma.stock.deleteMany({ where: { inventoryId: id } })
    await prisma.inventory.delete({ where: { id } })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to delete stock purchase" }, { status: 500 })
  }
}