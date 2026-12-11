import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
    const withPrices = searchParams.get("withPrices") === "true"

    const products = await prisma.product.findMany({
      orderBy: { name: "asc" },
      select: withPrices ? { name: true, price: true, barcode: true } : { name: true },
    })
    return NextResponse.json(withPrices ? products : products.map((product) => product.name))
  } catch (error) {
    console.error(error)
    return NextResponse.json([], { status: 200 })
  }
}
