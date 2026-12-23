import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getCountProducts } from "@/lib/stock-counts"
import { assignStockCountOrders, getStockCountOrders } from "@/lib/stock-count-order"
import { saveDailyStockCount } from "@/lib/save-daily-stock-count"
import { saveProductShelfAssignment } from "@/lib/save-product-shelf"
import { requireStaffPermission } from "@/lib/staff-permissions"

export async function GET(req: Request) {
  try {
    const url = new URL(req.url)
    const countId = url.searchParams.get("id")
    if (countId) {
      const count = await prisma.stockCount.findUnique({ where: { id: countId }, include: { lines: true, shelf: true } })
      if (!count) return NextResponse.json({ error: "Stock count not found" }, { status: 404 })
      return NextResponse.json(count)
    }
    const requestedDate = url.searchParams.get("date")
    const requestedShelf = url.searchParams.get("shelf")?.trim()
    const asOfDate = requestedDate ? new Date(requestedDate) : undefined
    if (asOfDate && !Number.isNaN(asOfDate.getTime())) asOfDate.setUTCMilliseconds(asOfDate.getUTCMilliseconds() - 1)
    const calculatedProducts = await getCountProducts(asOfDate)
    const shelves = await prisma.shelf.findMany({ orderBy: { name: "asc" } })
    const dailyCountOrders = requestedDate ? await getStockCountOrders(requestedDate) : new Map<string, number>()
    const requestedDateStart = requestedDate ? new Date(`${requestedDate}T00:00:00.000Z`) : null
    const requestedDateEnd = requestedDate ? new Date(`${requestedDate}T23:59:59.999Z`) : null
    const daySessions = requestedDateStart && requestedDateEnd
      ? await prisma.stockCount.findMany({
          where: { date: { gte: requestedDateStart, lte: requestedDateEnd } },
          orderBy: { createdAt: "asc" },
          include: { lines: true },
        })
      : []
    const savedLines = new Map<string, (typeof daySessions)[number]["lines"][number]>()
    daySessions.forEach((count) => count.lines.forEach((line) => savedLines.set(line.productName.replace(/\s+/g, " ").trim().toLowerCase(), line)))
    const filteredProducts = requestedShelf
      ? calculatedProducts.filter((product) => product.shelfName && product.shelfName.toLowerCase() === requestedShelf.toLowerCase())
      : calculatedProducts

    return NextResponse.json({
      products: filteredProducts.map((product) => ({
        productId: product.productId,
        productName: product.productName,
        productKey: product.productKey,
        availablePieces: product.expectedPcs,
        shortestExpiry: product.expiry,
        shelfId: null,
        shelfName: product.shelfName,
        packsPerCarton: product.packsPerCarton,
        piecesPerPack: product.pcsCount,
        cartonEnabled: product.cartonEnabled,
        packEnabled: product.packEnabled,
        pcsSalesPrice: product.salesPrice,
        packSalesPrice: product.salesPrice,
        cartonSalesPrice: product.salesPrice,
        countOrder: dailyCountOrders.get(product.productKey) ?? null,
        ...(savedLines.has(product.productKey) ? {
          savedCountedPcs: savedLines.get(product.productKey)?.countedPcs ?? null,
          savedCountedPacks: savedLines.get(product.productKey)?.countedPacks ?? null,
          savedExpiry: savedLines.get(product.productKey)?.expiry ?? null,
        } : {}),
      })),
      shelves,
      savedCount: daySessions.length ? {
        id: daySessions[0].id,
        date: daySessions[0].date,
        lines: [...savedLines.values()],
      } : null,
      maxCountOrder: Math.max(0, ...dailyCountOrders.values()),
    })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load count data" }, { status: 500 })
  }
}

