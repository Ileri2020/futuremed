import { NextResponse } from "next/server"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth()
  if (session?.user?.role?.trim().toLowerCase() !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 })
  }

  const { id } = await params
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return NextResponse.json({ error: "Invalid stock purchase id" }, { status: 400 })
  }

  try {
    const result = await prisma.inventory.updateMany({
      where: { id, type: "stock", approvalStatus: "pending" },
      data: { approvalStatus: "approved", approvedById: session.user.id, approvedAt: new Date() },
    })
    if (result.count === 0) {
      return NextResponse.json({ error: "Pending stock purchase not found" }, { status: 404 })
    }
    return NextResponse.json({ approved: true })
  } catch (error) {
    console.error(error)
    return NextResponse.json({ error: "Unable to approve stock purchase" }, { status: 500 })
  }
}
