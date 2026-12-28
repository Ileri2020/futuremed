import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { APPROVED_INVENTORY_WHERE } from "@/lib/stock-approval"

export const dynamic = "force-dynamic"

type DailyTotals = {
  date: string
  customers: number
  revenue: number
  totalCost: number
  grossProfit: number
  expenses: number
  netProfit: number
}

type ProductSalesTotals = {
  name: string
  revenue: number
  quantity: number
  grossProfit: number
}

type StockSalesPrices = {
  name: string
  pcsSalesPrice?: number
  packSalesPrice?: number
  cartonSalesPrice?: number
}

const dayKey = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)

/** Total pieces from any stock or sale row */
const pcsOf = (row: {
  totalPcs?: number | null
  addedQuantity?: number | null
  qty?: number | null
  pcsQty?: number | null
  packQty?: number | null
  pcsCount?: number | null
  cartonQty?: number | null
  packsPerCarton?: number | null
  pack?: boolean
  carton?: boolean
}) => {
  if (row.totalPcs != null && row.totalPcs > 0) return row.totalPcs
  const hasUnitBreakdown = row.cartonQty != null || row.packQty != null || row.pcsQty != null
  const quantity = row.qty ?? row.addedQuantity
  if (!hasUnitBreakdown) {
    if (row.carton && quantity != null) return quantity * (row.packsPerCarton ?? 1) * (row.pcsCount ?? 1)
    if (row.pack && quantity != null) return quantity * (row.pcsCount ?? 1)
    return row.totalPcs ?? quantity ?? 0
  }
  return (row.cartonQty ?? 0) * (row.packsPerCarton ?? 1) * (row.pcsCount ?? 1) +
    (row.packQty ?? 0) * (row.pcsCount ?? 1) +
    (row.pcsQty ?? 0)
}

const costPerPieceOf = (row: Parameters<typeof pcsOf>[0] & {
  costPerProduct?: number | null
  pcsCostPrice?: number | null
  costPrice?: number | null
}) => {
  if (row.costPerProduct != null && row.costPerProduct > 0) return row.costPerProduct
  if (row.pcsCostPrice != null && row.pcsCostPrice > 0) return row.pcsCostPrice
  const quantity = pcsOf(row)
  return row.costPrice != null && row.costPrice > 0 && quantity > 0
    ? row.costPrice / quantity
    : 0
}

