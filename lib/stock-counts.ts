import { prisma } from "@/lib/prisma"
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval"

type Packaging = {
  totalPcs?: number | null
  addedQuantity?: number | null
  cartonQty?: number | null
  packQty?: number | null
  pcsQty?: number | null
  packsPerCarton?: number | null
  pcsCount?: number | null
}

const keyFor = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()

const piecesFor = (row: Packaging) => {
  const totalPcs = Number(row.totalPcs) || 0
  if (totalPcs > 0) return totalPcs
  const packsPerCarton = Number(row.packsPerCarton) || 1
  const pcsCount = Number(row.pcsCount) || 1
  const packagedPieces =
    (Number(row.cartonQty) || 0) * packsPerCarton * pcsCount +
    (Number(row.packQty) || 0) * pcsCount +
    (Number(row.pcsQty) || 0)
  return packagedPieces || Number(row.addedQuantity) || 0
}

const snapshotFor = (details: unknown): Packaging => {
  if (!details || typeof details !== "object" || Array.isArray(details)) return {}
  return details as Packaging
}

const cartEventDate = (cart: { saleDate: Date | null; rangeFrom: Date | null; createdAt: Date }) =>
  cart.saleDate ?? cart.rangeFrom ?? cart.createdAt

export async function getCountProducts(asOfDate?: Date) {
  const [stocks, sales, normalizedLines, shelfLines, productShelves] = await Promise.all([
    prisma.stock.findMany({
      where: APPROVED_STOCK_WHERE,
      include: {
        product: { select: { id: true, name: true } },
        inventory: { select: { date: true, rangeFrom: true, createdAt: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.cartItem.findMany({
      where: { cart: { status: "paid" } },
      include: {
        product: { select: { id: true, name: true } },
        cart: { select: { saleDate: true, rangeFrom: true, createdAt: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.stockCountLine.findMany({
      where: { normalizedPcs: { not: null }, ...(asOfDate ? { count: { date: { lte: asOfDate } } } : {}) },
      orderBy: { normalizedAt: "desc" },
      include: { count: { select: { date: true } } },
    }),
    prisma.stockCountLine.findMany({
      where: asOfDate ? { count: { date: { lte: asOfDate } } } : undefined,
      orderBy: { createdAt: "desc" },
      select: {
        productId: true,
        productName: true,
        count: { select: { shelf: { select: { name: true } } } },
      },
    }),
    prisma.productShelf.findMany({
      select: { productId: true, productName: true, shelfName: true },
    }),
  ])

  const stocksByProduct = new Map<string, typeof stocks>()
  stocks.forEach((stock) => {
    const key = stock.productId
    stocksByProduct.set(key, [...(stocksByProduct.get(key) ?? []), stock])
  })

  const salesByProduct = new Map<string, typeof sales>()
  sales.forEach((item) => {
    if (!item.productId) return
    salesByProduct.set(item.productId, [...(salesByProduct.get(item.productId) ?? []), item])
  })

  const latestNormalized = new Map<string, { normalizedPcs: number; expiry: Date | null; date: Date; normalizedAt: Date | null }>()
  normalizedLines.forEach((line) => {
    const key = line.productId || keyFor(line.productName)
    const current = latestNormalized.get(key)
    const isNewer = !current || line.count.date.getTime() > current.date.getTime() || (
      line.count.date.getTime() === current.date.getTime() && (line.normalizedAt?.getTime() ?? 0) > (current.normalizedAt?.getTime() ?? 0)
    )
    if (isNewer) latestNormalized.set(key, { normalizedPcs: line.normalizedPcs ?? 0, expiry: line.expiry, date: line.count.date, normalizedAt: line.normalizedAt })
  })
  const latestShelves = new Map<string, string>()
  shelfLines.forEach((line) => {
    const key = line.productId || keyFor(line.productName)
    if (!latestShelves.has(key) && line.count.shelf?.name) latestShelves.set(key, line.count.shelf.name)
  })
  const assignedShelves = new Map<string, string>()
  productShelves.forEach((assignment) => {
    const key = assignment.productId || keyFor(assignment.productName)
    if (assignment.shelfName) assignedShelves.set(key, assignment.shelfName)
  })

  return [...stocksByProduct.entries()].map(([productId, allProductStocks]) => {
    const eventDate = (stock: (typeof stocks)[number]) =>
      stock.inventory?.date ?? stock.inventory?.rangeFrom ?? stock.inventory?.createdAt ?? stock.createdAt
    const productStocks = asOfDate ? allProductStocks.filter((stock) => eventDate(stock) <= asOfDate) : allProductStocks
    const productSales = (salesByProduct.get(productId) ?? []).filter((item) => !asOfDate || cartEventDate(item.cart) <= asOfDate)
    if (!productStocks.length) return null

    const lots = productStocks.map((stock) => ({ stock, remaining: piecesFor(stock) }))
    const sortedSales = [...productSales].sort((left, right) => cartEventDate(left.cart).getTime() - cartEventDate(right.cart).getTime())
    sortedSales.forEach((item) => {
      const details = snapshotFor(item.inventoryDetails)
      const fallback: Packaging = { totalPcs: item.quantity }
      let remainingSale = piecesFor({ ...fallback, ...details })
      for (const lot of lots) {
        if (remainingSale <= 0) break
        const used = Math.min(lot.remaining, remainingSale)
        lot.remaining -= used
        remainingSale -= used
      }
    })

    const latestStock = [...productStocks].sort((left, right) => eventDate(right).getTime() - eventDate(left).getTime())[0]
    const latestPackStock = [...productStocks]
      .filter((stock) => stock.pack && (stock.packQty || 0) > 0 && (stock.pcsCount || 0) > 0)
      .sort((left, right) => eventDate(right).getTime() - eventDate(left).getTime())[0]
    const remainingLots = lots.filter((lot) => lot.remaining > 0)
    const expiry = remainingLots
      .map((lot) => lot.stock.expiry)
      .filter((value): value is Date => value !== null)
      .sort((left, right) => left.getTime() - right.getTime())[0] ?? null
    const normalized = latestNormalized.get(productId) ?? latestNormalized.get(keyFor(latestStock.product.name))
    const expectedPcs = normalized
      ? normalized.normalizedPcs
        + productStocks.filter((stock) => eventDate(stock) >= normalized.date).reduce((sum, stock) => sum + piecesFor(stock), 0)
        - productSales.filter((item) => cartEventDate(item.cart) >= normalized.date).reduce((sum, item) => sum + piecesFor({ totalPcs: item.quantity, ...snapshotFor(item.inventoryDetails) }), 0)
      : remainingLots.reduce((sum, lot) => sum + lot.remaining, 0)

    return {
      productId,
      productName: latestStock.product.name,
      productKey: keyFor(latestStock.product.name),
      expectedPcs,
      expiry: normalized?.expiry ?? expiry,
      packsPerCarton: latestStock.packsPerCarton ?? 0,
      pcsCount: latestPackStock?.pcsCount ?? 0,
      cartonEnabled: productStocks.some((stock) => stock.carton || (stock.packsPerCarton || 0) > 0),
      packEnabled: productStocks.some((stock) => stock.pack || (stock.pcsCount || 0) > 0),
      salesPrice: latestStock.pcsSalesPrice ?? latestStock.packSalesPrice ?? latestStock.cartonSalesPrice ?? null,
      shelfName: assignedShelves.get(productId) ?? latestShelves.get(productId) ?? latestShelves.get(keyFor(latestStock.product.name)) ?? null,
    }
  }).filter((product): product is NonNullable<typeof product> => product !== null).sort((left, right) => left.productName.localeCompare(right.productName))
}
