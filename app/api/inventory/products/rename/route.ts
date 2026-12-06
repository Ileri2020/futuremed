import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

export async function PATCH(request: Request) {
  try {
    const session = await auth()
    const role = session?.user?.role?.trim().toLowerCase()
    if (role !== "admin" && role !== "staff") return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
    const body = await request.json()
    const oldName = String(body.oldName || "").trim()
    const newName = String(body.newName || "").trim()

    if (!oldName || !newName) return NextResponse.json({ error: "Both product names are required" }, { status: 400 })
    if (oldName === newName) return NextResponse.json({ error: "The product name is unchanged" }, { status: 400 })

    const product = await prisma.product.findFirst({
      where: { name: { equals: oldName, mode: "insensitive" } },
      select: { id: true },
    })
    if (!product) return NextResponse.json({ error: "Product not found" }, { status: 404 })
    const existing = await prisma.product.findFirst({
      where: { name: { equals: newName, mode: "insensitive" }, id: { not: product.id } },
      select: { id: true },
    })
    if (existing) return NextResponse.json({ error: "A product with that name already exists" }, { status: 409 })
    await prisma.product.update({ where: { id: product.id }, data: { name: newName } })
    return NextResponse.json({ renamed: true, productName: newName })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to rename product" }, { status: 500 })
  }
}