export async function GET(request: Request) {
  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  if (role !== "admin" && role !== "staff") return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })

  const params = new URL(request.url).searchParams
  const fromValue = params.get("from")
  const toValue = params.get("to")
  if (
    !fromValue ||
    !toValue ||
    !/^\d{4}-\d{2}-\d{2}$/.test(fromValue) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(toValue)
  ) {
    return NextResponse.json({ error: "Provide valid from and to dates." }, { status: 400 })
  }

  const from = new Date(`${fromValue}T00:00:00.000Z`)
  const to = new Date(`${toValue}T23:59:59.999Z`)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return NextResponse.json({ error: "The date range is invalid." }, { status: 400 })
  }

  // Buffer ±1 day to handle timezone edge-cases
  const bufferedFrom = new Date(from.getTime() - 24 * 60 * 60 * 1000)
  const bufferedTo = new Date(to.getTime() + 24 * 60 * 60 * 1000)

  try {
    // 1. Sales in date range
    const [salesCarts, salesThroughDate, stockInventories, standaloneStocks] = await Promise.all([prisma.cart.findMany({
      where: {
        channel: { in: ["online", "store"] },
        status: "paid",
        saleDate: { gte: bufferedFrom, lte: bufferedTo },
      },
      select: {
        id: true,
        saleDate: true,
        createdAt: true,
        userId: true,
        channel: true,
        customerName: true,
        products: { include: { product: { select: { name: true } } } },
      },
    }), prisma.cart.findMany({
      where: {
        channel: { in: ["online", "store"] },
        status: "paid",
        OR: [
          { saleDate: { lte: bufferedTo } },
          { saleDate: { isSet: false }, createdAt: { lte: bufferedTo } },
        ],
      },
      select: {
        saleDate: true,
        createdAt: true,
        products: { select: { productId: true, quantity: true } },
      },
    }), prisma.inventory.findMany({
      where: { type: "stock", ...APPROVED_INVENTORY_WHERE },
      include: { stocks: { include: { product: { select: { id: true, name: true, price: true } } } } },
      orderBy: { date: "asc" },
    }), prisma.stock.findMany({
      where: { inventoryId: { isSet: false } },
      include: { product: { select: { id: true, name: true, price: true } } },
      orderBy: { createdAt: "asc" },
    })])

    const salesInventories = salesCarts.map((cart) => ({
      id: cart.id,
      date: cart.saleDate ?? cart.createdAt,
      sales: cart.products.map((item) => {
        const details = item.inventoryDetails && typeof item.inventoryDetails === "object" && !Array.isArray(item.inventoryDetails)
          ? item.inventoryDetails as Record<string, unknown> : {}
        return {
          ...details,
          customerName: cart.customerName || (cart.channel === "online" ? cart.userId : null),
          productName: item.product?.name || item.customName || "",
          total: item.total,
          price: item.unitPrice ?? item.customPrice,
          qty: item.quantity,
          totalPcs: item.quantity,
          costPrice: item.costPrice,
        }
      }),
    }))
    const stockPurchaseInventories = stockInventories.map((inventory) => ({
      ...inventory,
      stocks: inventory.stocks.map((stock) => ({ ...stock, productName: stock.product.name })),
    }))
    const standaloneStockInventories = standaloneStocks.map((stock) => ({
      id: stock.id,
      date: stock.createdAt,
      rangeFrom: null,
      rangeTo: null,
      total: costPerPieceOf(stock) * pcsOf(stock),
      createdAt: stock.createdAt,
      stocks: [{ ...stock, productName: stock.product.name }],
    }))
    const allStockInventories = [...stockPurchaseInventories, ...standaloneStockInventories]
    const allInventoriesForStock = [
      ...allStockInventories.map((inventory) => ({
        type: "stock",
        stocks: inventory.stocks,
        sales: [],
      })),
      ...salesInventories.map((inventory) => ({
        type: "sale",
        stocks: [],
        sales: inventory.sales,
      })),
    ]

    // 4. Expenses in date range (including span expenses)
    const expensesInRange = await prisma.expense.findMany({
      where: {
        OR: [
          { date: { gte: bufferedFrom, lte: bufferedTo } },
          {
            items: {
              some: {
                span: true,
                spanFrom: { lte: bufferedTo },
                spanTo: { gte: bufferedFrom },
              },
            },
          },
        ],
      },
      select: {
        date: true,
        total: true,
        items: {
          select: {
            amount: true,
            span: true,
            spanFrom: true,
            spanTo: true,
          },
        },
      },
    })

    // 5. Build date-aware cost-per-piece histories from stock entries.
    //    Always derive cost-per-piece from (batch total cost ÷ batch pieces).
    //    pcsCostPrice is used only when it differs from costPrice (i.e. was explicitly
    //    set as a true per-unit cost); when pcsCostPrice equals costPrice and totalPcs
    //    is 1 (a common data-entry artefact for single-pack products), it represents
    //    the whole-batch cost and must be divided by batchPcs just like costPrice.
    const productCostHistory = new Map<string, Array<{ date: string; costPerPiece: number }>>()
    for (const inv of allStockInventories) {
      for (const stock of inv.stocks) {
        const key = stock.productName.trim().toLowerCase()
        if (!key) continue

        const batchPcs = pcsOf(stock)
        let costPerPiece: number | null = null

        if (stock.inventoryId == null && stock.costPerProduct != null && stock.costPerProduct > 0) {
          costPerPiece = stock.costPerProduct
        } else if (
          stock.pcsCostPrice != null &&
          stock.pcsCostPrice > 0 &&
          stock.costPrice != null &&
          stock.costPrice > 0 &&
          // pcsCostPrice is a genuine per-unit cost only when it is strictly less than
          // costPrice (batch total). When equal, it was stored as the batch total price.
          Math.abs(stock.pcsCostPrice - stock.costPrice) > 0.01
        ) {
          // pcsCostPrice was explicitly computed as a per-unit value
          costPerPiece = stock.pcsCostPrice
        } else if (stock.costPrice != null && stock.costPrice > 0) {
          // Fall back to batch total ÷ batch pieces
          if (batchPcs > 0) costPerPiece = stock.costPrice / batchPcs
        } else if (stock.pcsCostPrice != null && stock.pcsCostPrice > 0 && batchPcs > 0) {
          // pcsCostPrice with no costPrice — treat as per-unit only if batchPcs > 1,
          // otherwise it may be a whole-batch value with unknown piece count.
          costPerPiece = batchPcs > 1 ? stock.pcsCostPrice : null
        }

        if (costPerPiece != null) {
          const history = productCostHistory.get(key) ?? []
          history.push({ date: dayKey(inv.date ?? inv.createdAt), costPerPiece })
          productCostHistory.set(key, history)
        }
      }
    }
    productCostHistory.forEach((history) => history.sort((a, b) => a.date.localeCompare(b.date)))

    // 6. Initialise daily map
    const days = new Map<string, DailyTotals>()
    const customerSets = new Map<string, Set<string>>()
    const dayCursor = new Date(`${fromValue}T00:00:00.000Z`)
    const endCursor = new Date(`${toValue}T00:00:00.000Z`)
    while (dayCursor <= endCursor) {
      const date = dayCursor.toISOString().slice(0, 10)
      days.set(date, { date, customers: 0, revenue: 0, totalCost: 0, grossProfit: 0, expenses: 0, netProfit: 0 })
      customerSets.set(date, new Set())
      dayCursor.setUTCDate(dayCursor.getUTCDate() + 1)
    }

    // 7. Accumulate revenue + COGS per day
    // Also track products sold with no cost history (never stocked / cost = 0)
    const unstockedMap = new Map<string, { name: string; lastSalePrice: number; lastDate: string; revenue: number }>()
    const productSalesMap = new Map<string, ProductSalesTotals>()

    for (const inventory of salesInventories) {
      if (!inventory.date) continue
      const date = dayKey(inventory.date)
      const totals = days.get(date)
      const customers = customerSets.get(date)
      if (!totals || !customers) continue

      // Track unique customers
      const customer = inventory.sales.find(
        (sale) => sale.customerSn != null || sale.customerName?.trim(),
      )
      customers.add(
        customer?.customerSn != null
          ? `sn:${customer.customerSn}`
          : customer?.customerName?.trim()
            ? `name:${customer.customerName.trim().toLowerCase()}`
            : inventory.id,
      )

      for (const sale of inventory.sales) {
        // Revenue: use stored total; fallback to price × soldPcs
        const soldPcs = pcsOf(sale)
        const revenue = sale.total ?? (sale.price ?? 0) * ((soldPcs || sale.qty) ?? 1)

        const key = sale.productName.trim().toLowerCase()
        const productTotals = productSalesMap.get(key) ?? {
          name: sale.productName.trim(),
          revenue: 0,
          quantity: 0,
          grossProfit: 0,
        }
        productTotals.revenue += revenue
        productTotals.quantity += soldPcs
        productSalesMap.set(key, productTotals)

        const history = productCostHistory.get(key) ?? []
        const saleCost = [...history].reverse().find((entry) => entry.date <= date) ?? history[0]

        // Skip products with 0 cost price (never stocked) from profit and loss calculation.
        // These are tracked separately in the unstockedProducts table.
        if (!saleCost || saleCost.costPerPiece <= 0) {
          // Still count sales revenue
          totals.revenue += revenue
          // Track last sold unit price for the unstocked products datatable
          const saleUnitPrice = (sale.price != null && sale.price > 0)
            ? sale.price
            : (soldPcs > 0 ? revenue / soldPcs : revenue)
          const existing = unstockedMap.get(key)
          if (!existing) {
            unstockedMap.set(key, { name: sale.productName.trim(), lastSalePrice: saleUnitPrice, lastDate: date, revenue })
          } else {
            existing.revenue += revenue
            if (date >= existing.lastDate) {
              existing.lastSalePrice = saleUnitPrice
              existing.lastDate = date
            }
          }
          continue
        }

        totals.revenue += revenue

        // Look up the latest cost-per-piece from stock history on or before this sale date.
        // Cap COGS to the line's own revenue as a safety net against unit-definition
        // mismatches (e.g. a product stocked as "1 pack" but sold by individual pieces).
        let cogs = 0
        if (soldPcs > 0) {
          const rawCogs = saleCost.costPerPiece * soldPcs
          // If COGS would exceed revenue by more than 50 % on a single line, the
          // cost-per-piece is almost certainly the result of a unit-definition mismatch.
          // Fall back to 0 for that line to avoid distorting the aggregate.
          cogs = rawCogs <= revenue * 1.5 ? rawCogs : 0
        }

        totals.totalCost += cogs
        const grossProfit = revenue - cogs
        totals.grossProfit += grossProfit
        productTotals.grossProfit += grossProfit
      }
    }

    // Propagate customer counts
    customerSets.forEach((set, date) => {
      const totals = days.get(date)
      if (totals) totals.customers = set.size
    })

    // 8. Distribute shared expenses across every date in their span.
    for (const expense of expensesInRange) {
      if (expense.items.length > 0) {
        for (const item of expense.items) {
          if (item.span && item.spanFrom && item.spanTo) {
            const firstSpanDay = dayKey(item.spanFrom)
            const lastSpanDay = dayKey(item.spanTo)
            const spanDays = Math.max(1, Math.round(
              (Date.parse(`${lastSpanDay}T00:00:00Z`) - Date.parse(`${firstSpanDay}T00:00:00Z`)) / 86_400_000,
            ) + 1)
            const rangeStart = firstSpanDay < fromValue ? fromValue : firstSpanDay
            const rangeEnd = lastSpanDay > toValue ? toValue : lastSpanDay
            for (let cursor = new Date(`${rangeStart}T00:00:00Z`); cursor <= new Date(`${rangeEnd}T00:00:00Z`); cursor.setUTCDate(cursor.getUTCDate() + 1)) {
              const totals = days.get(cursor.toISOString().slice(0, 10))
              if (totals) totals.expenses += item.amount / spanDays
            }
          } else {
            const totals = days.get(dayKey(expense.date))
            if (totals) totals.expenses += item.amount
          }
        }
      } else {
        const totals = days.get(dayKey(expense.date))
        if (totals) totals.expenses += expense.total
      }
    }

    // 9. Net profit = gross profit − expenses
    days.forEach((totals) => {
      totals.netProfit = totals.grossProfit - totals.expenses
    })

    // 10. On-hand stock by product (for bar chart)
    const stockByProduct = new Map<string, { name: string; quantity: number }>()
    for (const inventory of allInventoriesForStock) {
      if (inventory.type === "stock") {
        for (const stock of inventory.stocks) {
          const key = stock.productName.trim().toLowerCase()
          if (!key) continue
          const current = stockByProduct.get(key) ?? { name: stock.productName.trim(), quantity: 0 }
          current.quantity += pcsOf(stock)
          stockByProduct.set(key, current)
        }
      } else {
        for (const sale of inventory.sales) {
          const key = sale.productName.trim().toLowerCase()
          if (!key) continue
          const current = stockByProduct.get(key) ?? { name: sale.productName.trim(), quantity: 0 }
          current.quantity -= pcsOf(sale)
          stockByProduct.set(key, current)
        }
      }
    }

    const daily = Array.from(days.values())
    const stock = Array.from(stockByProduct.values())
      .sort((a, b) => b.quantity - a.quantity)
      .slice(0, 12)

    const stockPurchasesByCompany = new Map<string, { companyName: string; total: number; records: number }>()
    const stockPurchasesByDateMap = new Map<string, { date: string; dateLabel: string; companyName: string; total: number; records: number }>()

    for (const inventory of allStockInventories) {
      const purchaseDate = inventory.date ?? inventory.rangeTo ?? inventory.rangeFrom ?? inventory.createdAt
      const purchaseDay = dayKey(purchaseDate)
      if (purchaseDay < fromValue || purchaseDay > toValue) continue

      const standalone = inventory.stocks.length > 0 &&
        inventory.stocks.every((row) => row.inventoryId == null)
      const companyName =
        inventory.stocks.find((row) => row.companyName?.trim())?.companyName?.trim() ||
        (standalone ? "Unspecified supplier" : "Unknown supplier")
      const amount = standalone
        ? inventory.stocks.reduce((sum, row) => sum + costPerPieceOf(row) * pcsOf(row), 0)
        : Number(inventory.total) || 0
      const records = standalone ? inventory.stocks.length : 1

      // By-company totals (for supplier view)
      const company = stockPurchasesByCompany.get(companyName) ?? { companyName, total: 0, records: 0 }
      company.total += amount
      company.records += records
      stockPurchasesByCompany.set(companyName, company)

      // By-date-and-supplier totals (for date view)
      const dateKeyStr = `${purchaseDay}__${companyName}`
      const dateRow = stockPurchasesByDateMap.get(dateKeyStr) ?? {
        date: purchaseDay,
        dateLabel: purchaseDay,
        companyName,
        total: 0,
        records: 0,
      }
      dateRow.total += amount
      dateRow.records += records
      stockPurchasesByDateMap.set(dateKeyStr, dateRow)
    }

    const stockByProductId = new Map<string, {
      quantity: number
      costPerPiece: number
      retailPerPiece: number
      priceDate: string
    }>()
    let totalStockUnits = 0
    for (const inventory of allStockInventories) {
      const stockedAt = inventory.date ?? inventory.rangeTo ?? inventory.rangeFrom ?? inventory.createdAt
      const stockedDay = dayKey(stockedAt)
      for (const stock of inventory.stocks) {
        const quantity = pcsOf(stock)
        if (stockedDay >= fromValue && stockedDay <= toValue) totalStockUnits += quantity
        if (stockedDay > toValue) continue

        const productId = stock.productId
        if (!productId) continue
        const costPerPiece = costPerPieceOf(stock)
        const retailPerPiece =
          stock.pricePerProduct != null && stock.pricePerProduct > 0
            ? stock.pricePerProduct
            : stock.pcsSalesPrice != null && stock.pcsSalesPrice > 0
              ? stock.pcsSalesPrice
              : stock.product.price
        const productStock = stockByProductId.get(productId) ?? {
          quantity: 0,
          costPerPiece,
          retailPerPiece,
          priceDate: stockedDay,
        }
        productStock.quantity += quantity
        if (stockedDay >= productStock.priceDate) {
          productStock.costPerPiece = costPerPiece
          productStock.retailPerPiece = retailPerPiece
          productStock.priceDate = stockedDay
        }
        stockByProductId.set(productId, productStock)
      }
    }

    for (const cart of salesThroughDate) {
      const saleDate = cart.saleDate ?? cart.createdAt
      if (dayKey(saleDate) > toValue) continue
      for (const item of cart.products) {
        if (!item.productId) continue
        const productStock = stockByProductId.get(item.productId)
        if (productStock) productStock.quantity -= item.quantity
      }
    }
    let availableProductsCost = 0
    let availableStockRetailValue = 0
    for (const productStock of stockByProductId.values()) {
      const availableQuantity = Math.max(0, productStock.quantity)
      availableProductsCost += availableQuantity * productStock.costPerPiece
      availableStockRetailValue += availableQuantity * productStock.retailPerPiece
    }

    const stockPurchases = Array.from(stockPurchasesByCompany.values()).sort((a, b) => b.total - a.total)
    const stockPurchasesByDate = Array.from(stockPurchasesByDateMap.values()).sort((a, b) => a.date.localeCompare(b.date))

    const totalRevenue = daily.reduce((s, d) => s + d.revenue, 0)
    const totalCost = daily.reduce((s, d) => s + d.totalCost, 0)
    const totalGrossProfit = daily.reduce((s, d) => s + d.grossProfit, 0)
    const totalExpenses = daily.reduce((s, d) => s + d.expenses, 0)
    const totalNetProfit = daily.reduce((s, d) => s + d.netProfit, 0)

    const stockSalesPrices = new Map<string, StockSalesPrices>()
    const stockInventoriesByDate = [...allStockInventories].sort((a, b) => {
      const aDate = dayKey(a.date ?? a.rangeTo ?? a.rangeFrom ?? a.createdAt)
      const bDate = dayKey(b.date ?? b.rangeTo ?? b.rangeFrom ?? b.createdAt)
      return aDate.localeCompare(bDate)
    })
    for (const inventory of stockInventoriesByDate) {
      for (const stock of inventory.stocks) {
        const key = stock.productName.trim().toLowerCase()
        if (!key) continue
        const prices: StockSalesPrices = stockSalesPrices.get(key) ?? { name: stock.productName.trim() }
        if (stock.pcsSalesPrice != null && stock.pcsSalesPrice > 0) prices.pcsSalesPrice = stock.pcsSalesPrice
        if (stock.pricePerProduct != null && stock.pricePerProduct > 0) prices.pcsSalesPrice = stock.pricePerProduct
        if (stock.packSalesPrice != null && stock.packSalesPrice > 0) prices.packSalesPrice = stock.packSalesPrice
        if (stock.cartonSalesPrice != null && stock.cartonSalesPrice > 0) prices.cartonSalesPrice = stock.cartonSalesPrice
        stockSalesPrices.set(key, prices)
      }
    }

    return NextResponse.json({
      daily,
      stock,
      products: Array.from(productSalesMap.values()),
      stockSalesPrices: Array.from(stockSalesPrices.values()),
      stockPurchases,
      stockPurchasesByDate,
      stockMetrics: {
        totalStockUnits,
        availableProductsCost,
        availableStockRetailValue,
      },
      unstockedProducts: Array.from(unstockedMap.values())
        .map(({ name, lastSalePrice, revenue }) => ({ name, lastSalePrice, revenue }))
        .sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name)),
      summary: {
        customers: daily.reduce((s, d) => s + d.customers, 0),
        revenue: totalRevenue,
        totalCost,
        grossProfit: totalGrossProfit,
        expenses: totalExpenses,
        netProfit: totalNetProfit,
        // Legacy alias kept for any client that reads .profit
        profit: totalNetProfit,
        stockUnits: stock.reduce((s, p) => s + p.quantity, 0),
        stockPurchaseTotal: stockPurchases.reduce((sum, purchase) => sum + purchase.total, 0),
        stockPurchaseRecords: stockPurchases.reduce((sum, purchase) => sum + purchase.records, 0),
      },
    }, { headers: { "Cache-Control": "no-store, max-age=0" } })
  } catch (error) {
    console.error("Unable to load inventory analytics", error)
    return NextResponse.json({ error: "Unable to load inventory analytics." }, { status: 500 })
  }
}