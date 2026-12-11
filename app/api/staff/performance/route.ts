import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

const dayKey = (date: Date) => new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Lagos",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(date)

const isDateInput = (value: string | null): value is string =>
  Boolean(value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(new Date(`${value}T00:00:00.000Z`).getTime()))

export async function GET(request: Request) {
  const session = await auth()
  const role = session?.user?.role
  const currentUserId = session?.user?.id
  if ((role !== "admin" && role !== "staff") || !currentUserId) {
    return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
  }

  const params = new URL(request.url).searchParams
  const requestedStaffId = params.get("staffId") || currentUserId
  if (!/^[a-f\d]{24}$/i.test(requestedStaffId)) {
    return NextResponse.json({ error: "A valid staff account is required" }, { status: 400 })
  }
  if (role !== "admin" && requestedStaffId !== currentUserId) {
    return NextResponse.json({ error: "Staff may only view their own performance" }, { status: 403 })
  }

  const staff = await prisma.user.findUnique({
    where: { id: requestedStaffId },
    select: { id: true, name: true, email: true, role: true },
  })
  if (!staff || !["staff", "admin"].includes(staff.role)) {
    return NextResponse.json({ error: "Staff or administrator account not found" }, { status: 404 })
  }

  const now = new Date()
  const currentDay = dayKey(now)
  const defaultFrom = `${currentDay.slice(0, 7)}-01`
  const fromValue = params.get("from") || defaultFrom
  const toValue = params.get("to") || currentDay
  if (!isDateInput(fromValue) || !isDateInput(toValue) || fromValue > toValue) {
    return NextResponse.json({ error: "Provide a valid date range." }, { status: 400 })
  }

  const from = new Date(`${fromValue}T00:00:00.000Z`)
  const to = new Date(`${toValue}T23:59:59.999Z`)
  const bufferedFrom = new Date(from.getTime() - 24 * 60 * 60 * 1000)
  const bufferedTo = new Date(to.getTime() + 24 * 60 * 60 * 1000)
  const staffName = staff.name?.trim() || staff.email

  try {
    const orders = await prisma.cart.findMany({
      where: {
        status: { in: ["paid", "processing", "accepted", "confirmed"] },
        AND: [
          {
            OR: [
              { staffId: staff.id },
              { staffId: { isSet: false }, staffName: { equals: staffName, mode: "insensitive" } },
              { staffId: null, staffName: { equals: staffName, mode: "insensitive" } },
            ],
          },
          {
            OR: [
              {
                channel: "store",
                OR: [
                  { saleDate: { gte: bufferedFrom, lte: bufferedTo } },
                  { saleDate: { isSet: false }, createdAt: { gte: bufferedFrom, lte: bufferedTo } },
                ],
              },
              {
                channel: "online",
                OR: [
                  { staffActionAt: { gte: bufferedFrom, lte: bufferedTo } },
                  { staffActionAt: { isSet: false }, updatedAt: { gte: bufferedFrom, lte: bufferedTo } },
                  { staffActionAt: { isSet: false }, createdAt: { gte: bufferedFrom, lte: bufferedTo } },
                ],
              },
            ],
          },
        ],
      },
      select: {
        total: true,
        channel: true,
        saleDate: true,
        staffActionAt: true,
        createdAt: true,
        updatedAt: true,
      },
    })

    const daily = new Map<string, { date: string; revenue: number; salesCount: number; posSales: number; approvedOrders: number }>()
    const cursor = new Date(`${fromValue}T00:00:00.000Z`)
    const end = new Date(`${toValue}T00:00:00.000Z`)
    while (cursor <= end) {
      const date = cursor.toISOString().slice(0, 10)
      daily.set(date, { date, revenue: 0, salesCount: 0, posSales: 0, approvedOrders: 0 })
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    }

    for (const order of orders) {
      const actionDate = order.channel === "store"
        ? order.saleDate ?? order.createdAt
        : order.staffActionAt ?? order.updatedAt ?? order.createdAt
      const date = dayKey(actionDate)
      const totals = daily.get(date)
      if (!totals) continue
      totals.revenue += order.total
      totals.salesCount += 1
      if (order.channel === "store") totals.posSales += 1
      if (order.channel === "online") totals.approvedOrders += 1
    }

    const dailyTotals = Array.from(daily.values())
    return NextResponse.json({
      staff: { id: staff.id, name: staff.name, email: staff.email, role: staff.role },
      dateRange: { from: fromValue, to: toValue },
      summary: {
        revenue: dailyTotals.reduce((sum, day) => sum + day.revenue, 0),
        salesCount: dailyTotals.reduce((sum, day) => sum + day.salesCount, 0),
        posSales: dailyTotals.reduce((sum, day) => sum + day.posSales, 0),
        approvedOrders: dailyTotals.reduce((sum, day) => sum + day.approvedOrders, 0),
        activeDays: dailyTotals.filter((day) => day.salesCount > 0).length,
      },
      daily: dailyTotals,
    }, { headers: { "Cache-Control": "no-store, max-age=0" } })
  } catch (error) {
    console.error("Unable to load staff performance", error)
    return NextResponse.json({ error: "Unable to load staff performance" }, { status: 500 })
  }
}
