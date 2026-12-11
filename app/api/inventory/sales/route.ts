import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { createStoreSaleCart } from "@/lib/store-sales"
import { requireStaffPermission } from "@/lib/staff-permissions"

export async function GET(req: Request) {
  const denied = await requireStaffPermission("enterSales")
  if (denied) return denied
  try {
    const requestUrl = new URL(req.url)
    const date = requestUrl.searchParams.get("date")
    const from = requestUrl.searchParams.get("from")
    const to = requestUrl.searchParams.get("to")
    const start = from || date
    const end = to || date
    const carts = await prisma.cart.findMany({
      where: {
        channel: "store",
        ...(start && end ? {
          OR: [
            { saleDate: { gte: new Date(`${start}T00:00:00.000Z`), lte: new Date(`${end}T23:59:59.999Z`) } },
            { rangeFrom: { lte: new Date(`${end}T23:59:59.999Z`) }, rangeTo: { gte: new Date(`${start}T00:00:00.000Z`) } },
          ],
        } : {}),
      },
      orderBy: [{ saleDate: "desc" }, { createdAt: "desc" }],
      include: { products: { include: { product: true } } },
    })

    return NextResponse.json(carts.map((cart) => ({
      id: cart.id,
      staffName: cart.staffName,
      date: cart.saleDate,
      rangeFrom: cart.rangeFrom,
      rangeTo: cart.rangeTo,
      customerName: cart.customerName ?? "",
      products: cart.products.map((item) => item.product?.name || item.customName || "").filter(Boolean),
      rows: cart.products.map((item) => ({
        ...((item.inventoryDetails && typeof item.inventoryDetails === "object" && !Array.isArray(item.inventoryDetails))
          ? item.inventoryDetails as Record<string, unknown>
          : {}),
        productName: item.product?.name || item.customName || "",
        qty: item.quantity,
        amount: item.total ?? item.quantity * (item.unitPrice ?? item.customPrice ?? 0),
        totalPcs: item.quantity,
        price: item.unitPrice ?? item.customPrice ?? 0,
      })),
      total: cart.total,
      paymentMethod: cart.paymentMethod,
      cashPaid: cart.cashPaid,
      posPayment: cart.posPayment,
      change: cart.change,
    })))
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load sales history" }, { status: 500 })
  }
}

export async function POST(req: Request) {
  const denied = await requireStaffPermission("enterSales")
  if (denied) return denied
  try {
    const session = await auth()
    const staffName = session?.user?.name?.trim() || session?.user?.email || "Staff"
    const staffId = session?.user?.id
    const body = await req.json()
    const { date, rows, customerName, paymentMethod, cashPaid, posPayment, change } = body

    if (Array.isArray(body.sections)) {
      const sections = body.sections.filter((section: any) => Array.isArray(section.rows) && section.rows.length > 0)
      if (!sections.length) return NextResponse.json({ error: "No rows provided" }, { status: 400 })

      const sales = await Promise.all(sections.map((section: any) => createStoreSaleCart({
        rows: section.rows,
        date,
        staffName,
        staffId,
        customerName: section.customerName,
        paymentMethod: section.paymentMethod,
        cashPaid: section.cashPaid === undefined ? undefined : Number(section.cashPaid),
        posPayment: section.posPayment === undefined ? undefined : Number(section.posPayment),
        change: section.change === undefined ? undefined : Number(section.change),
      })))
      return NextResponse.json(sales)
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ error: "No rows provided" }, { status: 400 })
    }

    const sale = await createStoreSaleCart({
      rows,
      date,
      staffName,
      staffId,
      customerName,
      paymentMethod,
      cashPaid: cashPaid === undefined ? undefined : Number(cashPaid),
      posPayment: posPayment === undefined ? undefined : Number(posPayment),
      change: change === undefined ? undefined : Number(change),
    })

    return NextResponse.json(sale)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to save sales" }, { status: 500 })
  }
}
