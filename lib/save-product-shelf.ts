import { prisma } from "@/lib/prisma"

export async function saveProductShelfAssignment(productName: string, shelfName: string, shelfId?: string) {
  const name = productName.trim()
  const shelf = shelfName.trim()
  if (!name || !shelf) return
  const product = await prisma.product.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
    select: { id: true, name: true },
  })
  const existing = await prisma.productShelf.findFirst({
    where: product ? { productId: product.id } : { productName: { equals: name, mode: "insensitive" } },
  })
  const data = {
    ...(product ? { productId: product.id, productName: product.name } : { productName: name }),
    shelfName: shelf,
    ...(shelfId ? { shelfId } : {}),
  }
  if (existing) {
    await prisma.productShelf.update({ where: { id: existing.id }, data })
  } else {
    await prisma.productShelf.create({ data })
  }
}
