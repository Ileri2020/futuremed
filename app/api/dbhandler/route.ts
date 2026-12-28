"use server";

import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcrypt";
import cloudinary from "cloudinary";
import { auth } from "@/auth";
import { appLogoUrl } from "@/data/env";
import { notifyPaidPrescriptionOrder } from "@/lib/pharmacy-review";
import { normalizeAccountEmail, normalizeAccountPhone } from "@/lib/account-identity";
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval";

cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function getProductCardSelect(relations: string[] = ["category", "brand", "stock"]): any {
  const select: Record<string, unknown> = {
    id: true,
    name: true,
    price: true,
    images: true,
    regulatoryClassification: true,
    requiresPrescription: true,
    form: true,
    numberPcs: true,
    weight: true,
  };
  const requestedRelations = new Set(relations);

  if (requestedRelations.has("category")) {
    select.category = { select: { id: true, name: true } };
  }
  if (requestedRelations.has("brand")) {
    select.brand = { select: { id: true, name: true } };
  }
  if (requestedRelations.has("stock")) {
    select.stock = {
      where: APPROVED_STOCK_WHERE,
      select: { addedQuantity: true, costPerProduct: true, pricePerProduct: true, createdAt: true },
    };
  }
  if (requestedRelations.has("activeIngredients")) {
    select.activeIngredients = { select: { id: true, name: true } };
  }
  if (requestedRelations.has("bulkPrices")) {
    select.bulkPrices = { select: { id: true, quantity: true, price: true } };
  }
  return select;
}

// Centralized model mapping
const modelMap: Record<string, any> = {
  cart: prisma.cart,
  cartItem: prisma.cartItem,
  category: prisma.category,
  coupon: prisma.coupon,
  featuredProduct: prisma.featuredProduct,
  notification: prisma.notification,
  payment: prisma.payment,
  post: prisma.post,
  product: prisma.product,
  refund: prisma.refund,
  review: prisma.review,
  shippingAddress: prisma.shippingAddress,
  stock: prisma.stock,
  user: prisma.user,
  message: prisma.message,
  comment: prisma.comment,
  comments: prisma.comment,
  like: prisma.like,
  likes: prisma.like,
  brand: prisma.brand,
  activeIngredient: prisma.activeIngredient,
  healthConcern: prisma.healthConcern,
  bulkPrice: prisma.bulkPrice,
  // @ts-ignore
  priceFeedback: prisma.priceFeedback,
  deliveryFee: prisma.deliveryFee,
};

// =====================
// Utilities
// =====================
function parseId(id: string | null, model: string) {
  if (!id) return null;
  return id;
}

function normalizeUserIdentity(payload: Record<string, any>): string | null {
  const rawEmail = typeof payload.email === "string" ? payload.email.trim() : "";
  const rawPhone = typeof payload.phone === "string"
    ? payload.phone.trim()
    : typeof payload.contact === "string"
      ? payload.contact.trim()
      : "";
  const email = rawEmail ? normalizeAccountEmail(rawEmail) : null;
  const phone = rawPhone ? normalizeAccountPhone(rawPhone) : null;

  if (rawEmail && !email) return "Enter a valid email address.";
  if (rawPhone && !phone && !email) return "Enter a valid phone number.";
  if (!email && !phone) return "An email address or phone number is required.";

  payload.email = email;
  payload.phone = phone;
  if (phone && typeof payload.contact === "string") payload.contact = phone;
  return null;
}

function parseHealthPackInput(payload: Record<string, unknown>) {
  const name = typeof payload.name === "string" ? payload.name.trim() : "";
  const description = typeof payload.description === "string" ? payload.description.trim() : "";
  const image = typeof payload.image === "string" ? payload.image.trim() : "";
  const categoryTag = typeof payload.categoryTag === "string" ? payload.categoryTag.trim() : "Health Pack";
  const discount = Number(payload.discount);
  const rawProductIds = Array.isArray(payload.productIds) ? payload.productIds : [];
  const productIds = Array.from(
    new Set(rawProductIds.filter((id): id is string => typeof id === "string").map((id) => id.trim()))
  );

  if (
    !name ||
    name.length > 120 ||
    description.length > 1000 ||
    image.length > 2000 ||
    categoryTag.length > 80 ||
    !Number.isFinite(discount) ||
    discount < 0 ||
    discount > 100 ||
    productIds.length === 0 ||
    productIds.length !== rawProductIds.length ||
    productIds.some((id) => !/^[a-f\d]{24}$/i.test(id))
  ) {
    return null;
  }

  return { name, description, image, categoryTag, discount, productIds };
}

async function handleUpload(file: File | string) {
  let dataURI = typeof file === "string" ? file : "";
  if (typeof file !== "string") {
    const buffer = await file.arrayBuffer();
    const b64 = Buffer.from(buffer).toString("base64");
    dataURI = `data:${file.type};base64,${b64}`;
  }
  return await cloudinary.v2.uploader.upload(dataURI, { resource_type: "auto" });
}

function parseHealthConcernList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return Array.from(
      new Set(value.map((v) => String(v).trim().toLowerCase()).filter(Boolean))
    );
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) return parseHealthConcernList(parsed);
      } catch {
        // Fallback to comma separation
      }
    }
    return Array.from(
      new Set(trimmed.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean))
    );
  }
  return [];
}

async function getCategoryHealthConcernMap(): Promise<Map<string, string[]>> {
  const map = new Map<string, string[]>();
  try {
    const res: any = await prisma.$runCommandRaw({
      find: "Category",
      projection: { _id: 1, healthConcern: 1 },
    });
    const docs = res?.cursor?.firstBatch || [];
    for (const doc of docs) {
      const id = doc?._id?.$oid || (typeof doc?._id === "string" ? doc._id : "");
      if (id) {
        map.set(id, Array.isArray(doc.healthConcern) ? doc.healthConcern : []);
      }
    }
  } catch (err) {
    console.error("Failed to load category healthConcern map:", err);
  }
  return map;
}

async function saveCategoryHealthConcern(categoryId: string, healthConcern: string[]) {
  await prisma.$runCommandRaw({
    update: "Category",
    updates: [
      {
        q: { _id: { $oid: categoryId } },
        u: { $set: { healthConcern } },
      },
    ],
  });
}

async function findCategoryIdsByHealthConcern(term: string): Promise<string[]> {
  try {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const catMatchRes: any = await prisma.$runCommandRaw({
      find: "Category",
      filter: { healthConcern: { $regex: escaped, $options: "i" } },
      projection: { _id: 1 },
    });
    return (catMatchRes?.cursor?.firstBatch || [])
      .map((doc: any) => doc?._id?.$oid || (typeof doc?._id === "string" ? doc._id : ""))
      .filter(Boolean);
  } catch {
    return [];
  }
}

