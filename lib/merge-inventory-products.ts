import { prisma } from "@/lib/prisma"

const normalizeProductName = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()

export async function mergeInventoryProductNames(source: string | string[], target: string) {
  const sourceList = (Array.isArray(source) ? source : [source])
    .map((s) => s.trim())
    .filter(Boolean)
  const targetName = target.trim()
  const targetKey = normalizeProductName(targetName)

  const distinctSources = [...new Set(sourceList)].filter((s) => normalizeProductName(s) !== targetKey)
  if (!distinctSources.length || !targetKey) {
    throw new Error("Valid source and target product names are required")
  }

  const [targetProduct, sourceProducts] = await Promise.all([
    prisma.product.findFirst({ where: { name: { equals: targetName, mode: "insensitive" } }, select: { id: true } }),
    prisma.product.findMany({ where: { name: { in: distinctSources, mode: "insensitive" } }, select: { id: true, name: true } }),
  ])
  if (!targetProduct) throw new Error(`Target product "${targetName}" was not found`)
  const sourceIds = sourceProducts.filter((product) => normalizeProductName(product.name) !== targetKey).map((product) => product.id)
  if (!sourceIds.length) throw new Error("No matching source products were found")

  const [stocks, sales, countLines] = await prisma.$transaction([
    prisma.stock.updateMany({ where: { productId: { in: sourceIds } }, data: { productId: targetProduct.id } }),
    prisma.cartItem.updateMany({ where: { productId: { in: sourceIds } }, data: { productId: targetProduct.id } }),
    prisma.stockCountLine.updateMany({
      where: { OR: [{ productId: { in: sourceIds } }, { productName: { in: distinctSources, mode: "insensitive" } }] },
      data: { productId: targetProduct.id, productName: targetName },
    }),
  ])
  return { updatedStocksCount: stocks.count, updatedSalesCount: sales.count, updatedCountLinesCount: countLines.count, updatedShelfCount: 0 }
}