import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

export async function GET(req: Request) {
  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  if (role !== "admin" && role !== "staff") {
    return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const withPrices = searchParams.get("withPrices") === "true"
    const withImages = searchParams.get("withImages") === "true"

    const products = await prisma.product.findMany({
      orderBy: { name: "asc" },
      select: withImages
        ? { id: true, name: true, images: true }
        : withPrices
          ? { id: true, name: true, price: true, barcode: true }
          : { name: true },
    })
    return NextResponse.json(withPrices || withImages ? products : products.map((product) => product.name))
  } catch (error) {
    console.error(error)
    return NextResponse.json([], { status: 200 })
  }
}
