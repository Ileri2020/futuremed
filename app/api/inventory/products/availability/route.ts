import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { getCountProducts } from "@/lib/stock-counts"

export async function GET() {
  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  if (role !== "admin" && role !== "staff") {
    return NextResponse.json({ error: "Admin or staff access required" }, { status: 403 })
  }

  try {
    const products = await getCountProducts()
    return NextResponse.json(products.map((product) => {
      const netPieces = product.expectedPcs
      const sign = netPieces < 0 ? -1 : 1
      let remaining = Math.abs(netPieces)
      let cartons = 0
      let packs = 0
      const packsPerCarton = product.packsPerCarton
      const piecesPerPack = product.pcsCount

      if (product.cartonEnabled && packsPerCarton > 0 && piecesPerPack > 0) {
        cartons = Math.floor(remaining / (packsPerCarton * piecesPerPack))
        remaining %= packsPerCarton * piecesPerPack
      }
      if (product.packEnabled && piecesPerPack > 0) {
        packs = Math.floor(remaining / piecesPerPack)
        remaining %= piecesPerPack
      }

      return {
        productName: product.productName,
        expiry: product.expiry,
        availablePieces: netPieces,
        cartons: cartons * sign,
        packs: packs * sign,
        pieces: remaining * sign,
        packsPerCarton,
        piecesPerPack,
      }
    }))
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to load product availability" }, { status: 500 })
  }
}