function formatConcernLabel(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

// ==================== GET ====================
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const model = searchParams.get("model");
  const id = parseId(searchParams.get("id"), model || "");
  const limit = parseInt(searchParams.get("limit") || "50");
  const offset = parseInt(searchParams.get("offset") || "0");
  const minimal = searchParams.get("minimal") === "true";
  const card = searchParams.get("card") === "true";
  const picker = searchParams.get("picker") === "true";

  if (model === "doYouKnow") {
    try {
      const dykRes: any = await prisma.$runCommandRaw({
        find: "DoYouKnow",
        filter: { active: { $ne: false } },
        sort: { order: 1, createdAt: 1 },
        limit: Math.min(limit, 50),
      });
      const docs: any[] = dykRes?.cursor?.firstBatch || [];
      return NextResponse.json(
        docs.map((doc) => ({
          id: doc?._id?.$oid || (typeof doc?._id === "string" ? doc._id : ""),
          title: doc.title,
          fact: doc.fact,
          advice: doc.advice || "",
          categoryTag: doc.categoryTag || "Pharmacy Tip",
          order: typeof doc.order === "number" ? doc.order : 0,
        }))
      );
    } catch (error) {
      console.error("Failed to fetch DoYouKnow items:", error);
      return NextResponse.json({ error: "Failed to load Do You Know items" }, { status: 500 });
    }
  }

  if (model === "healthPack") {
    try {
      const packRes: any = await prisma.$runCommandRaw({
        find: "HealthPack",
        filter: { active: { $ne: false } },
        sort: { createdAt: 1 },
        limit: Math.min(limit, 50),
      });
      const packDocs: any[] = packRes?.cursor?.firstBatch || [];
      const allProductIds = Array.from(
        new Set(
          packDocs.flatMap((doc) =>
            Array.isArray(doc.productIds)
              ? doc.productIds.map((pid: any) => pid?.$oid || (typeof pid === "string" ? pid : "")).filter(Boolean)
              : []
          )
        )
      );

      const products =
        allProductIds.length > 0
          ? await prisma.product.findMany({
              where: { id: { in: allProductIds } },
              select: getProductCardSelect(["category", "brand", "stock"]),
            })
          : [];
      const productMap = new Map(products.map((p) => [p.id, p]));

      const hydrated = packDocs.map((doc) => {
        const packId = doc?._id?.$oid || (typeof doc?._id === "string" ? doc._id : "");
        const orderedIds: string[] = Array.isArray(doc.productIds)
          ? doc.productIds.map((pid: any) => pid?.$oid || (typeof pid === "string" ? pid : "")).filter(Boolean)
          : [];
        const packProducts = orderedIds.map((pid) => productMap.get(pid)).filter(Boolean) as any[];
        const fallbackImage = packProducts.find((p) => Array.isArray(p.images) && p.images[0])?.images?.[0] || appLogoUrl;

        return {
          id: packId,
          name: doc.name,
          description: doc.description || "",
          image: doc.image || fallbackImage,
          customImage: doc.image || null,
          discount: typeof doc.discount === "number" ? doc.discount : 10,
          categoryTag: doc.categoryTag || "Health Pack",
          products: packProducts,
        };
      }).filter((pack) => !pack.products.some((product: any) =>
        product.requiresPrescription ||
        product.regulatoryClassification === "Prescription Medicine" ||
        product.regulatoryClassification === "Controlled Medicine"
      ));

      return NextResponse.json(hydrated);
    } catch (error) {
      console.error("Failed to fetch health packs:", error);
      return NextResponse.json({ error: "Failed to load health packs" }, { status: 500 });
    }
  }

  if (model === "healthConcern" && searchParams.get("summary") === "true") {
    try {
      const [concernMap, productDocs] = await Promise.all([
        getCategoryHealthConcernMap(),
        prisma.product.findMany({
          where: {
            images: { isEmpty: false },
            price: { gt: 0 },
            requiresPrescription: false,
            regulatoryClassification: { notIn: ["Prescription Medicine", "Controlled Medicine"] },
          },
          select: { id: true, categoryId: true, images: true },
          orderBy: { createdAt: "desc" },
          take: 1500,
        }),
      ]);

      const productsByCategory = new Map<string, string[]>();
      const productCountByCategory = new Map<string, number>();

      for (const prod of productDocs) {
        const cid = prod.categoryId;
        const firstImg = Array.isArray(prod.images) ? prod.images[0] : "";
        productCountByCategory.set(cid, (productCountByCategory.get(cid) || 0) + 1);
        if (firstImg) {
          if (!productsByCategory.has(cid)) productsByCategory.set(cid, []);
          const existing = productsByCategory.get(cid)!;
          if (existing.length < 12 && !existing.includes(firstImg)) {
            existing.push(firstImg);
          }
        }
      }

      const concernBuckets = new Map<string, { name: string; images: string[]; productCount: number }>();

      for (const [categoryId, concerns] of concernMap.entries()) {
        const catImgs = productsByCategory.get(categoryId) || [];
        const catProdCount = productCountByCategory.get(categoryId) || 0;
        if (catImgs.length === 0) continue;

        for (const rawConcern of concerns) {
          const key = rawConcern.trim().toLowerCase();
          if (!key) continue;
          if (!concernBuckets.has(key)) {
            concernBuckets.set(key, {
              name: formatConcernLabel(key),
              images: [],
              productCount: 0,
            });
          }
          const bucket = concernBuckets.get(key)!;
          bucket.productCount += catProdCount;
          for (const img of catImgs) {
            if (bucket.images.length < 3 && !bucket.images.includes(img)) {
              bucket.images.push(img);
            }
          }
        }
      }

      const summaries = Array.from(concernBuckets.values())
        .filter((item) => item.images.length > 0)
        .sort((a, b) => {
          if (b.images.length !== a.images.length) return b.images.length - a.images.length;
          return b.productCount - a.productCount;
        })
        .slice(0, Math.min(limit, 30));

      return NextResponse.json(summaries);
    } catch (error) {
      console.error("Failed to fetch health concern summary:", error);
      return NextResponse.json({ error: "Failed to load health concerns" }, { status: 500 });
    }
  }

  if (!model || !modelMap[model]) return NextResponse.json({ error: "Invalid model" }, { status: 400 });

  const session = await auth();
  const sessionUser = session?.user as { id?: string; role?: string } | undefined;
  const isStaff = sessionUser?.role === "admin" || sessionUser?.role === "staff";
  const prismaModel = modelMap[model];

  try {
    if (["comment", "comments", "like", "likes"].includes(model) && id) {
      return NextResponse.json(await prismaModel.findMany({
        where: { contentId: id },
        take: limit,
        skip: offset,
        orderBy: { createdAt: "desc" },
      }));
    }
    if (["comment", "comments", "like", "likes"].includes(model)) {
      return NextResponse.json({ error: "A post ID is required." }, { status: 400 });
    }

    if (model === "user") {
      const select = {
        id: true,
        name: true,
        email: true,
        phone: true,
        contact: true,
        role: true,
        verificationStatus: true,
        avatarUrl: true,
        licenseImage: true,
        professionalType: true,
        regNumber: true,
        facilityName: true,
        facilityAddress: true,
        facilityRegNumber: true,
        acceptedTerms: true,
        acceptedPrivacy: true,
        acceptedReturns: true,
      };
      if (id) {
        if (!sessionUser?.id || (!isStaff && sessionUser.id !== id)) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
        }
        const user = await prisma.user.findUnique({ where: { id }, select });
        if (!user) return NextResponse.json({ error: "Document not found" }, { status: 404 });
        return NextResponse.json({ ...user, email: user.email ?? "", phone: user.phone ?? "" });
      }
      if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const users = await prisma.user.findMany({
        where: isStaff ? {} : { id: sessionUser.id },
        select,
        take: limit,
        skip: offset,
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json(users.map((user) => ({
        ...user,
        email: user.email ?? "",
        phone: user.phone ?? "",
      })));
    }

    if (model === "message" && !id) {
      if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const messages = await prisma.message.findMany({
        where: isStaff
          ? {}
          : {
              OR: [
                {
                  senderId: sessionUser.id,
                  receiver: { is: { role: { in: ["admin", "staff"] } } },
                },
                {
                  receiverId: sessionUser.id,
                  sender: { is: { role: { in: ["admin", "staff"] } } },
                },
              ],
            },
        include: { sender: { select: { id: true, name: true, email: true, role: true, avatarUrl: true } } },
        take: limit,
        skip: offset,
        orderBy: { createdAt: "desc" },
      });
      return NextResponse.json(messages);
    }

    if (!id) {
      if (model === "featuredProduct") {
        return NextResponse.json(await prisma.featuredProduct.findMany({
          where: {
            product: {
              is: {
                requiresPrescription: false,
                regulatoryClassification: { notIn: ["Controlled Medicine", "Prescription Medicine"] },
              },
            },
          },
          take: limit,
          skip: offset,
          include: card
            ? { product: { select: getProductCardSelect() } }
            : {
                product: {
                  include: {
                    category: true,
                    stock: minimal ? false : { where: APPROVED_STOCK_WHERE },
                    reviews: false // Never load reviews for lists
                  }
                }
              },
        }));
      }

      if (model === "review") {
        return NextResponse.json(await prismaModel.findMany({
          take: limit,
          skip: offset,
          include: { user: { select: { id: true, email: true, name: true, avatarUrl: true } } },
          orderBy: { createdAt: 'desc' }
        }));
      }

      if (model === "post") {
        const posts = await prisma.post.findMany({
          take: limit,
          skip: offset,
          include: { author: { select: { id: true, email: true, name: true, avatarUrl: true } } },
          orderBy: { createdAt: "desc" },
        });
        return NextResponse.json(posts.map(({ author, ...post }) => ({ ...post, user: author })));
      }

      if (model === "category") {
        const [cats, concernMap] = await Promise.all([
          prisma.category.findMany({
            take: limit,
            skip: offset,
            include: { 
              products: {
                where: {
                  requiresPrescription: false,
                  regulatoryClassification: { notIn: ["Prescription Medicine", "Controlled Medicine"] },
                },
                take: 3,
                select: { images: true },
              },
              _count: { select: { products: true } }
            }
          }),
          getCategoryHealthConcernMap(),
        ]);
        return NextResponse.json(
          cats.map((cat) => ({
            ...cat,
            healthConcern: concernMap.get(cat.id) ?? [],
          }))
        );
      }

      if (model === "product") {
        const brand = searchParams.get("brand");
        const categoryId = searchParams.get("categoryId");
        const categoryName = searchParams.get("categoryName");
        const concern = searchParams.get("concern");
        const includeParams = searchParams.get("include")?.split(",");
        const featuredOnly = searchParams.get("featured") === "true";
        const discountedOnly = searchParams.get("discounted") === "true";
        const idsParam = searchParams.get("ids");
        
        const where: any = {};
        if (!isStaff || picker) where.regulatoryClassification = { not: "Controlled Medicine" };
        if (idsParam) {
          const ids = idsParam.split(",").map((s) => s.trim()).filter(Boolean);
          if (ids.length > 0) where.id = { in: ids };
        }
        if (brand) where.brand = { name: { equals: brand.trim(), mode: 'insensitive' } };
        if (categoryId) where.categoryId = categoryId;
        if (categoryName) where.category = { name: { equals: categoryName.trim(), mode: 'insensitive' } };
        const andClauses: any[] = [];
        if (concern) {
          const concernCatIds = await findCategoryIdsByHealthConcern(concern.trim());
          andClauses.push({
            OR: [
              { category: { name: { equals: concern.trim(), mode: 'insensitive' } } },
              ...(concernCatIds.length > 0 ? [{ categoryId: { in: concernCatIds } }] : []),
            ],
          });
        }
        if (featuredOnly) {
          where.Featured = { isNot: null };
          andClauses.push({
            requiresPrescription: false,
            regulatoryClassification: { not: "Prescription Medicine" },
          });
        }
        if (discountedOnly) {
          const visibilityFilter = isStaff
            ? {}
            : sessionUser?.id
              ? { OR: [{ approved: true }, { creatorId: sessionUser.id }] }
              : { approved: true };
          where.heavilyDiscountedProducts = { some: visibilityFilter };
              andClauses.push({
                requiresPrescription: false,
                regulatoryClassification: { not: "Prescription Medicine" },
              });
        }

        const searchQuery = searchParams.get("query")?.trim();
        if (searchQuery) {
          const matchedHealthConcernCatIds = await findCategoryIdsByHealthConcern(searchQuery);

          andClauses.push({
            OR: [
              { name: { contains: searchQuery, mode: 'insensitive' } },
              { description: { contains: searchQuery, mode: 'insensitive' } },
              { brand: { name: { contains: searchQuery, mode: 'insensitive' } } },
              { category: { name: { contains: searchQuery, mode: 'insensitive' } } },
              { activeIngredients: { some: { name: { contains: searchQuery, mode: 'insensitive' } } } },
              ...(matchedHealthConcernCatIds.length > 0
                ? [{ categoryId: { in: matchedHealthConcernCatIds } }]
                : []),
            ],
          });
        }

        if (andClauses.length === 1) {
          Object.assign(where, andClauses[0]);
        } else if (andClauses.length > 1) {
          where.AND = andClauses;
        }

        if (searchParams.get("requireImages") === "true") {
          where.images = { isEmpty: false };
        }
        if (searchParams.get("requirePrice") === "true") {
          where.price = { gt: 0 };
        }

        const include: any = {};
        if (includeParams) {
          includeParams.forEach(inc => { if (inc !== 'reviews') include[inc] = inc === "stock" ? { where: APPROVED_STOCK_WHERE } : true; });
        } else if (!minimal) {
          include.category = true;
          include.stock = { where: APPROVED_STOCK_WHERE };
          include.brand = true;
          include.activeIngredients = true;
          include.healthConcerns = true;
          include.bulkPrices = true;
        } else {
          include.category = true;
        }

        const query = {
          where,
          ...(picker
            ? { select: { id: true, name: true } }
            : card
              ? { select: getProductCardSelect(includeParams ?? ["category", "brand", "stock"]) }
              : { include: Object.keys(include).length > 0 ? include : undefined }),
          take: Math.min(limit, 5000), // Cap product fetch to 5000
          skip: offset,
          orderBy: { createdAt: 'desc' as const }
        };

        if (searchParams.get("pagination") === "true") {
          const [data, total] = await Promise.all([
            prisma.product.findMany(query),
            prisma.product.count({ where })
          ]);
          return NextResponse.json({ data, total });
        }

        return NextResponse.json(await prisma.product.findMany(query));
      }

      if (model === "category") {
        const [cats, concernMap] = await Promise.all([
          prisma.category.findMany({
            take: limit,
            include: { _count: { select: { products: true } } },
            orderBy: { name: 'asc' }
          }),
          getCategoryHealthConcernMap(),
        ]);
        return NextResponse.json(
          cats.map((cat) => ({
            ...cat,
            healthConcern: concernMap.get(cat.id) ?? [],
          }))
        );
      }

      if (model === "brand") {
        return NextResponse.json(await prisma.brand.findMany({
          take: limit,
          include: { _count: { select: { products: true } } },
          orderBy: { order: 'asc' }
        }));
      }

      if (model === "activeIngredient") {
        return NextResponse.json(await prisma.activeIngredient.findMany({
          take: limit,
          include: { _count: { select: { products: true } } },
          orderBy: { name: 'asc' }
        }));
      }

      if (model === "healthConcern") {
        return NextResponse.json(await prisma.healthConcern.findMany({
          take: limit,
          include: { _count: { select: { products: true } } },
          orderBy: { name: 'asc' }
        }));
      }

      if (model === "bulkPrice") {
        return NextResponse.json(await prisma.bulkPrice.findMany({
          take: limit,
          include: { product: { select: { name: true } } },
          orderBy: { createdAt: 'desc' }
        }));
      }

      const userId = searchParams.get("userId");
      const code = searchParams.get("code");
      const state = searchParams.get("state");
      const status = searchParams.get("status"); // CSV support
      const where: any = {};

      if (userId) where.userId = userId;
      if (model === "shippingAddress") {
        if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        if (userId && !isStaff && userId !== sessionUser.id) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
        }
        if (!isStaff) where.userId = sessionUser.id;
      }
      if (model === "coupon" && code) where.code = code;
      if (model === "deliveryFee" && state) where.state = state;
      
      if (model === "cart" && status) {
          where.status = { in: status.split(",").map(s => s.trim()) };
      }

      if (model === "cart") {
          if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
          if (!isStaff) where.userId = sessionUser.id;
          return NextResponse.json(await prisma.cart.findMany({
              where,
              include: {
                  user: { select: { id: true, email: true, name: true, contact: true } },
                  products: { include: { product: { include: { stock: { where: APPROVED_STOCK_WHERE } } } } },
                  payment: true
              },
              take: limit,
              skip: offset,
              orderBy: { createdAt: 'desc' }
          }));
      }

      return NextResponse.json(await prismaModel.findMany({ 
        where: model === "stock" ? { ...where, ...APPROVED_STOCK_WHERE } : where,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' }
      }));
    } else {
      // Single item fetch
      const include: any = {};
      if (model === "product") {
        include.category = true;
        include.stock = { where: APPROVED_STOCK_WHERE };
        include.brand = true;
        include.activeIngredients = true;
        include.healthConcerns = true;
        include.bulkPrices = true;
        include.reviews = { include: { user: { select: { name: true, avatarUrl: true } } } };
      }

      if (model === "cart") {
          include.user = { select: { id: true, email: true, name: true, contact: true, addresses: true } };
          include.products = { include: { product: { include: { stock: { where: APPROVED_STOCK_WHERE } } } } };
          include.payment = true;
      }
      if (model === "message") {
        include.sender = { select: { role: true } };
        include.receiver = { select: { role: true } };
      }
      
      const item = await prismaModel.findUnique({ 
        where: { id },
        include: Object.keys(include).length > 0 ? include : undefined
      });
      if (!item) return NextResponse.json({ error: "Document not found" }, { status: 404 });
      if (
        model === "product" &&
        !isStaff &&
        (item as { regulatoryClassification?: string }).regulatoryClassification === "Controlled Medicine"
      ) {
        return NextResponse.json({ error: "This product is not available online." }, { status: 404 });
      }
      if (model === "post") {
        const post = await prisma.post.findUnique({
          where: { id },
          include: { author: { select: { id: true, email: true, name: true, avatarUrl: true } } },
        });
        if (!post) return NextResponse.json({ error: "Document not found" }, { status: 404 });
        const { author, ...postData } = post;
        return NextResponse.json({ ...postData, user: author });
      }
      if (model === "cart" && !isStaff && item.userId !== sessionUser?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      if (model === "shippingAddress" && !isStaff && item.userId !== sessionUser?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      if (model === "message" && !isStaff) {
        const senderIsCurrentUser = item.senderId === sessionUser?.id;
        const receiverIsCurrentUser = item.receiverId === sessionUser?.id;
        const otherParticipantRole = senderIsCurrentUser
          ? item.receiver?.role
          : receiverIsCurrentUser
            ? item.sender?.role
            : null;
        if (!otherParticipantRole || !["admin", "staff"].includes(otherParticipantRole)) {
          return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
        }
      }
      return NextResponse.json(item);
    }
  } catch (error) {
    console.error("Database GET error:", error);
    return NextResponse.json({ error: "Failed to fetch items" }, { status: 500 });
  }
}

// ==================== POST ====================
export async function POST(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const model = searchParams.get("model");
  const session = await auth();
  const role = (session?.user as any)?.role || "visitor";

  const protectedModels = ["product", "category", "featuredProduct", "stock", "coupon", "brand", "post", "user"];
  if (protectedModels.includes(model || "") && role !== "admin" && role !== "staff") {
    return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
  }

  if (model === "healthPack") {
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    try {
      const body = await req.json();
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ error: "Invalid health pack data." }, { status: 400 });
      }
      const pack = parseHealthPackInput(body as Record<string, unknown>);
      if (!pack) {
        return NextResponse.json(
          { error: "Provide a name, valid discount, and at least one valid product." },
          { status: 400 }
        );
      }
      const products = await prisma.product.findMany({
        where: { id: { in: pack.productIds } },
        select: { id: true, requiresPrescription: true, regulatoryClassification: true },
      });
      if (products.length !== pack.productIds.length) {
        return NextResponse.json({ error: "One or more selected products could not be found." }, { status: 400 });
      }
      if (products.some((product) =>
        product.requiresPrescription ||
        product.regulatoryClassification === "Prescription Medicine" ||
        product.regulatoryClassification === "Controlled Medicine"
      )) {
        return NextResponse.json({ error: "Prescription-only and controlled medicines cannot be included in promotional health packs." }, { status: 400 });
      }
      const nowIso = { $date: new Date().toISOString() };
      await prisma.$runCommandRaw({
        insert: "HealthPack",
        documents: [{
          ...pack,
          productIds: pack.productIds.map((id) => ({ $oid: id })),
          active: true,
          createdAt: nowIso,
          updatedAt: nowIso,
        }],
      });
      return NextResponse.json({ success: true }, { status: 201 });
    } catch (error) {
      console.error("Failed to create health pack:", error);
      return NextResponse.json({ error: "Failed to create health pack." }, { status: 500 });
    }
  }

  if (model === "doYouKnow") {
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    try {
      const payload = await req.json();
      const nowIso = { $date: new Date().toISOString() };
      const title = String(payload?.title || "").trim();
      const fact = String(payload?.fact || "").trim();
      if (!title || !fact) {
        return NextResponse.json({ error: "Title and fact are required" }, { status: 400 });
      }
      await prisma.$runCommandRaw({
        insert: "DoYouKnow",
        documents: [
          {
            title,
            fact,
            advice: payload?.advice ? String(payload.advice).trim() : "",
            categoryTag: payload?.categoryTag ? String(payload.categoryTag).trim() : "Pharmacy Tip",
            order: Number(payload?.order || 0),
            active: payload?.active !== false,
            createdAt: nowIso,
            updatedAt: nowIso,
          },
        ],
      });
      return NextResponse.json({ success: true, title, fact });
    } catch (err) {
      console.error("Failed to create DoYouKnow:", err);
      return NextResponse.json({ error: "Creation failed" }, { status: 500 });
    }
  }

  if (!model || !modelMap[model]) return NextResponse.json({ error: "Invalid model" }, { status: 400 });

  const prismaModel = modelMap[model];
  const contentType = req.headers.get("content-type") || "";
  let body: any = {};

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const files = formData.getAll("file") as File[];
    if (files.length > 0) {
      const urls: string[] = [];
      for (const file of files) {
        const uploadRes = await handleUpload(file);
        urls.push(uploadRes.url);
      }
      if (model === "product") body.images = urls;
      if (model === "user") body.avatarUrl = urls[0];
      if (model === "category") body.image = urls[0];
      if (model === "post") body.contentUrl = urls[0];
    }
    formData.forEach((value, key) => { if (key !== "file") body[key] = value; });
  } else {
    body = await req.json();
  }

  if (model === "user") {
    const identityError = normalizeUserIdentity(body);
    if (identityError) return NextResponse.json({ error: identityError }, { status: 400 });
    if (body.role === "professional") {
      return NextResponse.json({ error: "The professional account role is no longer supported." }, { status: 400 });
    }
    if (role !== "admin" && ["admin", "staff"].includes(body.role)) {
      return NextResponse.json({ error: "Only administrators can assign admin or staff roles." }, { status: 403 });
    }
    if (body.walletBalance !== undefined && !["admin", "staff"].includes(role || "")) {
      return NextResponse.json({ error: "Wallet balances can only be updated by verified payment workflows or pharmacy staff." }, { status: 403 });
    }
  }

  const sessionUser = session?.user as { id?: string } | undefined;
  if (model === "review" || model === "priceFeedback") {
    if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (body.userId && body.userId !== sessionUser.id) {
      return NextResponse.json({ error: "The submitted user does not match the signed-in account." }, { status: 403 });
    }
    if (typeof body.productId !== "string" || !body.productId) {
      return NextResponse.json({ error: "A product ID is required." }, { status: 400 });
    }
    const product = await prisma.product.findUnique({ where: { id: body.productId }, select: { id: true } });
    if (!product) return NextResponse.json({ error: "Product not found." }, { status: 404 });
    body.userId = sessionUser.id;
    if (model === "review" && (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5)) {
      return NextResponse.json({ error: "Rating must be a whole number from 1 to 5." }, { status: 400 });
    }
    if (model === "priceFeedback" && (typeof body.feedback !== "string" || !body.feedback.trim())) {
      return NextResponse.json({ error: "Price feedback is required." }, { status: 400 });
    }
  }

  if (["comment", "comments", "like", "likes"].includes(model)) {
    if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const contentId = typeof body.contentId === "string" ? body.contentId : "";
    if (!contentId || (body.userId && body.userId !== sessionUser.id)) {
      return NextResponse.json({ error: "Invalid content or user." }, { status: 400 });
    }
    const content = await prisma.post.findUnique({ where: { id: contentId }, select: { id: true } });
    if (!content) return NextResponse.json({ error: "Post not found." }, { status: 404 });

    if (model === "like" || model === "likes") {
      const like = await prisma.like.upsert({
        where: { userId_contentId: { userId: sessionUser.id, contentId } },
        update: {},
        create: { userId: sessionUser.id, contentId },
      });
      return NextResponse.json(like, { status: 201 });
    }

    const username = typeof session?.user?.name === "string" ? session.user.name : "User";
    const comment = typeof body.comment === "string" ? body.comment.trim() : "";
    if (!comment) return NextResponse.json({ error: "Comment cannot be empty." }, { status: 400 });
    return NextResponse.json(await prisma.comment.create({
      data: { userId: sessionUser.id, username, contentId, comment },
    }), { status: 201 });
  }

  if (model === "shippingAddress" && (!sessionUser?.id || body.userId !== sessionUser.id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  if (
    model === "shippingAddress" &&
    !["admin", "staff"].includes(role || "") &&
    ["formattedAddress", "placeId", "latitude", "longitude"].some((key) => body[key] !== undefined)
  ) {
    return NextResponse.json({ error: "Map location data must be saved through address verification." }, { status: 403 });
  }
  if (model === "cart" && (!sessionUser?.id || body.userId !== sessionUser.id)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  if (model === "message") {
    if (!sessionUser?.id || body.senderId !== sessionUser.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const [sender, recipient] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: { role: true, professionalType: true, verificationStatus: true },
      }),
      typeof body.receiverId === "string"
        ? prisma.user.findUnique({
            where: { id: body.receiverId },
            select: { role: true, professionalType: true, verificationStatus: true },
          })
        : null,
    ]);
    if (!sender || !recipient) {
      return NextResponse.json({ error: "A valid message recipient is required." }, { status: 400 });
    }
    const senderIsStaff = sender.role === "admin" || sender.role === "staff";
    const recipientIsPharmacySupport =
      recipient.role === "admin" ||
      recipient.role === "staff";
    if (!senderIsStaff && !recipientIsPharmacySupport) {
      return NextResponse.json({ error: "Messages must be sent to pharmacy support." }, { status: 403 });
    }
  }

  try {
    if (model === "cart") {
      const { userId, products, status } = body;
      type CartProduct = Prisma.ProductGetPayload<{
        select: {
          id: true;
          name: true;
          price: true;
          requiresPrescription: true;
          regulatoryClassification: true;
        };
      }>;
      const dbProducts = await prisma.product.findMany({
        where: { id: { in: products.map((p: any) => p.productId).filter(Boolean) } },
        select: {
          id: true,
          name: true,
          price: true,
          requiresPrescription: true,
          regulatoryClassification: true,
        },
      }) as CartProduct[];
      if (dbProducts.some((product) => product.regulatoryClassification === "Controlled Medicine")) {
        return NextResponse.json({ error: "Controlled medicines are not available for online sale." }, { status: 400 });
      }
      const productById = new Map(dbProducts.map((product) => [product.id, product] as const));
      let total = 0;
      for (const item of products as any[]) {
        const found = productById.get(item.productId);
        const unitPrice = item.isSpecial ? Number(item.customPrice || 0) : Number(found?.price || 0);
        if (!item.isSpecial && !found) {
          return NextResponse.json({ error: "A product in this cart is no longer available." }, { status: 400 });
        }
        total += unitPrice * Number(item.quantity);
      }

      return NextResponse.json(await prisma.cart.create({
        data: {
          userId,
          total,
          status: status || "pending",
          products: { 
            create: products.map((p: any) => ({ 
              productId: p.productId && !p.productId.startsWith('special-') ? p.productId : null, 
              quantity: p.quantity,
              customName: p.customName || (p.productId?.startsWith('special-') ? p.name : null),
              customPrice: p.customPrice,
              bulkPriceId: null,
              isSpecial: !!p.isSpecial || p.productId?.startsWith('special-'),
              unitPrice: p.isSpecial
                ? Number(p.customPrice || 0)
                : productById.get(p.productId)?.price || 0,
              total: (p.isSpecial
                ? Number(p.customPrice || 0)
                : productById.get(p.productId)?.price || 0) * Number(p.quantity),
              pharmacyApprovalStatus: p.isSpecial ||
                productById.get(p.productId)?.requiresPrescription ||
                productById.get(p.productId)?.regulatoryClassification === "Prescription Medicine"
                  ? "pending"
                  : "not_required",
            })) 
          },
        },
        include: { products: true },
      }));
    }

    if (model === "user" && body.password) {
      body.password = await bcrypt.hash(body.password, await bcrypt.genSalt());
    }

    // Parsing
    if (body.price) body.price = parseFloat(body.price);
    ['requiresPrescription', 'scarce', 'isRead'].forEach(field => {
       if (body[field] === "true") body[field] = true;
       if (body[field] === "false") body[field] = false;
    });

    if (model === "product") {
      if (body.brand) {
        body.brand = { connectOrCreate: { where: { name: body.brand }, create: { name: body.brand } } };
      } else {
        delete body.brand;
      }
      if (Array.isArray(body.activeIngredients)) {
        body.activeIngredients = { connectOrCreate: body.activeIngredients.map((name: string) => ({ where: { name }, create: { name } })) };
      }
      if (Array.isArray(body.healthConcerns)) {
        body.healthConcerns = { connectOrCreate: body.healthConcerns.map((name: string) => ({ where: { name }, create: { name } })) };
      }
      if (Array.isArray(body.bulkPrices)) {
        body.bulkPrices = {
          create: body.bulkPrices.map((bp: any) => ({
            name: bp.name,
            quantity: parseInt(bp.quantity),
            price: parseFloat(bp.price)
          }))
        };
      }
    }

    if (model === "featuredProduct") {
      const productId = typeof body.productId === "string" ? body.productId : "";
      if (!productId) {
        return NextResponse.json({ error: "A product ID is required." }, { status: 400 });
      }
      const product = await prisma.product.findUnique({
        where: { id: productId },
        select: { requiresPrescription: true, regulatoryClassification: true },
      });
      if (!product) {
        return NextResponse.json({ error: "Product not found." }, { status: 404 });
      }
      if (
        product.requiresPrescription ||
        product.regulatoryClassification === "Prescription Medicine" ||
        product.regulatoryClassification === "Controlled Medicine"
      ) {
        return NextResponse.json({ error: "Prescription-only and controlled medicines cannot be featured." }, { status: 400 });
      }
    }

    let pendingCategoryHealthConcern: string[] | null = null;
    if (model === "category" && body.healthConcern !== undefined) {
      pendingCategoryHealthConcern = parseHealthConcernList(body.healthConcern);
      delete body.healthConcern;
    }

    const created = await prismaModel.create({ data: body });
    if (model === "category" && created?.id) {
      const concernsToSave = pendingCategoryHealthConcern ?? [];
      await saveCategoryHealthConcern(created.id, concernsToSave);
      return NextResponse.json({ ...created, healthConcern: concernsToSave });
    }

    return NextResponse.json(created);
  } catch (error) {
    console.error("Database POST error:", error);
    return NextResponse.json({ error: "Creation failed" }, { status: 500 });
  }
}

