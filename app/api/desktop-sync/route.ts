import { auth } from "@/auth"
import { prisma } from "@/lib/prisma"
import { NextRequest, NextResponse } from "next/server"

type SyncModel = {
  label: string
  delegate: any
  staffAccess?: boolean
  readOnly?: boolean
  userRecord?: boolean
  publicAccess?: boolean
  publicSelect?: Record<string, boolean>
}

const syncModels: Record<string, SyncModel> = {
  user: { label: "Users", delegate: prisma.user, readOnly: true, userRecord: true },
  post: { label: "Posts", delegate: prisma.post },
  notification: { label: "Notifications", delegate: prisma.notification, readOnly: true },
  category: {
    label: "Categories",
    delegate: prisma.category,
    publicAccess: true,
    publicSelect: { id: true, name: true, description: true, image: true },
  },
  product: {
    label: "Products",
    delegate: prisma.product,
    publicAccess: true,
    publicSelect: {
      id: true,
      name: true,
      description: true,
      categoryId: true,
      activeIngredientIds: true,
      for: true,
      brandId: true,
      price: true,
      healthConcernIds: true,
      images: true,
      regulatoryClassification: true,
      requiresPrescription: true,
      weight: true,
      numberPcs: true,
      form: true,
      createdAt: true,
      updatedAt: true,
      version: true,
    },
  },
  stock: { label: "Stock", delegate: prisma.stock },
  inventory: { label: "Inventory records", delegate: prisma.inventory, staffAccess: true },
  inventorySale: { label: "Inventory sale lines", delegate: prisma.inventorySale, staffAccess: true },
  vitalReading: { label: "Vital readings", delegate: prisma.vitalReading, staffAccess: true },
  inventoryStock: { label: "Inventory stock lines", delegate: prisma.inventoryStock, staffAccess: true },
  productShelf: { label: "Product shelf assignments", delegate: prisma.productShelf, staffAccess: true },
  shelf: { label: "Shelves", delegate: prisma.shelf, staffAccess: true },
  stockCount: { label: "Stock counts", delegate: prisma.stockCount, staffAccess: true },
  stockCountLine: { label: "Stock count lines", delegate: prisma.stockCountLine, staffAccess: true },
  expense: { label: "Expenses", delegate: prisma.expense, staffAccess: true },
  expenseItem: { label: "Expense items", delegate: prisma.expenseItem, staffAccess: true },
  bulkPrice: {
    label: "Bulk prices",
    delegate: prisma.bulkPrice,
    publicAccess: true,
    publicSelect: { id: true, productId: true, name: true, quantity: true, price: true },
  },
  cart: { label: "Carts", delegate: prisma.cart, readOnly: true },
  cartItem: { label: "Cart items", delegate: prisma.cartItem, readOnly: true },
  payment: { label: "Payments", delegate: prisma.payment, readOnly: true },
  coupon: { label: "Coupons", delegate: prisma.coupon },
  deliveryFee: { label: "Delivery fees", delegate: prisma.deliveryFee },
  shippingAddress: { label: "Shipping addresses", delegate: prisma.shippingAddress, readOnly: true },
  refund: { label: "Refunds", delegate: prisma.refund, readOnly: true },
  featuredProduct: {
    label: "Featured products",
    delegate: prisma.featuredProduct,
    publicAccess: true,
    publicSelect: { id: true, productId: true },
  },
  review: { label: "Reviews", delegate: prisma.review, readOnly: true },
  priceFeedback: { label: "Price feedback", delegate: prisma.priceFeedback, readOnly: true },
  wishlist: { label: "Wishlists", delegate: prisma.wishlist, readOnly: true },
  message: { label: "Messages", delegate: prisma.message, readOnly: true },
  brand: {
    label: "Brands",
    delegate: prisma.brand,
    publicAccess: true,
    publicSelect: { id: true, name: true, order: true },
  },
  vendor: { label: "Vendors", delegate: prisma.vendor },
  productVendor: { label: "Product vendors", delegate: prisma.productVendor },
  activeIngredient: {
    label: "Active ingredients",
    delegate: prisma.activeIngredient,
    publicAccess: true,
    publicSelect: { id: true, name: true },
  },
  healthConcern: {
    label: "Health concerns",
    delegate: prisma.healthConcern,
    publicAccess: true,
    publicSelect: { id: true, name: true },
  },
  visit: { label: "Visits", delegate: prisma.visit, readOnly: true },
  affiliate: { label: "Affiliates", delegate: prisma.affiliate, readOnly: true },
  affiliateReferral: { label: "Affiliate referrals", delegate: prisma.affiliateReferral, readOnly: true },
  affiliatePayout: { label: "Affiliate payouts", delegate: prisma.affiliatePayout, readOnly: true },
  advertext: { label: "Advertisement texts", delegate: prisma.advertext },
  heavilyDiscountedProduct: { label: "Discounted products", delegate: prisma.heavilyDiscountedProduct },
  comment: { label: "Comments", delegate: prisma.comment, readOnly: true },
  like: { label: "Likes", delegate: prisma.like, readOnly: true },
  auditLog: { label: "Audit logs", delegate: prisma.auditLog, readOnly: true },
}

