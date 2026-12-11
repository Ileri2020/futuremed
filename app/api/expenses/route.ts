import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { requireStaffPermission } from "@/lib/staff-permissions"

const optionalDate = (value: unknown) => value ? new Date(String(value)) : undefined

export async function GET(request: Request) {
  try {
    const params = new URL(request.url).searchParams
    const date = params.get("date")
    const from = params.get("from")
    const to = params.get("to")
    const start = from || date
    const end = to || date
    const expenses = await prisma.expense.findMany({
      where: start && end ? { date: { gte: new Date(`${start}T00:00:00.000Z`), lte: new Date(`${end}T23:59:59.999Z`) } } : undefined,
      orderBy: { date: "desc" },
      include: { items: true },
    })
    return NextResponse.json(expenses)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load expenses" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  const denied = await requireStaffPermission("enterExpenses")
  if (denied) return denied
  try {
    const body = await request.json()
    const rows = Array.isArray(body.rows)
      ? body.rows.filter((row: any) => String(row.name || "").trim() && Number(row.amount) >= 0)
      : []

    if (!rows.length) return NextResponse.json({ error: "Add at least one expense" }, { status: 400 })

    const items = rows.map((row: any) => ({
      name: String(row.name).trim(),
      amount: Number(row.amount),
      span: Boolean(row.span),
      spanFrom: row.span ? optionalDate(row.spanFrom) : undefined,
      spanTo: row.span ? optionalDate(row.spanTo) : undefined,
    }))

    const expense = await prisma.expense.create({
      data: {
        date: new Date(`${body.date || new Date().toISOString().slice(0, 10)}T00:00:00`),
        total: items.reduce((sum, item) => sum + item.amount, 0),
        items: { create: items },
      },
      include: { items: true },
    })

    return NextResponse.json(expense)
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to save expenses" }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  const denied = await requireStaffPermission("editExpenses")
  if (denied) return denied
  try {
    const body = await request.json()
    const id = typeof body.id === "string" ? body.id : ""
    const rows = Array.isArray(body.rows)
      ? body.rows.filter((row: any) => String(row.name || "").trim() && Number(row.amount) >= 0)
      : []
    if (!id || !rows.length) return NextResponse.json({ error: "Expense id and at least one valid item are required" }, { status: 400 })
    const date = body.date ? new Date(`${String(body.date).slice(0, 10)}T00:00:00`) : undefined
    if (date && Number.isNaN(date.getTime())) return NextResponse.json({ error: "Invalid expense date" }, { status: 400 })
    const items = rows.map((row: any) => ({
      name: String(row.name).trim(),
      amount: Number(row.amount),
      span: Boolean(row.span),
      spanFrom: row.span ? optionalDate(row.spanFrom) : undefined,
      spanTo: row.span ? optionalDate(row.spanTo) : undefined,
    }))
    const expense = await prisma.expense.update({
      where: { id },
      data: {
        ...(date ? { date } : {}),
        total: items.reduce((sum, item) => sum + item.amount, 0),
        items: { deleteMany: {}, create: items },
      },
      include: { items: true },
    })
    return NextResponse.json(expense)
  } catch (error) {
    console.error("Unable to update expenses", error)
    return NextResponse.json({ error: "Unable to update expenses" }, { status: 500 })
  }
}

export async function DELETE(request: Request) {
  const denied = await requireStaffPermission("editExpenses")
  if (denied) return denied
  try {
    const body = await request.json()
    const id = typeof body.id === "string" ? body.id : ""
    if (!id) return NextResponse.json({ error: "Expense id is required" }, { status: 400 })
    await prisma.expenseItem.deleteMany({ where: { expenseId: id } })
    await prisma.expense.delete({ where: { id } })
    return NextResponse.json({ deleted: true })
  } catch (error) {
    console.error("Unable to delete expenses", error)
    return NextResponse.json({ error: "Unable to delete expenses" }, { status: 500 })
  }
}
