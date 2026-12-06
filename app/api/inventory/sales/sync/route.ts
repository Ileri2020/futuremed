import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { createStoreSaleCart } from "@/lib/store-sales"

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const localSaleId = typeof body.localSaleId === "string" ? body.localSaleId : ""
    const sections = Array.isArray(body.sections)
      ? body.sections.filter((section: any) => Array.isArray(section.rows) && section.rows.length > 0)
      : []
    if (!localSaleId || !sections.length) {
      return NextResponse.json({ error: "A local sale ID and at least one sale row are required" }, { status: 400 })
    }

    const synced = []
    for (const [index, section] of sections.entries()) {
      const localSyncId = `${localSaleId}:${index}`
      const existing = await prisma.cart.findUnique({ where: { localSyncId }, select: { id: true } })
      if (existing) {
        synced.push({ id: existing.id, alreadySynced: true })
        continue
      }

      const cart = await createStoreSaleCart({
        rows: section.rows,
        date: body.date,
        staffName: String(body.staffName || "Local Staff").trim(),
        customerName: section.customerName,
        paymentMethod: section.paymentMethod,
        cashPaid: section.cashPaid === undefined ? undefined : Number(section.cashPaid),
        posPayment: section.posPayment === undefined ? undefined : Number(section.posPayment),
        change: section.change === undefined ? undefined : Number(section.change),
        localSyncId,
      })
      synced.push({ id: cart.id, alreadySynced: false })
    }

    return NextResponse.json({ synced })
  } catch (error) {
    console.error("Local sales sync failed", error)
    return NextResponse.json({ error: "Unable to sync local sales" }, { status: 500 })
  }
}