async function getAuthorizedModels() {
  const session = await auth()
  const role = session?.user?.role
  return {
    role,
    models: Object.entries(syncModels).filter(([, model]) =>
      role === "admin" || model.publicAccess || (role === "staff" && model.staffAccess),
    ),
  }
}

export async function GET(request: NextRequest) {
  try {
    const authorization = await getAuthorizedModels()
    const { role, models } = authorization

    const { searchParams } = new URL(request.url)
    const modelName = searchParams.get("model")
    if (!modelName) {
      return NextResponse.json({
        models: models.map(([name, model]) => ({
          name,
          label: model.label,
          canWrite: !model.readOnly
            && (role === "admin" || (role === "staff" && model.staffAccess === true)),
        })),
      })
    }

    const model = models.find(([name]) => name === modelName)?.[1]
    if (!model) return NextResponse.json({ error: "Model is not available to this account" }, { status: 403 })

    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 250, 1), 500)
    const offset = Math.max(Number(searchParams.get("offset")) || 0, 0)
    const canReadFullModel = role === "admin" || (role === "staff" && model.staffAccess === true)
    const [records, total] = await Promise.all([
      model.userRecord
        ? model.delegate.findMany({
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              professionalType: true,
              regNumber: true,
              licenseImage: true,
              facilityName: true,
              facilityAddress: true,
              facilityRegNumber: true,
              verificationStatus: true,
              avatarUrl: true,
              contact: true,
              walletBalance: true,
              walletCurrency: true,
              acceptedTerms: true,
              acceptedPrivacy: true,
              acceptedReturns: true,
              createdAt: true,
              updatedAt: true,
            },
            take: limit,
            skip: offset,
            orderBy: { id: "asc" },
          })
        : model.delegate.findMany({
            ...(!canReadFullModel && model.publicSelect ? { select: model.publicSelect } : {}),
            take: limit,
            skip: offset,
            orderBy: { id: "asc" },
          }),
      model.delegate.count(),
    ])
    return NextResponse.json({ records, total })
  } catch (error) {
    console.error("Desktop sync read failed", error)
    return NextResponse.json({ error: "Unable to read desktop sync data" }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const authorization = await getAuthorizedModels()
    if (authorization.role !== "admin" && authorization.role !== "staff") {
      return NextResponse.json({ error: "Staff access required" }, { status: 403 })
    }
    const { role, models } = authorization

    const { searchParams } = new URL(request.url)
    const modelName = searchParams.get("model")
    const recordId = searchParams.get("id")
    const model = models.find(([name]) => name === modelName)?.[1]
    if (!model) return NextResponse.json({ error: "Model is not available to this account" }, { status: 403 })
    if (model.readOnly || (role !== "admin" && !model.staffAccess)) {
      return NextResponse.json({ error: "This model cannot be written by this account" }, { status: 403 })
    }
    if (!recordId) return NextResponse.json({ error: "A record ID is required" }, { status: 400 })

    await model.delegate.delete({ where: { id: recordId } })
    return NextResponse.json({ deleted: recordId })
  } catch (error) {
    console.error("Desktop sync delete failed", error)
    return NextResponse.json({ error: "Unable to delete desktop sync data" }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const authorization = await getAuthorizedModels()
    if (authorization.role !== "admin" && authorization.role !== "staff") {
      return NextResponse.json({ error: "Staff access required" }, { status: 403 })
    }
    const { role, models } = authorization

    const body = await request.json()
    const modelName = typeof body.model === "string" ? body.model : ""
    const model = models.find(([name]) => name === modelName)?.[1]
    if (!model) return NextResponse.json({ error: "Model is not available to this account" }, { status: 403 })
    if (model.readOnly || (role !== "admin" && !model.staffAccess)) {
      return NextResponse.json({ error: "This model cannot be written by this account" }, { status: 403 })
    }
    if (!Array.isArray(body.records) || body.records.length > 100) {
      return NextResponse.json({ error: "A batch of up to 100 records is required" }, { status: 400 })
    }

    const records = []
    for (const value of body.records) {
      if (!value || typeof value !== "object" || typeof value.id !== "string" || !value.id) {
        return NextResponse.json({ error: "Every record must have a string ID" }, { status: 400 })
      }
      if (model.userRecord && "password" in value) {
        return NextResponse.json({ error: "Authentication fields cannot be synchronized" }, { status: 400 })
      }
      records.push(await model.delegate.upsert({
        where: { id: value.id },
        create: value,
        update: Object.fromEntries(Object.entries(value).filter(([key]) => key !== "id")),
      }))
    }

    return NextResponse.json({ records })
  } catch (error) {
    console.error("Desktop sync write failed", error)
    return NextResponse.json({ error: "Unable to write desktop sync data" }, { status: 500 })
  }
}