// ==================== PUT ====================
export async function PUT(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const model = searchParams.get("model");
  const session = await auth();
  const role = (session?.user as any)?.role || "visitor";

  if (model === "healthPack") {
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    const id = searchParams.get("id");
    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json({ error: "A valid health pack ID is required." }, { status: 400 });
    }
    try {
      const body = await req.json();
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ error: "Invalid health pack data." }, { status: 400 });
      }
      const pack = parseHealthPackInput(body as Record<string, unknown>);
      if (!pack) {
        return NextResponse.json(
          { error: "Provide a name, valid discount, and at least one valid product." },
          { status: 400 }
        );
      }
      const products = await prisma.product.findMany({
        where: { id: { in: pack.productIds } },
        select: { id: true, requiresPrescription: true, regulatoryClassification: true },
      });
      if (products.length !== pack.productIds.length) {
        return NextResponse.json({ error: "One or more selected products could not be found." }, { status: 400 });
      }
      if (products.some((product) =>
        product.requiresPrescription ||
        product.regulatoryClassification === "Prescription Medicine" ||
        product.regulatoryClassification === "Controlled Medicine"
      )) {
        return NextResponse.json({ error: "Prescription-only and controlled medicines cannot be included in promotional health packs." }, { status: 400 });
      }
      const result: any = await prisma.$runCommandRaw({
        update: "HealthPack",
        updates: [{
          q: { _id: { $oid: id } },
          u: {
            $set: {
              ...pack,
              productIds: pack.productIds.map((productId) => ({ $oid: productId })),
              updatedAt: { $date: new Date().toISOString() },
            },
          },
          upsert: false,
          multi: false,
        }],
      });
      if (!result?.n) {
        return NextResponse.json({ error: "Health pack not found." }, { status: 404 });
      }
      return NextResponse.json({ success: true, id });
    } catch (error) {
      console.error("Failed to update health pack:", error);
      return NextResponse.json({ error: "Failed to update health pack." }, { status: 500 });
    }
  }

  if (model === "doYouKnow") {
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    try {
      const payload = await req.json();
      const nowIso = { $date: new Date().toISOString() };
      const title = String(payload?.title || "").trim();
      const fact = String(payload?.fact || "").trim();
      if (!title || !fact) {
        return NextResponse.json({ error: "Title and fact are required" }, { status: 400 });
      }
      const itemId = String(payload?.id || "").trim();
      if (!itemId) {
        return NextResponse.json({ error: "Do You Know item ID is required" }, { status: 400 });
      }
      const result: any = await prisma.$runCommandRaw({
        update: "DoYouKnow",
        updates: [
          {
            q: { _id: { $oid: itemId } },
            u: {
              $set: {
                title,
                fact,
                advice: payload?.advice ? String(payload.advice).trim() : "",
                categoryTag: payload?.categoryTag ? String(payload.categoryTag).trim() : "Pharmacy Tip",
                order: Number(payload?.order || 0),
                active: payload?.active !== false,
                updatedAt: nowIso,
              },
            },
            upsert: false,
            multi: false,
          },
        ],
      });
      if (!result?.n) {
        return NextResponse.json({ error: "Do You Know item not found" }, { status: 404 });
      }
      return NextResponse.json({ success: true, id: itemId, title, fact });
    } catch (err) {
      console.error("Failed to update DoYouKnow:", err);
      return NextResponse.json({ error: "Update failed" }, { status: 500 });
    }
  }

  if (!model || !modelMap[model]) return NextResponse.json({ error: "Invalid model" }, { status: 400 });

  const prismaModel = modelMap[model];
  const contentType = req.headers.get("content-type") || "";
  let body: any = {};

  if (contentType.includes("multipart/form-data")) {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (file) {
      const uploadRes = await handleUpload(file);
      if (model === "category") body.image = uploadRes.url;
      if (model === "user") body.avatarUrl = uploadRes.url;
      if (model === "product") body.images = [uploadRes.url];
    }
    formData.forEach((value, key) => { if (key !== "file") body[key] = value; });
  } else {
    body = await req.json();
  }

  // Support for bulk brand reordering
  if (model === "brand" && Array.isArray(body)) {
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    try {
      const updates = body.map((item: any) => 
        prisma.brand.update({
          where: { id: item.id },
          data: { order: parseInt(item.order) || 0 }
        })
      );
      await prisma.$transaction(updates);
      return NextResponse.json({ success: true, count: updates.length });
    } catch (error) {
      console.error("Bulk update error:", error);
      return NextResponse.json({ error: "Bulk update failed" }, { status: 500 });
    }
  }

  const id = parseId(body.id || searchParams.get("id"), model);
  if (!id) return NextResponse.json({ error: "Missing ID" }, { status: 400 });

  const { id: _, ...updatedData } = body;
  if (model === "user") {
    const identityError = normalizeUserIdentity(updatedData);
    if (identityError) return NextResponse.json({ error: identityError }, { status: 400 });
  }
  const sessionUser = session?.user as { id?: string; role?: string; name?: string | null; email?: string | null } | undefined;
  const isStaff = role === "admin" || role === "staff";
  if (model === "cart" && isStaff && (updatedData.status !== undefined || updatedData.staffName !== undefined)) {
    updatedData.staffName = sessionUser?.name?.trim() || sessionUser?.email || "Staff";
    updatedData.staffId = sessionUser?.id;
    updatedData.staffActionAt = new Date();
  }
  if (model === "user" && updatedData.role === "professional") {
    return NextResponse.json({ error: "The professional account role is no longer supported." }, { status: 400 });
  }
  if (model === "user" && role !== "admin" && ["admin", "staff"].includes(updatedData.role)) {
    return NextResponse.json({ error: "Only administrators can assign admin or staff roles." }, { status: 403 });
  }
  if (model === "featuredProduct" && typeof updatedData.productId === "string") {
    const product = await prisma.product.findUnique({
      where: { id: updatedData.productId },
      select: { requiresPrescription: true, regulatoryClassification: true },
    });
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }
    if (
      product.requiresPrescription ||
      product.regulatoryClassification === "Prescription Medicine" ||
      product.regulatoryClassification === "Controlled Medicine"
    ) {
      return NextResponse.json({ error: "Prescription-only and controlled medicines cannot be featured." }, { status: 400 });
    }
  }
  if (!isStaff) {
    if (model === "user") {
      if (!sessionUser?.id || sessionUser.id !== id) {
        return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
      }
      if (updatedData.role !== undefined) {
        return NextResponse.json({ error: "Account roles can only be changed by an administrator." }, { status: 403 });
      }
      if (updatedData.walletBalance !== undefined) {
        return NextResponse.json({ error: "Wallet balances can only be updated by verified payment workflows or pharmacy staff." }, { status: 403 });
      }
      if (updatedData.verificationStatus !== undefined && !["unverified", "pending"].includes(updatedData.verificationStatus)) {
        return NextResponse.json({ error: "Invalid verification status" }, { status: 403 });
      }
    } else if (model === "cart" && Object.keys(updatedData).every(key => key === "name")) {
      const cart = await prisma.cart.findUnique({ where: { id }, select: { userId: true } });
      if (!sessionUser?.id || cart?.userId !== sessionUser.id) {
        return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
      }
    } else if (model === "shippingAddress") {
      if (
        !isStaff &&
        ["formattedAddress", "placeId", "latitude", "longitude"].some((key) => updatedData[key] !== undefined)
      ) {
        return NextResponse.json({ error: "Map location data must be saved through address verification." }, { status: 403 });
      }
      if (
        !isStaff &&
        ["address", "city", "state", "zip", "country"].some((key) => updatedData[key] !== undefined)
      ) {
        updatedData.formattedAddress = null;
        updatedData.placeId = null;
        updatedData.latitude = null;
        updatedData.longitude = null;
      }
      const address = await prisma.shippingAddress.findUnique({ where: { id }, select: { userId: true } });
      if (!sessionUser?.id || address?.userId !== sessionUser.id || (updatedData.userId !== undefined && updatedData.userId !== sessionUser.id)) {
        return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
      }
    } else if (model === "message" && Object.keys(updatedData).every(key => key === "isRead") && updatedData.isRead === true) {
      const message = await prisma.message.findUnique({
        where: { id },
        select: {
          receiverId: true,
          sender: { select: { role: true } },
        },
      });
      if (
        !sessionUser?.id ||
        message?.receiverId !== sessionUser.id ||
        !message.sender ||
        !["admin", "staff"].includes(message.sender.role)
      ) {
        return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
      }
    } else {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
  }
  
  if (updatedData.isRead === "true") updatedData.isRead = true;
  if (updatedData.isRead === "false") updatedData.isRead = false;

  if (model === "product") {
    if (updatedData.brand !== undefined) {
      if (updatedData.brand) {
        updatedData.brand = { connectOrCreate: { where: { name: updatedData.brand }, create: { name: updatedData.brand } } };
      } else {
        updatedData.brand = { disconnect: true };
      }
    }
    if (updatedData.category !== undefined || updatedData.categoryId !== undefined) {
      const categoryValue = updatedData.category || updatedData.categoryId;
      if (categoryValue) {
        // If it's already an ID (ObjectId), connect directly
        if (typeof categoryValue === 'string' && categoryValue.match(/^[0-9a-fA-F]{24}$/)) {
          updatedData.category = { connect: { id: categoryValue } };
        } else {
          // Otherwise treat as name and connectOrCreate
          updatedData.category = { connectOrCreate: { where: { name: categoryValue }, create: { name: categoryValue } } };
        }
      } else {
        updatedData.category = { disconnect: true };
      }
      // Remove categoryId to avoid conflicts
      delete updatedData.categoryId;
    }
    if (updatedData.images !== undefined) {
      if (Array.isArray(updatedData.images)) {
        updatedData.images = updatedData.images.map((item: any) => String(item).trim()).filter(Boolean);
      } else if (typeof updatedData.images === 'string') {
        updatedData.images = updatedData.images.trim() ? [updatedData.images.trim()] : [];
      } else {
        delete updatedData.images;
      }
    }
    if (Array.isArray(updatedData.activeIngredients)) {
      updatedData.activeIngredients = { set: [], connectOrCreate: updatedData.activeIngredients.map((name: string) => ({ where: { name }, create: { name } })) };
    }
    if (Array.isArray(updatedData.healthConcerns)) {
      updatedData.healthConcerns = { set: [], connectOrCreate: updatedData.healthConcerns.map((name: string) => ({ where: { name }, create: { name } })) };
    }
    if (Array.isArray(updatedData.bulkPrices)) {
      updatedData.bulkPrices = {
        deleteMany: {},
        create: updatedData.bulkPrices.map((bp: any) => ({
          name: bp.name,
          quantity: parseInt(bp.quantity),
          price: parseFloat(bp.price)
        }))
      };
    }
  }
  let pendingCategoryHealthConcern: string[] | null = null;
  if (model === "category" && updatedData.healthConcern !== undefined) {
    pendingCategoryHealthConcern = parseHealthConcernList(updatedData.healthConcern);
    delete updatedData.healthConcern;
  }

  try {
    const updated = await prismaModel.update({
      where: { id: String(id) },
      data: updatedData,
    });
    if (model === "cart" && updatedData.status === "paid") {
      try {
        await notifyPaidPrescriptionOrder(String(id));
      } catch (notificationError) {
        console.error(`Could not notify pharmacy staff about paid order ${id}:`, notificationError);
      }
    }
    if (model === "category" && updated?.id && pendingCategoryHealthConcern !== null) {
      await saveCategoryHealthConcern(updated.id, pendingCategoryHealthConcern);
      return NextResponse.json({ ...updated, healthConcern: pendingCategoryHealthConcern });
    }
    return NextResponse.json(updated);
  } catch (error) {
    console.error("Database PUT error:", error);
    return NextResponse.json({ error: "Update failed" }, { status: 500 });
  }
}

