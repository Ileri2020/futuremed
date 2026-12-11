import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { createStoreSaleCart } from "@/lib/store-sales"
import { requireStaffPermission } from "@/lib/staff-permissions"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await requireStaffPermission("enterSales")
  if (denied) return denied
  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid sales id" }, { status: 400 })
  const cart = await prisma.cart.findUnique({ where: { id }, include: { products: { include: { product: true } } } })
  if (!cart || cart.channel !== "store") return NextResponse.json({ error: "Sales record not found" }, { status: 404 })
  return NextResponse.json({
    id: cart.id,
    staffName: cart.staffName,
    date: cart.saleDate,
    rangeFrom: cart.rangeFrom,
    rangeTo: cart.rangeTo,
    paymentMethod: cart.paymentMethod,
    cashPaid: cart.cashPaid,
    posPayment: cart.posPayment,
    change: cart.change,
    sales: cart.products.map((item) => ({
      ...(item.inventoryDetails && typeof item.inventoryDetails === "object" && !Array.isArray(item.inventoryDetails)
        ? item.inventoryDetails as Record<string, unknown> : {}),
      id: item.id,
      productName: item.product?.name || item.customName || "",
      totalPcs: item.quantity,
      qty: item.quantity,
      price: item.unitPrice ?? item.customPrice,
      total: item.total,
    })),
  })
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireStaffPermission("editSales")
    if (denied) return denied
    const session = await auth()
    const staffName = session?.user?.name?.trim() || session?.user?.email || "Staff"
    const staffId = session?.user?.id
    const { id } = await params
    if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid sales id" }, { status: 400 })
    const body = await request.json()
    const sections = Array.isArray(body.sections) ? body.sections : []
    const rows = Array.isArray(body.rows)
      ? body.rows
      : sections.flatMap((section: any) => Array.isArray(section.rows)
        ? section.rows.map((row: any) => ({ ...row, customerName: row.customerName || section.customerName }))
        : [])
    if (!rows.length) return NextResponse.json({ error: "No rows provided" }, { status: 400 })

    const payment = sections[0] ?? body
    const previous = await prisma.cart.findUnique({ where: { id }, select: { userId: true, channel: true } })
    if (!previous || previous.channel !== "store") return NextResponse.json({ error: "Sales record not found" }, { status: 404 })
    const replacement = await createStoreSaleCart({
      rows,
      date: body.date,
      customerName: body.customerName,
      staffName,
      staffId,
      paymentMethod: payment.paymentMethod,
      cashPaid: payment.cashPaid === undefined ? undefined : Number(payment.cashPaid),
      posPayment: payment.posPayment === undefined ? undefined : Number(payment.posPayment),
      change: payment.change === undefined ? undefined : Number(payment.change),
    })
    await prisma.cart.delete({ where: { id } })
    return NextResponse.json(replacement)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to update sales" }, { status: 500 })
  }
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const denied = await requireStaffPermission("editSales")
    if (denied) return denied
    const { id } = await params
    if (!/^[a-f\d]{24}$/i.test(id)) return NextResponse.json({ error: "Invalid sales id" }, { status: 400 })

    const existing = await prisma.cart.findUnique({ where: { id }, select: { id: true, channel: true } })
    if (!existing || existing.channel !== "store") return NextResponse.json({ error: "Sales record not found" }, { status: 404 })
    await prisma.cartItem.deleteMany({ where: { cartId: id } })
    await prisma.cart.delete({ where: { id } })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to delete sales" }, { status: 500 })
  }
}
