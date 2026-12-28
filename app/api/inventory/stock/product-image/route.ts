import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { resolveStockProducts } from "@/lib/stock-input"
import { requireStaffPermission } from "@/lib/staff-permissions"
import { handleUpload } from "@/app/api/file/cloudinary"

const MAX_IMAGE_SIZE = 8 * 1024 * 1024

export async function POST(request: Request) {
  const denied = await requireStaffPermission("stockCount")
  if (denied) return denied

  try {
    let productName = ""
    let image = ""
    let createOnly = false
    const contentType = request.headers.get("content-type") ?? ""
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData()
      productName = typeof form.get("productName") === "string" ? String(form.get("productName")).trim() : ""
      const file = form.get("file")
      if (!(file instanceof File) || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        return NextResponse.json({ error: "Choose a JPEG, PNG, or WebP image." }, { status: 415 })
      }
      if (file.size === 0 || file.size > MAX_IMAGE_SIZE) {
        return NextResponse.json({ error: "Image must be between 1 byte and 8 MB." }, { status: 413 })
      }
      const fileData = Buffer.from(await file.arrayBuffer()).toString("base64")
      image = `data:${file.type};base64,${fileData}`
    } else {
      const body = await request.json()
      productName = typeof body.productName === "string" ? body.productName.trim() : ""
      image = typeof body.image === "string" ? body.image : ""
      createOnly = body.createOnly === true
    }
    if (createOnly) {
      if (!productName) return NextResponse.json({ error: "A product name is required." }, { status: 400 })
      const products = await resolveStockProducts([productName], true)
      const product = products.get(productName.replace(/\s+/g, " ").trim().toLowerCase())
      if (!product) return NextResponse.json({ error: "Unable to create or find the selected product." }, { status: 400 })
      const current = await prisma.product.findUnique({ where: { id: product.id }, select: { images: true } })
      if (!current) return NextResponse.json({ error: "The selected product no longer exists." }, { status: 404 })
      return NextResponse.json({ product: { id: product.id, images: current.images } })
    }
    const match = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(image)
    if (!productName || !match) {
      return NextResponse.json({ error: "Provide a product name and a JPEG, PNG, or WebP image." }, { status: 400 })
    }
    if (Buffer.byteLength(match[1], "base64") > MAX_IMAGE_SIZE) {
      return NextResponse.json({ error: "Image must be 8 MB or smaller." }, { status: 413 })
    }

    const products = await resolveStockProducts([productName], true)
    const product = products.get(productName.replace(/\s+/g, " ").trim().toLowerCase())
    if (!product) {
      return NextResponse.json({ error: "Unable to create or find the selected product." }, { status: 400 })
    }

    const upload = await handleUpload(image)
    const current = await prisma.product.findUnique({
      where: { id: product.id },
      select: { images: true },
    })
    if (!current) return NextResponse.json({ error: "Product was not found after image upload." }, { status: 404 })

    const imageUrl = upload.secure_url
    await prisma.product.update({
      where: { id: product.id },
      data: { images: [imageUrl, ...current.images.filter((existingImage) => existingImage !== imageUrl)] },
    })
    const images = [imageUrl, ...current.images.filter((existingImage) => existingImage !== imageUrl)]
    return NextResponse.json({ imageUrl, product: { id: product.id, images } })
  } catch (error) {
    console.error("Unable to save count stock product image", error)
    const message = error instanceof Error ? error.message : ""
    const status = message.includes("duplicate catalog") ? 400 : 500
    return NextResponse.json(
      { error: status === 400 ? message : "Unable to upload and save product image." },
      { status },
    )
  }
}
