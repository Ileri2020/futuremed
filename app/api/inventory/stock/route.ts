import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { resolveStockProducts, stockCreateData } from "@/lib/stock-input"
import { requireStaffPermission } from "@/lib/staff-permissions"

const productKey = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()

export async function GET(req: Request) {
  try {
    const requestUrl = new URL(req.url)
    if (requestUrl.searchParams.get("history") === "true") {
      const date = requestUrl.searchParams.get("date")
      const from = requestUrl.searchParams.get("from")
      const to = requestUrl.searchParams.get("to")
      const start = from || date
      const end = to || date
      const inventories = await prisma.inventory.findMany({
        where: {
          type: "stock",
          ...(start && end ? {
            OR: [
              { date: { gte: new Date(`${start}T00:00:00.000Z`), lte: new Date(`${end}T23:59:59.999Z`) } },
              { rangeFrom: { lte: new Date(`${end}T23:59:59.999Z`) }, rangeTo: { gte: new Date(`${start}T00:00:00.000Z`) } },
            ],
          } : {}),
        },
        orderBy: { createdAt: "desc" },
        include: { stocks: { include: { product: { select: { name: true } } } } },
      })

      return NextResponse.json(inventories.map((inventory) => ({
        id: inventory.id,
        date: inventory.date,
        rangeFrom: inventory.rangeFrom,
        rangeTo: inventory.rangeTo,
        companyName: inventory.stocks[0]?.companyName ?? "",
        repName: inventory.stocks[0]?.repName ?? "",
        total: inventory.total,
        amountPaid: inventory.amountPaid,
        balance: Math.max(inventory.total - inventory.amountPaid, 0),
      })))
    }

    const stocks = await prisma.stock.findMany({
      orderBy: { createdAt: "desc" },
      include: { product: { select: { name: true } } },
    })
    const latestByProduct = new Map<string, (typeof stocks)[number]>()
    const recentCostsByProduct = new Map<string, number[]>()
    const recentEntriesSeenByProduct = new Map<string, number>()

    stocks.forEach((stock) => {
      const key = productKey(stock.product.name)
      if (!key) return
      if (!latestByProduct.has(key)) latestByProduct.set(key, stock)
      const entriesSeen = recentEntriesSeenByProduct.get(key) ?? 0
      if (entriesSeen >= 3) return
      recentEntriesSeenByProduct.set(key, entriesSeen + 1)
      const totalPcs = Number(stock.totalPcs) > 0
        ? Number(stock.totalPcs)
        : Number(stock.addedQuantity) > 0
          ? Number(stock.addedQuantity)
          : (Number(stock.cartonQty) || 0) * (Number(stock.packsPerCarton) || 1) * (Number(stock.pcsCount) || 1)
            + (Number(stock.packQty) || 0) * (Number(stock.pcsCount) || 1)
            + (Number(stock.pcsQty) || 0)
      const pcsCost = Number(stock.pcsCostPrice) > 0
        ? Number(stock.pcsCostPrice)
        : Number(stock.costPrice) > 0 && totalPcs > 0
          ? Number(stock.costPrice) / totalPcs
          : 0
      if (pcsCost > 0 && Number.isFinite(pcsCost)) {
        const costs = recentCostsByProduct.get(key) ?? []
        costs.push(Number(pcsCost.toFixed(2)))
        recentCostsByProduct.set(key, costs)
      }
    })

    return NextResponse.json(Array.from(latestByProduct.entries()).map(([key, stock]) => {
      const recentPcsCostPrices = recentCostsByProduct.get(key) ?? []
      const totalPcs = Number(stock.totalPcs) > 0 ? Number(stock.totalPcs) : Number(stock.addedQuantity) || 0
      return {
        productName: stock.product.name,
        costPrice: stock.costPrice ?? undefined,
        cartonCostPrice: stock.cartonCostPrice ?? undefined,
        packCostPrice: stock.packCostPrice ?? undefined,
        pcsCostPrice: stock.pcsCostPrice ?? (totalPcs > 0 && stock.costPrice != null ? stock.costPrice / totalPcs : undefined),
        packSalesPrice: stock.packSalesPrice ?? undefined,
        pcsSalesPrice: stock.pcsSalesPrice ?? undefined,
        cartonSalesPrice: stock.cartonSalesPrice ?? undefined,
        wholesaleCartonSalesPrice: stock.wholesaleCartonSalesPrice ?? undefined,
        wholesalePackSalesPrice: stock.wholesalePackSalesPrice ?? undefined,
        wholesalePcsSalesPrice: stock.wholesalePcsSalesPrice ?? undefined,
        totalPcs: stock.totalPcs ?? stock.addedQuantity ?? undefined,
        packsPerCarton: stock.packsPerCarton ?? undefined,
        pcsCount: stock.pcsCount ?? undefined,
        recentPcsCostPrices,
        cheapestRecentPcsCostPrice: recentPcsCostPrices.length ? Math.min(...recentPcsCostPrices) : undefined,
      }
    }))
  } catch (error) {
    console.error(error)
    return NextResponse.json([], { status: 200 })
  }
}

export async function POST(req: Request) {
  const denied = await requireStaffPermission("inputStock")
  if (denied) return denied
  try {
    const body = await req.json()
    const { date, rows } = body
    const localSyncId = typeof body.localSyncId === "string" ? body.localSyncId : undefined
    if (localSyncId) {
      const existing = await prisma.inventory.findUnique({ where: { localSyncId }, select: { id: true } })
      if (existing) return NextResponse.json({ id: existing.id, alreadySynced: true })
    }
    if (!Array.isArray(rows) || rows.length === 0) return NextResponse.json({ error: "No rows provided" }, { status: 400 })

    const names = rows.map((row: any) => String(row.productName || "").trim())
    if (names.some((name: string) => !name)) return NextResponse.json({ error: "Every stock row must select a product" }, { status: 400 })
    const products = await resolveStockProducts(names)
    const amountPaid = Number(body.amountPaid) || 0
    const total = rows.reduce((sum: number, row: any) => sum + (Number(row.costPrice) || 0), 0)
    const inventory = await prisma.inventory.create({
      data: {
        type: "stock",
        ...(localSyncId ? { localSyncId } : {}),
        date: date?.date ? new Date(date.date) : typeof date === "string" ? new Date(date) : undefined,
        rangeFrom: date?.from ? new Date(date.from) : undefined,
        rangeTo: date?.to ? new Date(date.to) : undefined,
        total,
        amountPaid,
        stocks: {
          create: rows.map((row: any) => {
            const name = productKey(String(row.productName))
            const product = products.get(name)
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
    const message = error instanceof Error ? error.message : ""
    const status = message.includes("Products not found") || message.includes("duplicate catalog") ? 400 : 500
    return NextResponse.json({ error: status === 400 ? message : "Unable to save stock" }, { status })
  }
}