export async function PUT(req: Request) {
  try {
    const denied = await requireStaffPermission("stockCount")
    if (denied) return denied
    const session = await auth()
    if (session?.user?.role !== "admin" && session?.user?.role !== "staff") return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
    const body = await req.json()
    const id = String(body.id || "")
    if (!id || !Array.isArray(body.lines) || body.lines.length === 0) return NextResponse.json({ error: "Count id and lines are required" }, { status: 400 })
    const countDate = body.date ? new Date(`${String(body.date).slice(0, 10)}T00:00:00.000Z`) : undefined
    const dateText = countDate?.toISOString().slice(0, 10)
    const orderedLines = dateText ? await assignStockCountOrders(dateText, body.lines) : body.lines
    const names = [...new Set(orderedLines.map((line: any) => String(line.productName || "").trim()).filter(Boolean))]
    const catalogProducts = names.length ? await prisma.product.findMany({
      where: { OR: names.map((name: string) => ({ name: { equals: name, mode: "insensitive" as const } })) },
      select: { id: true, name: true },
    }) : []
    const productIds = new Map(catalogProducts.map((product) => [product.name.replace(/\s+/g, " ").trim().toLowerCase(), product.id]))
    const updated = await prisma.stockCount.update({
      where: { id },
      data: {
        date: countDate,
        shelfId: body.shelfId || undefined,
        shelfName: body.shelfName || undefined,
        lines: {
          deleteMany: {},
          create: orderedLines.map((line: any) => {
            const countedPcs = line.countedPcs === "" || line.countedPcs == null ? null : Number(line.countedPcs)
            const productName = String(line.productName || "").trim()
            return {
              ...(productIds.has(productName.replace(/\s+/g, " ").trim().toLowerCase())
                ? { productId: productIds.get(productName.replace(/\s+/g, " ").trim().toLowerCase()) }
                : {}),
              productName,
              countOrder: line.countOrder ?? undefined,
              shelfName: line.shelfName || undefined,
              expectedPcs: Number(line.expectedPcs) || 0,
              countedPcs,
              countedPacks: line.countedPacks === "" || line.countedPacks == null ? null : Number(line.countedPacks),
              differencePcs: countedPcs == null ? null : countedPcs - (Number(line.expectedPcs) || 0),
              expiry: line.expiry ? new Date(line.expiry) : null,
              packsPerCarton: line.packsPerCarton ? Number(line.packsPerCarton) : null,
              piecesPerPack: line.piecesPerPack ? Number(line.piecesPerPack) : null,
            }
          }),
        },
      },
      include: { lines: true, shelf: true },
    })
    return NextResponse.json(updated)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to update stock count" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  try {
    const denied = await requireStaffPermission("stockCount")
    if (denied) return denied
    const session = await auth()
    if (session?.user?.role !== "admin" && session?.user?.role !== "staff") return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
    const body = await req.json()
    const { date, shelfId, shelfName, note, lines } = body

    if (!Array.isArray(lines) || lines.length === 0) {
      return NextResponse.json({ error: "No count lines provided" }, { status: 400 })
    }
    if (body.individualTable === true) {
      const tableName = String(body.tableName || "").trim()
      const dateText = String(date || new Date().toISOString().slice(0, 10)).slice(0, 10)
      if (!tableName) return NextResponse.json({ error: "A count table name is required" }, { status: 400 })
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return NextResponse.json({ error: "Invalid count date" }, { status: 400 })
      const countDate = new Date(`${dateText}T00:00:00.000Z`)
      if (Number.isNaN(countDate.getTime()) || countDate.toISOString().slice(0, 10) !== dateText) {
        return NextResponse.json({ error: "Invalid count date" }, { status: 400 })
      }
      const asOfDate = new Date(countDate.getTime() - 1)
      const products = await getCountProducts(asOfDate)
      const productsByKey = new Map(products.map((product) => [product.productKey, product]))
      const seenProducts = new Set<string>()
      const countLines = []
      for (const [index, line] of lines.entries()) {
        const productName = String(line.productName || "").replace(/\s+/g, " ").trim()
        const key = productName.toLowerCase()
        const product = productsByKey.get(key)
        if (!product) {
          return NextResponse.json({ error: `Product "${productName}" is not available in the stock-count catalog` }, { status: 400 })
        }
        if (seenProducts.has(key)) return NextResponse.json({ error: `Product "${productName}" is listed more than once` }, { status: 400 })
        seenProducts.add(key)
        const countedPcs = line.countedPcs == null || line.countedPcs === "" ? null : Number(line.countedPcs)
        if (countedPcs !== null && (!Number.isSafeInteger(countedPcs) || countedPcs < 0)) {
          return NextResponse.json({ error: `Count for "${productName}" must be a non-negative whole number` }, { status: 400 })
        }
        countLines.push({
          productId: product.productId,
          productName: product.productName,
          shelfName: product.shelfName || undefined,
          countOrder: index + 1,
          expectedPcs: Math.round(product.expectedPcs),
          countedPcs,
          countedPacks: null,
          differencePcs: countedPcs == null ? null : countedPcs - Math.round(product.expectedPcs),
          expiry: product.expiry,
          packsPerCarton: product.packsPerCarton || undefined,
          piecesPerPack: product.pcsCount || undefined,
        })
      }

      const created = await prisma.stockCount.create({
        data: {
          date: countDate,
          note: tableName,
          createdById: session.user.id,
          staffName: session.user.name || undefined,
          lines: { create: countLines },
        },
        include: { lines: true, shelf: true },
      })
      return NextResponse.json(created)
    }

    const result = await saveDailyStockCount({
      date: date ? String(date) : new Date().toISOString().slice(0, 10),
      shelfId: shelfId || undefined,
      shelfName: shelfName || undefined,
      note: note ? String(note) : undefined,
      lines,
      createdById: session.user.id,
      staffName: session.user.name || undefined,
    })

    await Promise.all(lines.filter((line: any) => line.shelfName?.trim()).map((line: any) =>
      saveProductShelfAssignment(String(line.productName), String(line.shelfName), line.shelfId).catch(() => {}),
    ))

    return NextResponse.json({ ...result.count, updatedForDay: result.updated })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to save stock count" }, { status: 500 })
  }
}