// ==================== DELETE ====================
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const model = searchParams.get("model");
  const id = parseId(searchParams.get("id"), model || "");
  const session = await auth();
  const role = (session?.user as any)?.role || "visitor";

  if (model === "healthPack" || model === "doYouKnow") {
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    if (!id || !/^[a-f\d]{24}$/i.test(id)) {
      return NextResponse.json({ error: "A valid item ID is required." }, { status: 400 });
    }
    try {
      const collection = model === "healthPack" ? "HealthPack" : "DoYouKnow";
      const result: any = await prisma.$runCommandRaw({
        delete: collection,
        deletes: [{ q: { _id: { $oid: id } }, limit: 1 }],
      });
      if (!result?.n) {
        return NextResponse.json({ error: "Item not found." }, { status: 404 });
      }
      return NextResponse.json({ success: true });
    } catch (error) {
      console.error(`Failed to delete ${model}:`, error);
      return NextResponse.json({ error: "Deletion failed." }, { status: 500 });
    }
  }

  if (!model || !modelMap[model] || !id) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  try {
    if (["comment", "comments", "like", "likes"].includes(model)) {
      const session = await auth();
      const sessionUser = session?.user as { id?: string; role?: string } | undefined;
      if (!sessionUser?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      const item = await modelMap[model].findUnique({ where: { id }, select: { userId: true } });
      if (!item) return NextResponse.json({ error: "Document not found" }, { status: 404 });
      if (item.userId !== sessionUser.id && sessionUser.role !== "admin" && sessionUser.role !== "staff") {
        return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
      }
      await modelMap[model].delete({ where: { id } });
      return NextResponse.json({ success: true });
    }
    if (role !== "admin" && role !== "staff") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    await modelMap[model].delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Deletion failed" }, { status: 500 });
  }
}
