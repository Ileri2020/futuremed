import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval"

export async function GET(request: Request) {
  try {
    const productName = new URL(request.url).searchParams.get("productName")?.trim()
    if (!productName) return NextResponse.json({ error: "Product name is required" }, { status: 400 })

    const product = await prisma.product.findFirst({
      where: { name: { equals: productName, mode: "insensitive" } },
      select: { id: true, name: true },
    })
    if (!product) return NextResponse.json({ stocks: [], sales: [] })
    const [stocks, sales] = await Promise.all([
      prisma.stock.findMany({
        where: { productId: product.id, ...APPROVED_STOCK_WHERE },
        orderBy: { createdAt: "desc" },
        include: { inventory: true, product: { select: { name: true } } },
      }),
      prisma.cart.findMany({
        where: { channel: "store", products: { some: { productId: product.id } } },
        orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
        include: { products: { where: { productId: product.id }, include: { product: true } } },
      }),
    ])

    return NextResponse.json({
      stocks: stocks.map((stock) => ({
        id: stock.inventoryId || stock.id,
        date: stock.inventory?.date ?? stock.createdAt,
        rangeFrom: stock.inventory?.rangeFrom ?? null,
        rangeTo: stock.inventory?.rangeTo ?? null,
        companyName: stock.companyName ?? "",
        repName: stock.repName ?? "",
        rows: [{ ...stock, productName: stock.product.name }],
      })),
      sales: sales.map((cart) => ({
        id: cart.id,
        date: cart.saleDate ?? cart.createdAt,
        rangeFrom: cart.rangeFrom,
        rangeTo: cart.rangeTo,
        rows: cart.products.map((item) => ({
          ...(item.inventoryDetails && typeof item.inventoryDetails === "object" ? item.inventoryDetails as Record<string, unknown> : {}),
          productName: item.product?.name || item.customName || product.name,
          totalPcs: item.quantity,
          total: item.total,
          price: item.unitPrice ?? item.customPrice,
        })),
      })),
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load product history" }, { status: 500 })
  }
}
