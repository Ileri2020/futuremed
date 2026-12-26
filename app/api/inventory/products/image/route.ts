import { NextResponse } from "next/server"
import type { Prisma } from "@prisma/client"
import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { getLegacyPrisma } from "@/lib/legacy-prisma"
import { handleUpload } from "../../../file/cloudinary"

const isStaff = async () => {
  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  return role === "admin" || role === "staff"
}

const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f\d]{24}$/i.test(value)

export async function GET(request: Request) {
  if (!(await isStaff())) {
    return NextResponse.json({ error: "Admin or staff access required." }, { status: 403 })
  }

  const query = new URL(request.url).searchParams.get("q")?.trim() ?? ""
  if (query.length < 2) {
    return NextResponse.json({ error: "Enter at least two letters to search the old database." }, { status: 400 })
  }

  try {
    const products = await getLegacyPrisma().product.findMany({
      where: {
        name: { contains: query, mode: "insensitive" },
        images: { isEmpty: false },
      },
      orderBy: { name: "asc" },
      take: 20,
      select: {
        id: true,
        name: true,
        images: true,
        description: true,
        price: true,
        barcode: true,
        minimumQuantity: true,
        inventorySize: true,
        scarce: true,
        for: true,
        regulatoryClassification: true,
        requiresPrescription: true,
        weight: true,
        numberPcs: true,
        form: true,
        brand: { select: { name: true } },
        activeIngredients: { select: { name: true } },
        healthConcerns: { select: { name: true } },
      },
    })

    return NextResponse.json(products.filter((product) => product.images.some((image) => image.trim().length > 0)))
  } catch (error) {
    console.error("Legacy product image search failed:", error)
    return NextResponse.json({ error: "Could not search product images in the old database." }, { status: 500 })
  }
}

export async function POST(request: Request) {
  if (!(await isStaff())) {
    return NextResponse.json({ error: "Admin or staff access required." }, { status: 403 })
  }

  try {
    const body = await request.json() as {
      productId?: unknown
      sourceProductId?: unknown
      includeProperties?: unknown
    }
    if (!isObjectId(body.productId) || !isObjectId(body.sourceProductId)) {
      return NextResponse.json({ error: "A valid current and old product must be selected." }, { status: 400 })
    }

    const [target, source] = await Promise.all([
      prisma.product.findUnique({ where: { id: body.productId }, select: { id: true, name: true, images: true } }),
      getLegacyPrisma().product.findUnique({
        where: { id: body.sourceProductId },
        select: {
          name: true,
          images: true,
          description: true,
          price: true,
          barcode: true,
          minimumQuantity: true,
          inventorySize: true,
          scarce: true,
          for: true,
          regulatoryClassification: true,
          requiresPrescription: true,
          weight: true,
          numberPcs: true,
          form: true,
          brand: { select: { name: true } },
          activeIngredients: { select: { name: true } },
          healthConcerns: { select: { name: true } },
        },
      }),
    ])
    if (!target) return NextResponse.json({ error: "The selected current product no longer exists." }, { status: 404 })
    if (!source || !source.images.some((image) => image.trim().length > 0)) {
      return NextResponse.json({ error: "The selected old product has no image to attach." }, { status: 404 })
    }

    const images = [...new Set([...target.images, ...source.images].map((image) => image.trim()).filter(Boolean))]
    const data: Prisma.ProductUpdateInput = { images }
    if (body.includeProperties === true) {
      if (source.description?.trim()) data.description = source.description
      if (source.price >= 0) data.price = source.price
      if (source.barcode) data.barcode = source.barcode
      if (source.minimumQuantity != null) data.minimumQuantity = source.minimumQuantity
      if (source.inventorySize) data.inventorySize = source.inventorySize
      if (source.scarce != null) data.scarce = source.scarce
      if (source.for.length) data.for = source.for
      if (source.regulatoryClassification) data.regulatoryClassification = source.regulatoryClassification
      if (source.requiresPrescription != null) data.requiresPrescription = source.requiresPrescription
      if (source.weight) data.weight = source.weight
      if (source.numberPcs) data.numberPcs = source.numberPcs
      if (source.form) data.form = source.form
      if (source.brand?.name) {
        data.brand = {
          connectOrCreate: {
            where: { name: source.brand.name },
            create: { name: source.brand.name },
          },
        }
      }
      if (source.activeIngredients.length) {
        data.activeIngredients = {
          connectOrCreate: source.activeIngredients.map(({ name }) => ({
            where: { name },
            create: { name },
          })),
        }
      }
      if (source.healthConcerns.length) {
        data.healthConcerns = {
          connectOrCreate: source.healthConcerns.map(({ name }) => ({
            where: { name },
            create: { name },
          })),
        }
      }
    }

    const product = await prisma.product.update({
      where: { id: target.id },
      data,
      select: { id: true, name: true, images: true },
    })
    return NextResponse.json({ product })
  } catch (error) {
    console.error("Attaching legacy product image failed:", error)
    return NextResponse.json({ error: "Could not attach the selected old product image." }, { status: 500 })
  }
}

export async function PUT(request: Request) {
  if (!(await isStaff())) {
    return NextResponse.json({ error: "Admin or staff access required." }, { status: 403 })
  }

  try {
    const form = await request.formData()
    const productId = form.get("productId")
    const file = form.get("file")
    if (!isObjectId(productId) || !(file instanceof File)) {
      return NextResponse.json({ error: "A current product and image file are required." }, { status: 400 })
    }
    if (!file.type.startsWith("image/")) {
      return NextResponse.json({ error: "Choose an image file." }, { status: 415 })
    }
    if (file.size === 0 || file.size > 10 * 1024 * 1024) {
      return NextResponse.json({ error: "The image must be between 1 byte and 10 MB." }, { status: 413 })
    }

    const target = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true, images: true },
    })
    if (!target) return NextResponse.json({ error: "The selected current product no longer exists." }, { status: 404 })

    const fileData = Buffer.from(await file.arrayBuffer()).toString("base64")
    const uploaded = await handleUpload(`data:${file.type};base64,${fileData}`)
    const images = [...new Set([...target.images, uploaded.url].map((image) => image.trim()).filter(Boolean))]
    const product = await prisma.product.update({
      where: { id: target.id },
      data: { images },
      select: { id: true, name: true, images: true },
    })
    return NextResponse.json({ product })
  } catch (error) {
    console.error("Uploading product camera image failed:", error)
    return NextResponse.json({ error: "Could not save the captured product image." }, { status: 500 })
  }
}
