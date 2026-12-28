import { prisma } from "@/lib/prisma"

const optionalNumber = (value: unknown) =>
  value === "" || value === undefined || value === null ? undefined : Number(value)

const normalizeName = (value: string) => value.replace(/\s+/g, " ").trim().toLowerCase()

export async function resolveStockProducts(
  names: string[],
  createMissing = false,
): Promise<Map<string, { id: string; name: string }>> {
  const normalizedNames = [...new Set(names.map(normalizeName).filter(Boolean))]
  if (normalizedNames.length === 0) return new Map()
  const products = await prisma.product.findMany({
    where: { OR: normalizedNames.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) },
    select: { id: true, name: true },
  })
  const matches = new Map<string, number>()
  products.forEach((product) => matches.set(normalizeName(product.name), (matches.get(normalizeName(product.name)) ?? 0) + 1))
  const ambiguous = normalizedNames.filter((name) => (matches.get(name) ?? 0) > 1)
  if (ambiguous.length) throw new Error(`Products have duplicate catalog names: ${ambiguous.join(", ")}`)
  const productByName = new Map<string, { id: string; name: string }>()
  products.forEach((product) => productByName.set(normalizeName(product.name), product))
  let missing = normalizedNames.filter((name) => !productByName.has(name))
  if (createMissing && missing.length) {
    const category = await prisma.category.upsert({
      where: { name: "Uncategorized" },
      create: { name: "Uncategorized" },
      update: {},
      select: { id: true },
    })
    const originalNameByKey = new Map(
      names
        .map((name) => [normalizeName(name), name.replace(/\s+/g, " ").trim()] as const)
        .filter(([key]) => Boolean(key)),
    )
    for (const name of missing) {
      const product = await prisma.product.create({
        data: {
          name: originalNameByKey.get(name) || name,
          categoryId: category.id,
          price: 0,
          images: [],
          activeIngredientIds: [],
          healthConcernIds: [],
          for: [],
        },
        select: { id: true, name: true },
      })
      productByName.set(name, product)
    }
    missing = normalizedNames.filter((name) => !productByName.has(name))
  }
  if (missing.length) throw new Error(`Products not found in the shared catalog: ${missing.join(", ")}`)
  return productByName
}

export function stockCreateData(
  row: Record<string, any>,
  productId: string,
  companyName?: string,
  repName?: string,
) {
  const carton = Boolean(row.carton)
  const pack = Boolean(row.pack)
  const cartonQty = carton ? optionalNumber(row.cartonQty) : undefined
  const packsPerCarton = carton ? optionalNumber(row.packsPerCarton) : undefined
  const pcsCount = carton || pack ? optionalNumber(row.pcsCount) : undefined
  const packQtyValue = row.packQty !== "" && row.packQty !== undefined && row.packQty !== null ? row.packQty : row.qty
  const packQty = pack ? optionalNumber(packQtyValue) : undefined
  const pcsQty = optionalNumber(row.pcsQty)
  const cQty = cartonQty || 0
  const ppc = packsPerCarton || 1
  const pCount = pcsCount || 1
  const pkQty = packQty || 0
  const costPrice = optionalNumber(row.costPrice)
  const cartonPieces = carton ? cQty * ppc * pCount : 0
  const packPieces = pack ? pkQty * pCount : 0
  const calculatedPieces = cartonPieces + packPieces + (pcsQty || 0)
  const totalPcs = carton || pack || (pcsQty || 0) > 0
    ? calculatedPieces
    : Number(row.totalPcs ?? row.addedQuantity) || 0
  const totalPacks = (carton ? cQty * ppc : 0) + (pack ? pkQty : 0)
  const costPerPiece = costPrice !== undefined && totalPcs > 0 ? costPrice / totalPcs : undefined
  const costPerPack = costPrice !== undefined && totalPacks > 0 ? costPrice / totalPacks : undefined
  const costPerCarton = costPerPack !== undefined && ppc > 0 ? costPerPack * ppc : undefined
  const wholesale = Boolean(row.wholesale)
  const value = (key: string, fallbackKey: string) => {
    const raw = row[key] !== "" && row[key] !== undefined ? row[key] : row[fallbackKey]
    return optionalNumber(raw)
  }
  const retailCarton = carton ? value("retailCartonSalesPrice", wholesale ? "__none" : "cartonSalesPrice") : undefined
  const retailPack = pack ? value("retailPackSalesPrice", wholesale ? "__none" : "packSalesPrice") : undefined
  const retailPcs = value("retailPcsSalesPrice", wholesale ? "__none" : "pcsSalesPrice")
  const wholesaleCarton = carton ? value("wholesaleCartonSalesPrice", wholesale ? "cartonSalesPrice" : "__none") : undefined
  const wholesalePack = pack ? value("wholesalePackSalesPrice", wholesale ? "packSalesPrice" : "__none") : undefined
  const wholesalePcs = value("wholesalePcsSalesPrice", wholesale ? "pcsSalesPrice" : "__none")
  const expiry = typeof row.expiry === "string" && row.expiry
    ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(row.expiry) ? `${row.expiry}T00:00:00.000Z` : row.expiry)
    : undefined

  return {
    productId,
    addedQuantity: Math.trunc(totalPcs),
    carton,
    cartonQty,
    packsPerCarton,
    pack,
    pcsCount,
    packQty,
    pcsQty,
    totalPcs: Math.trunc(totalPcs),
    costPrice,
    costPerProduct: costPerPiece === undefined ? undefined : Math.round(costPerPiece),
    pricePerProduct: retailPcs === undefined ? undefined : Math.round(retailPcs),
    cartonCostPrice: costPerCarton === undefined ? optionalNumber(row.cartonCostPrice) : Number(costPerCarton.toFixed(2)),
    packCostPrice: costPerPack === undefined ? optionalNumber(row.packCostPrice) : Number(costPerPack.toFixed(2)),
    pcsCostPrice: costPerPiece === undefined ? optionalNumber(row.pcsCostPrice) : Number(costPerPiece.toFixed(2)),
    cartonSalesPrice: retailCarton ?? (costPerCarton === undefined ? undefined : Number((costPerCarton * 1.3).toFixed(2))),
    packSalesPrice: retailPack ?? (costPerPack === undefined ? undefined : Number((costPerPack * 1.3).toFixed(2))),
    pcsSalesPrice: retailPcs ?? (costPerPiece === undefined ? undefined : Number((costPerPiece * 1.3).toFixed(2))),
    wholesaleCartonSalesPrice: wholesaleCarton ?? (costPerCarton === undefined ? undefined : Number((costPerCarton * 1.1).toFixed(2))),
    wholesalePackSalesPrice: wholesalePack ?? (costPerPack === undefined ? undefined : Number((costPerPack * 1.1).toFixed(2))),
    wholesalePcsSalesPrice: wholesalePcs ?? (costPerPiece === undefined ? undefined : Number((costPerPiece * 1.1).toFixed(2))),
    companyName: companyName || undefined,
    repName: repName || undefined,
    expiry,
  }
}
