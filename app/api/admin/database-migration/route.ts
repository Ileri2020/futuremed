import { createHash } from "node:crypto";
import Papa from "papaparse";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { getLegacyPrisma } from "@/lib/legacy-prisma";
import { getWalkInCustomerId } from "@/lib/store-sales";

export const runtime = "nodejs";

const PAGE_SIZE_MAX = 30;
const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;
const DEFAULT_PRODUCT_LINK_SIMILARITY_THRESHOLD = 40;
const isObjectId = (value: unknown): value is string =>
  typeof value === "string" && OBJECT_ID_PATTERN.test(value);

type ProductTransferOptions = {
  includeImages: boolean;
  includeDescription: boolean;
  includePrice: boolean;
  includeActiveIngredients: boolean;
  includeHealthConcerns: boolean;
  includeUses: boolean;
  includeSpecifications: boolean;
  includeBrand: boolean;
};

function getProductTransferOptions(value: unknown, allowPrice: boolean): ProductTransferOptions {
  const options = value && typeof value === "object" ? value as Record<string, unknown> : {};
  return {
    includeImages: options.includeImages === true,
    includeDescription: options.includeDescription === true,
    includePrice: allowPrice && options.includePrice === true,
    includeActiveIngredients: options.includeActiveIngredients === true,
    includeHealthConcerns: options.includeHealthConcerns === true,
    includeUses: options.includeUses === true,
    includeSpecifications: options.includeSpecifications === true,
    includeBrand: options.includeBrand === true,
  };
}

async function ensureActiveIngredient(name: string) {
  const trimmedName = name.trim();
  if (!trimmedName) return null;
  const existing = await prisma.activeIngredient.findFirst({
    where: { name: { equals: trimmedName, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return existing.id;
  return (await prisma.activeIngredient.create({ data: { name: trimmedName }, select: { id: true } })).id;
}

async function ensureHealthConcern(name: string) {
  const trimmedName = name.trim();
  if (!trimmedName) return null;
  const existing = await prisma.healthConcern.findFirst({
    where: { name: { equals: trimmedName, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return existing.id;
  return (await prisma.healthConcern.create({ data: { name: trimmedName }, select: { id: true } })).id;
}

async function ensureBrand(name: string) {
  const trimmedName = name.trim();
  if (!trimmedName) return null;
  const existing = await prisma.brand.findFirst({
    where: { name: { equals: trimmedName, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return existing.id;
  return (await prisma.brand.create({ data: { name: trimmedName }, select: { id: true } })).id;
}

function getSimilarityThreshold(searchParams: URLSearchParams) {
  const rawThreshold = searchParams.get("threshold");
  if (rawThreshold === null) return DEFAULT_PRODUCT_LINK_SIMILARITY_THRESHOLD / 100;
  const thresholdPercent = Number(rawThreshold);
  if (!Number.isInteger(thresholdPercent) || thresholdPercent < 0 || thresholdPercent > 100) {
    throw new Error("Name similarity threshold must be a whole percentage from 0 to 100.");
  }
  return thresholdPercent / 100;
}

function getPagination(searchParams: URLSearchParams) {
  const requestedPage = Number(searchParams.get("page") || 1);
  const requestedLimit = Number(searchParams.get("limit") || PAGE_SIZE_MAX);
  const page = Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const limit =
    Number.isInteger(requestedLimit) && requestedLimit > 0
      ? Math.min(requestedLimit, PAGE_SIZE_MAX)
      : PAGE_SIZE_MAX;
  return { page, limit, skip: (page - 1) * limit };
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

function nameSimilarity(left: string, right: string) {
  const a = normalizeName(left);
  const b = normalizeName(right);
  if (!a || !b) return 0;
  if (a === b) return 1;

  const previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = previous[0];
    previous[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const above = previous[j];
      previous[j] = Math.min(
        previous[j] + 1,
        previous[j - 1] + 1,
        diagonal + (a[i - 1] === b[j - 1] ? 0 : 1)
      );
      diagonal = above;
    }
  }
  const editSimilarity = 1 - previous[b.length] / Math.max(a.length, b.length);

  const bigrams = (value: string) => {
    const result = new Map<string, number>();
    for (let index = 0; index < value.length - 1; index += 1) {
      const pair = value.slice(index, index + 2);
      result.set(pair, (result.get(pair) || 0) + 1);
    }
    return result;
  };
  const aPairs = bigrams(a);
  const bPairs = bigrams(b);
  let overlap = 0;
  aPairs.forEach((count, pair) => {
    overlap += Math.min(count, bPairs.get(pair) || 0);
  });
  const pairCountA = Array.from(aPairs.values()).reduce((sum, count) => sum + count, 0);
  const pairCountB = Array.from(bPairs.values()).reduce((sum, count) => sum + count, 0);
  const diceSimilarity = pairCountA + pairCountB ? (2 * overlap) / (pairCountA + pairCountB) : 0;

  return Math.max(editSimilarity, diceSimilarity);
}

async function findLegacyProductMatches(
  sourceDb: ReturnType<typeof getLegacyPrisma>,
  target: { name: string; description: string | null; images: string[] },
  linkedSourceIds: string[],
  similarityThreshold: number
) {
  const normalizedTargetName = normalizeName(target.name).replace(/\s/g, "");
  const grams = Array.from(
    new Set(
      Array.from(
        { length: Math.max(normalizedTargetName.length - 2, 0) },
        (_, index) => normalizedTargetName.slice(index, index + 3)
      )
    )
  ).slice(0, 30);
  if (grams.length === 0) return [];

  const needsImages = target.images.length === 0;
  const needsDescription = !target.description?.trim();
  if (!needsImages && !needsDescription) return [];

  const candidates = await sourceDb.product.findMany({
    where: {
      OR: [
        ...(needsImages ? [{ images: { isEmpty: false } }] : []),
        ...(needsDescription ? [{ description: { not: "" } }] : []),
      ],
      ...(linkedSourceIds.length ? { id: { notIn: linkedSourceIds } } : {}),
      AND: [{ OR: grams.map((gram) => ({ name: { contains: gram, mode: "insensitive" as const } })) }],
    },
    take: 1000,
    include: { category: { select: { name: true } } },
  });

  return candidates
    .filter((product) =>
      (needsImages && product.images.length > 0) ||
      (needsDescription && Boolean(product.description?.trim()))
    )
    .map((product) => ({ ...product, similarity: nameSimilarity(target.name, product.name) }))
    .filter((product) => product.similarity >= similarityThreshold)
    .sort((left, right) => right.similarity - left.similarity)
    .slice(0, 3);
}

async function requireAdmin() {
  const session = await auth();
  return (session?.user as { role?: string } | undefined)?.role?.trim().toLowerCase() === "admin";
}

async function requireStaff() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role?.trim().toLowerCase();
  return role === "admin" || role === "staff";
}

async function ensureCategory(name: string, details?: { description?: string | null; image?: string | null }) {
  const trimmedName = name.trim();
  if (!trimmedName) throw new Error("The source product does not have a category.");

  const existing = await prisma.category.findFirst({
    where: { name: { equals: trimmedName, mode: "insensitive" } },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await prisma.category.create({
    data: {
      name: trimmedName,
      description: details?.description || undefined,
      image: details?.image || undefined,
    },
    select: { id: true },
  });
  return created.id;
}

async function migrateLegacyProduct(
  sourceProductId: string,
  allowExistingMatch: boolean,
  options: ProductTransferOptions
) {
  const sourceDb = getLegacyPrisma();
  const existingLink = await prisma.migrationProductLink.findUnique({
    where: { sourceProductId },
    select: { targetProductId: true },
  });
  if (existingLink) return existingLink.targetProductId;

  const source = await sourceDb.product.findUnique({
    where: { id: sourceProductId },
    include: { category: true, activeIngredients: true, healthConcerns: true, brand: true },
  });
  if (!source) throw new Error(`Legacy product ${sourceProductId} was not found.`);

  if (allowExistingMatch) {
    const matched = await prisma.product.findFirst({
      where: { name: { equals: source.name, mode: "insensitive" } },
      select: { id: true },
    });
    if (matched) {
      await prisma.migrationProductLink.create({
        data: { sourceProductId, targetProductId: matched.id, kind: "matched" },
      });
      return matched.id;
    }
  }

  const categoryId = await ensureCategory(source.category.name, source.category);
  const activeIngredientIds = options.includeActiveIngredients
    ? (await Promise.all(source.activeIngredients.map((item) => ensureActiveIngredient(item.name))))
        .filter((id): id is string => id !== null)
    : [];
  const healthConcernIds = options.includeHealthConcerns
    ? (await Promise.all(source.healthConcerns.map((item) => ensureHealthConcern(item.name))))
        .filter((id): id is string => id !== null)
    : [];
  const brandId = options.includeBrand && source.brand?.name
    ? await ensureBrand(source.brand.name)
    : null;
  const target = await prisma.product.create({
    data: {
      name: source.name,
      description: options.includeDescription ? source.description || undefined : undefined,
      categoryId,
      activeIngredientIds,
      for: options.includeUses && Array.isArray(source.for) ? source.for : [],
      price: 0,
      healthConcernIds,
      images: options.includeImages && Array.isArray(source.images) ? source.images : [],
      regulatoryClassification: options.includeSpecifications ? source.regulatoryClassification || "OTC" : "OTC",
      requiresPrescription: options.includeSpecifications ? source.requiresPrescription : false,
      weight: options.includeSpecifications ? source.weight || undefined : undefined,
      numberPcs: options.includeSpecifications ? source.numberPcs || undefined : undefined,
      form: options.includeSpecifications ? source.form || undefined : undefined,
      scarce: options.includeSpecifications ? source.scarce ?? undefined : undefined,
      barcode: options.includeSpecifications ? source.barcode || undefined : undefined,
      minimumQuantity: options.includeSpecifications ? source.minimumQuantity ?? undefined : undefined,
      inventorySize: options.includeSpecifications ? source.inventorySize || undefined : undefined,
      ...(brandId ? { brand: { connect: { id: brandId } } } : {}),
    },
    select: { id: true },
  });

  await prisma.migrationProductLink.create({
    data: { sourceProductId, targetProductId: target.id, kind: "imported" },
  });
  return target.id;
}

async function getSectionData(searchParams: URLSearchParams) {
  const section = searchParams.get("section") || "";
  const { page, limit, skip } = getPagination(searchParams);
  const query = searchParams.get("q")?.trim() || "";

  if (section === "lookups") {
    const sourceDb = getLegacyPrisma();
    const [categories, legacyCategories] = await Promise.all([
      prisma.category.findMany({
        orderBy: { name: "asc" },
        take: 500,
        select: { id: true, name: true },
      }),
      sourceDb.category.findMany({
        orderBy: { name: "asc" },
        take: 500,
        select: { id: true, name: true },
      }),
    ]);
    return { categories, legacyCategories };
  }

  if (section === "legacy-image-search") {
    if (query.length < 2) {
      throw new Error("Enter at least two letters to search the old database.");
    }
    const sourceDb = getLegacyPrisma();
    const { page, limit, skip } = getPagination(searchParams);
    const [products, total] = await Promise.all([
      sourceDb.product.findMany({
        where: {
          name: { contains: query, mode: "insensitive" },
          images: { isEmpty: false },
        },
        orderBy: { name: "asc" },
        skip,
        take: limit,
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
        },
      }),
      sourceDb.product.count({
        where: {
          name: { contains: query, mode: "insensitive" },
          images: { isEmpty: false },
        },
      }),
    ]);
    return {
      products: products.filter((product) => product.images.some((image) => image.trim().length > 0)),
      total,
      page,
      limit,
    };
  }

  if (section === "linkage") {
    const similarityThreshold = getSimilarityThreshold(searchParams);
    const shopkiteCategory = await prisma.category.findUnique({
      where: { name: "Shopkite Inventory" },
      select: { id: true },
    });
    if (!shopkiteCategory) return { products: [], matchedProducts: [], total: 0, page, limit };

    const linkedTargets = await prisma.migrationProductLink.findMany({
      select: { targetProductId: true },
    });
    const where: Prisma.ProductWhereInput = {
      categoryId: shopkiteCategory.id,
      ...(linkedTargets.length ? { id: { notIn: linkedTargets.map((item) => item.targetProductId) } } : {}),
      ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
      OR: [
        { images: { isEmpty: true } },
        { description: null },
        { description: "" },
      ],
    };
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: "asc" },
        include: { category: { select: { name: true } } },
      }),
      prisma.product.count({ where }),
    ]);
    const sourceDb = getLegacyPrisma();
    const linkedSources = await prisma.migrationProductLink.findMany({
      select: { sourceProductId: true },
    });
    const linkedSourceIds = linkedSources.map((item) => item.sourceProductId);
    const matchedProducts: Array<{ product: (typeof products)[number]; matches: Awaited<ReturnType<typeof findLegacyProductMatches>> }> = [];
    for (let index = 0; index < products.length; index += 5) {
      const batch = await Promise.all(
        products.slice(index, index + 5).map(async (product) => ({
          product,
          matches: await findLegacyProductMatches(
            sourceDb,
            { name: product.name, description: product.description, images: product.images },
            linkedSourceIds,
            similarityThreshold
          ),
        }))
      );
      matchedProducts.push(...batch.filter((item) => item.matches.length > 0));
    }
    return { products, matchedProducts, total, page, limit };
  }

  if (section === "matches") {
    const similarityThreshold = getSimilarityThreshold(searchParams);
    const targetId = searchParams.get("targetId") || "";
    if (!OBJECT_ID_PATTERN.test(targetId)) throw new Error("A valid target product ID is required.");
    const target = await prisma.product.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, categoryId: true, description: true, images: true },
    });
    if (!target) throw new Error("Target product not found.");
    const shopkiteCategory = await prisma.category.findUnique({
      where: { name: "Shopkite Inventory" },
      select: { id: true },
    });
    if (
      !shopkiteCategory ||
      target.categoryId !== shopkiteCategory.id ||
      (target.images.length > 0 && target.description?.trim())
    ) {
      return { matches: [] };
    }
    const linkedTarget = await prisma.migrationProductLink.findUnique({
      where: { targetProductId: targetId },
      select: { id: true },
    });
    if (linkedTarget) return { matches: [] };

    const sourceDb = getLegacyPrisma();
    const linkedSources = await prisma.migrationProductLink.findMany({
      select: { sourceProductId: true },
    });
    const matches = await findLegacyProductMatches(
      sourceDb,
      { name: target.name, description: target.description, images: target.images },
      linkedSources.map((item) => item.sourceProductId),
      similarityThreshold
    );
    return { matches };
  }

  if (section === "products") {
    const sourceDb = getLegacyPrisma();
    const linkedSources = await prisma.migrationProductLink.findMany({
      select: { sourceProductId: true },
    });
    const where: Prisma.ProductWhereInput = {
      ...(linkedSources.length ? { id: { notIn: linkedSources.map((item) => item.sourceProductId) } } : {}),
      ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
      ...(searchParams.get("categoryId") ? { categoryId: searchParams.get("categoryId")! } : {}),
    };
    const [sourceProducts, targetProducts] = await Promise.all([
      sourceDb.product.findMany({ where, orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.product.findMany({ select: { name: true } }),
    ]);
    const targetNames = new Set(targetProducts.map((product) => normalizeName(product.name)));
    const availableProducts = sourceProducts.filter((product) => !targetNames.has(normalizeName(product.name)));
    const pageProducts = availableProducts.slice(skip, skip + limit);
    const loadedProducts = pageProducts.length
      ? await sourceDb.product.findMany({
          where: { id: { in: pageProducts.map((product) => product.id) } },
          include: { category: { select: { name: true } } },
        })
      : [];
    const productsById = new Map(loadedProducts.map((product) => [product.id, product]));
    return {
      products: pageProducts.flatMap((product) => {
        const loadedProduct = productsById.get(product.id);
        return loadedProduct ? [loadedProduct] : [];
      }),
      total: availableProducts.length,
      page,
      limit,
    };
  }

  if (section === "categories") {
    const sourceDb = getLegacyPrisma();
    const where: Prisma.CategoryWhereInput = query
      ? { name: { contains: query, mode: "insensitive" } }
      : {};
    const [sourceCategories, targetCategories] = await Promise.all([
      sourceDb.category.findMany({ where, orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.category.findMany({ select: { name: true } }),
    ]);
    const existingNames = new Set(targetCategories.map((category) => normalizeName(category.name)));
    const availableCategories = sourceCategories.filter((category) => !existingNames.has(normalizeName(category.name)));
    const pageCategories = availableCategories.slice(skip, skip + limit);
    const loadedCategories = pageCategories.length
      ? await sourceDb.category.findMany({ where: { id: { in: pageCategories.map((category) => category.id) } } })
      : [];
    const categoriesById = new Map(loadedCategories.map((category) => [category.id, category]));
    return {
      categories: pageCategories.flatMap((category) => {
        const loadedCategory = categoriesById.get(category.id);
        return loadedCategory ? [loadedCategory] : [];
      }),
      total: availableCategories.length,
      page,
      limit,
    };
  }

  if (section === "doYouKnow") {
    const sourceDb = getLegacyPrisma();
    const sourceWhere: Prisma.DoYouKnowWhereInput = query
      ? {
          OR: [
            { title: { contains: query, mode: "insensitive" } },
            { fact: { contains: query, mode: "insensitive" } },
          ],
        }
      : {};
    const [sourceItems, destinationItems] = await Promise.all([
      sourceDb.doYouKnow.findMany({
        where: sourceWhere,
        orderBy: [{ order: "asc" }, { title: "asc" }],
      }),
      prisma.doYouKnow.findMany({ select: { title: true } }),
    ]);
    const destinationTitles = new Set(destinationItems.map((item) => item.title.trim().toLowerCase()));
    const availableItems = sourceItems.filter((item) => !destinationTitles.has(item.title.trim().toLowerCase()));
    return {
      doYouKnows: availableItems.slice(skip, skip + limit),
      total: availableItems.length,
      page,
      limit,
    };
  }

  if (section === "packs") {
    const sourceDb = getLegacyPrisma();
    const linkedPacks = await prisma.migrationPackLink.findMany({ select: { sourcePackId: true } });
    const where: Prisma.HealthPackWhereInput = {
      ...(linkedPacks.length ? { id: { notIn: linkedPacks.map((pack) => pack.sourcePackId) } } : {}),
      ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
    };
    const [sourcePacks, destinationPacks] = await Promise.all([
      sourceDb.healthPack.findMany({ where, orderBy: { name: "asc" }, select: { id: true, name: true } }),
      prisma.healthPack.findMany({ select: { name: true } }),
    ]);
    const existingNames = new Set(destinationPacks.map((pack) => normalizeName(pack.name)));
    const availablePacks = sourcePacks.filter((pack) => !existingNames.has(normalizeName(pack.name)));
    const pagePacks = availablePacks.slice(skip, skip + limit);
    const loadedPacks = pagePacks.length
      ? await sourceDb.healthPack.findMany({ where: { id: { in: pagePacks.map((pack) => pack.id) } } })
      : [];
    const packsById = new Map(loadedPacks.map((pack) => [pack.id, pack]));
    return {
      packs: pagePacks.flatMap((pack) => {
        const loadedPack = packsById.get(pack.id);
        return loadedPack ? [loadedPack] : [];
      }),
      total: availablePacks.length,
      page,
      limit,
    };
  }

  if (section === "quality") {
    const where: Prisma.ProductWhereInput = {
      OR: [{ images: { isEmpty: true } }, { price: { lte: 0 } }],
      ...(query ? { name: { contains: query, mode: "insensitive" } } : {}),
      ...(searchParams.get("categoryId") ? { categoryId: searchParams.get("categoryId")! } : {}),
    };
    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take: limit,
        orderBy: { name: "asc" },
        include: { category: { select: { name: true } } },
      }),
      prisma.product.count({ where }),
    ]);
    return { products, total, page, limit };
  }

  throw new Error("Unknown migration section.");
}

async function linkLegacyProduct(
  sourceDb: ReturnType<typeof getLegacyPrisma>,
  sourceProductId: string,
  targetProductId: string,
  options: ProductTransferOptions
) {
  if (!OBJECT_ID_PATTERN.test(sourceProductId) || !OBJECT_ID_PATTERN.test(targetProductId)) {
    throw new Error("Select a valid source and destination product.");
  }
  const [source, target, existingSource, existingTarget] = await Promise.all([
    sourceDb.product.findUnique({
      where: { id: sourceProductId },
      include: { category: true, activeIngredients: true, healthConcerns: true, brand: true },
    }),
    prisma.product.findUnique({
      where: { id: targetProductId },
      select: {
        id: true,
        categoryId: true,
        description: true,
        images: true,
        activeIngredientIds: true,
        healthConcernIds: true,
        for: true,
        weight: true,
        numberPcs: true,
        form: true,
        regulatoryClassification: true,
        requiresPrescription: true,
        scarce: true,
        barcode: true,
        minimumQuantity: true,
        inventorySize: true,
        brandId: true,
      },
    }),
    prisma.migrationProductLink.findUnique({ where: { sourceProductId }, select: { id: true } }),
    prisma.migrationProductLink.findUnique({ where: { targetProductId }, select: { id: true } }),
  ]);
  if (!source || !target) throw new Error("The selected product was not found.");
  if (existingSource || existingTarget) throw new Error("This product has already been linked.");

  const shopkiteCategory = await prisma.category.findUnique({
    where: { name: "Shopkite Inventory" },
    select: { id: true },
  });
  if (!shopkiteCategory || target.categoryId !== shopkiteCategory.id) {
    throw new Error("Only Shopkite Inventory products can be linked here.");
  }
  if (target.images.length > 0 && target.description?.trim()) {
    throw new Error("This product already has images and a description.");
  }
  const updateData: Prisma.ProductUpdateInput = {};
  if (options.includeImages && target.images.length === 0 && source.images?.length) {
    updateData.images = source.images;
  }
  if (options.includeDescription && !target.description?.trim() && source.description?.trim()) {
    updateData.description = source.description;
  }
  if (options.includePrice) updateData.price = source.price;
  if (options.includeActiveIngredients && target.activeIngredientIds.length === 0 && source.activeIngredients.length) {
    const ids = (await Promise.all(source.activeIngredients.map((item) => ensureActiveIngredient(item.name))))
      .filter((id): id is string => id !== null);
    if (ids.length) updateData.activeIngredients = { connect: ids.map((id) => ({ id })) };
  }
  if (options.includeHealthConcerns && target.healthConcernIds.length === 0 && source.healthConcerns.length) {
    const ids = (await Promise.all(source.healthConcerns.map((item) => ensureHealthConcern(item.name))))
      .filter((id): id is string => id !== null);
    if (ids.length) updateData.healthConcerns = { connect: ids.map((id) => ({ id })) };
  }
  if (options.includeUses && target.for.length === 0 && source.for.length) {
    updateData.for = source.for;
  }
  if (options.includeSpecifications) {
    if (!target.weight && source.weight) updateData.weight = source.weight;
    if (!target.numberPcs && source.numberPcs) updateData.numberPcs = source.numberPcs;
    if (!target.form && source.form) updateData.form = source.form;
    if (target.regulatoryClassification === "OTC" && source.regulatoryClassification) {
      updateData.regulatoryClassification = source.regulatoryClassification;
    }
    if (!target.requiresPrescription && source.requiresPrescription) {
      updateData.requiresPrescription = true;
    }
    if (target.scarce == null && source.scarce != null) updateData.scarce = source.scarce;
    if (!target.barcode && source.barcode) updateData.barcode = source.barcode;
    if (target.minimumQuantity == null && source.minimumQuantity != null) {
      updateData.minimumQuantity = source.minimumQuantity;
    }
    if (!target.inventorySize && source.inventorySize) updateData.inventorySize = source.inventorySize;
  }
  if (options.includeBrand && !target.brandId && source.brand?.name) {
    const brandId = await ensureBrand(source.brand.name);
    if (brandId) updateData.brand = { connect: { id: brandId } };
  }
  if (Object.keys(updateData).length === 0) {
    throw new Error("No selected product details are available to copy.");
  }

  await prisma.$transaction(async (transaction) => {
    await transaction.product.update({ where: { id: targetProductId }, data: updateData });
    await transaction.migrationProductLink.create({
      data: { sourceProductId, targetProductId, kind: "linked" },
    });
  });
}

function parseCsvNumber(value: string, label: string, rowNumber: number, allowEmpty = false) {
  const normalized = value.trim().replace(/[,\s₦$]/g, "");
  if (!normalized && allowEmpty) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number) || number < 0) {
    throw new Error(`Row ${rowNumber}: ${label} must be a non-negative number.`);
  }
  return number;
}

function parseCsvDate(value: string, rowNumber: number, label: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (match) {
    const month = Number(match[1]);
    const day = Number(match[2]);
    const year = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new Error(`Row ${rowNumber}: ${label} is invalid.`);
    }
    return date;
  }
  const date = new Date(trimmed);
  if (Number.isNaN(date.getTime())) throw new Error(`Row ${rowNumber}: ${label} is invalid.`);
  return date;
}

async function importShopkiteCsv(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");
  const importPrices = formData.get("importPrices") !== "false";
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Select a Shopkite CSV file to import." }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "CSV files must be 10 MB or smaller." }, { status: 413 });
  }

  const csvText = await file.text();
  const parsed = Papa.parse<Record<string, string>>(csvText, {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.length) {
    return NextResponse.json(
      { error: "Could not parse the CSV file.", details: parsed.errors.slice(0, 5).map((error) => error.message) },
      { status: 400 }
    );
  }
  if (!parsed.data.length || parsed.data.length > 10000) {
    return NextResponse.json({ error: "The CSV must contain between 1 and 10,000 product rows." }, { status: 400 });
  }

  const headers = new Map(
    Object.keys(parsed.data[0] || {}).map((key) => [key.replace(/^\uFEFF/, "").trim().toLowerCase(), key])
  );
  const requiredHeaders = [
    "product name",
    "size",
    "barcode",
    "cost price",
    "selling price",
    "quantity",
    "minimum quantity",
    "expiry date",
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.has(header));
  if (missingHeaders.length) {
    return NextResponse.json(
      { error: `CSV is missing required columns: ${missingHeaders.join(", ")}.` },
      { status: 400 }
    );
  }

  const optionalDateHeaders = {
    created: ["created at", "created date", "creation date", "date created", "createdat", "created on"],
    updated: [
      "updated at",
      "updated date",
      "modified at",
      "modified date",
      "modification date",
      "last modified",
      "updatedat",
    ],
  };
  const createdHeader = optionalDateHeaders.created.find((header) => headers.has(header));
  const updatedHeader = optionalDateHeaders.updated.find((header) => headers.has(header));
  const seenFingerprints = new Map<string, number>();
  const validationErrors: string[] = [];
  const rows = parsed.data.map((sourceRow, index) => {
    const rowNumber = index + 2;
    const value = (header: string) => String(sourceRow[headers.get(header)!] ?? "").trim();
    const optionalValue = (header: string | undefined) =>
      header ? String(sourceRow[headers.get(header)!] ?? "").trim() : "";
    const originalName = value("product name");
    const name = originalName || `Unidentified Shopkite item - row ${rowNumber}`;
    const size = value("size");
    const barcode = value("barcode");
    let quantity = 0;
    let minimumQuantity = 0;
    let cost: number | null = null;
    let sellingPrice: number | null = null;
    let expiry: Date | null = null;
    let sourceCreatedAt: Date | null = null;
    let sourceUpdatedAt: Date | null = null;
    let validationError: string | null = null;

    try {
      quantity = parseCsvNumber(value("quantity"), "quantity", rowNumber, true) ?? 0;
      minimumQuantity = parseCsvNumber(value("minimum quantity"), "minimum quantity", rowNumber, true) ?? 0;
      cost = parseCsvNumber(value("cost price"), "cost price", rowNumber, true);
      sellingPrice = parseCsvNumber(value("selling price"), "selling price", rowNumber, true);
      const expiryValue = value("expiry date");
      expiry = parseCsvDate(expiryValue, rowNumber, "expiry date");
      if (expiryValue === "1/1/1970") expiry = null;
      sourceCreatedAt = parseCsvDate(optionalValue(createdHeader), rowNumber, "creation date");
      sourceUpdatedAt = parseCsvDate(optionalValue(updatedHeader), rowNumber, "modification date");
      if (!Number.isInteger(quantity) || !Number.isInteger(minimumQuantity)) {
        throw new Error(`Row ${rowNumber}: quantities must be whole numbers.`);
      }
    } catch (error) {
      validationError = error instanceof Error ? error.message : `Row ${rowNumber}: invalid data.`;
      validationErrors.push(validationError);
    }

    const sourceData = Object.fromEntries(
      Object.entries(sourceRow).map(([key, rawValue]) => [key, String(rawValue ?? "")])
    );
    const fingerprint = createHash("sha256").update(JSON.stringify(sourceData)).digest("hex");
    const duplicateNumber = seenFingerprints.get(fingerprint) || 0;
    seenFingerprints.set(fingerprint, duplicateNumber + 1);
    const sourceKey = createHash("sha256")
      .update(JSON.stringify([fingerprint, duplicateNumber]))
      .digest("hex");
    const hasInventoryData = Boolean(
      size ||
        barcode ||
        value("quantity") ||
        value("minimum quantity") ||
        value("cost price") ||
        value("selling price") ||
        value("expiry date")
    );

    return {
      rowNumber,
      name,
      size,
      barcode,
      quantity,
      minimumQuantity,
      cost,
      sellingPrice,
      expiry,
      sourceCreatedAt,
      sourceUpdatedAt,
      sourceData,
      sourceKey,
      hasInventoryData,
    };
  });

  if (validationErrors.length) {
    return NextResponse.json(
      {
        error: "CSV validation failed; no rows were imported.",
        details: validationErrors.slice(0, 50),
        invalidRows: validationErrors.length,
      },
      { status: 400 }
    );
  }

  const existingImports = await prisma.shopkiteImport.findMany({
    where: { sourceKey: { in: rows.map((row) => row.sourceKey) } },
    select: { sourceKey: true },
  });
  const existingKeys = new Set(existingImports.map((entry) => entry.sourceKey));
  const pendingRows = rows.filter((row) => !existingKeys.has(row.sourceKey));
  const cachedProducts = await prisma.product.findMany({
    select: { id: true, name: true, barcode: true, inventorySize: true, price: true },
  });
  const productsByBarcode = new Map<string, (typeof cachedProducts)[number]>();
  const productsByNameAndSize = new Map<string, (typeof cachedProducts)[number]>();
  const getNameAndSizeKey = (name: string, size: string | null | undefined) =>
    `${name.trim().toLowerCase()}\u0000${(size || "").trim().toLowerCase()}`;
  for (const product of cachedProducts) {
    if (product.barcode && !productsByBarcode.has(product.barcode)) {
      productsByBarcode.set(product.barcode, product);
    }
    const key = getNameAndSizeKey(product.name, product.inventorySize);
    if (!productsByNameAndSize.has(key)) productsByNameAndSize.set(key, product);
  }
  const categoryId = pendingRows.some((row) => row.hasInventoryData)
    ? await ensureCategory("Shopkite Inventory")
    : null;
  let imported = 0;
  let skipped = existingKeys.size;
  let preservedWithoutStock = 0;
  const errors: string[] = [];

  for (const row of pendingRows) {
    try {
      if (!row.hasInventoryData) {
        await prisma.shopkiteImport.create({
          data: {
            sourceKey: row.sourceKey,
            sourceRowNumber: row.rowNumber,
            sourceData: row.sourceData,
            ...(row.sourceCreatedAt ? { sourceCreatedAt: row.sourceCreatedAt } : {}),
            ...(row.sourceUpdatedAt ? { sourceUpdatedAt: row.sourceUpdatedAt } : {}),
            status: "preserved-without-stock",
            message: "The source row contains no inventory fields; no product or stock was created.",
          },
        });
        preservedWithoutStock += 1;
        continue;
      }

      if (!categoryId) throw new Error("Shopkite Inventory category could not be resolved.");

      const matchedProduct = row.barcode
        ? productsByBarcode.get(row.barcode)
        : productsByNameAndSize.get(getNameAndSizeKey(row.name, row.size));
      const product = await prisma.$transaction(async (transaction) => {
        await transaction.shopkiteImport.create({
          data: {
            sourceKey: row.sourceKey,
            sourceRowNumber: row.rowNumber,
            sourceData: row.sourceData,
            ...(row.sourceCreatedAt ? { sourceCreatedAt: row.sourceCreatedAt } : {}),
            ...(row.sourceUpdatedAt ? { sourceUpdatedAt: row.sourceUpdatedAt } : {}),
          },
        });
        const savedProduct = matchedProduct
          ? await transaction.product.update({
              where: { id: matchedProduct.id },
              data: {
                inventorySize: row.size || matchedProduct.inventorySize || undefined,
                barcode: row.barcode || matchedProduct.barcode || undefined,
                minimumQuantity: row.minimumQuantity,
                ...(importPrices && row.sellingPrice !== null ? { price: row.sellingPrice } : {}),
              },
            })
          : await transaction.product.create({
              data: {
                name: row.name,
                inventorySize: row.size || undefined,
                barcode: row.barcode || undefined,
                minimumQuantity: row.minimumQuantity,
                categoryId,
                activeIngredientIds: [],
                for: [],
                price: importPrices ? row.sellingPrice ?? 0 : 0,
                healthConcernIds: [],
                images: [],
                ...(row.sourceCreatedAt ? { createdAt: row.sourceCreatedAt } : {}),
                ...(row.sourceUpdatedAt ? { updatedAt: row.sourceUpdatedAt } : {}),
              },
            });
        await transaction.stock.create({
          data: {
            productId: savedProduct.id,
            addedQuantity: row.quantity,
            expiry: row.expiry || undefined,
            ...(importPrices && row.cost !== null
              ? { costPrice: row.cost, costPerProduct: Math.round(row.cost) }
              : {}),
            ...(importPrices && row.sellingPrice !== null
              ? { pricePerProduct: Math.round(row.sellingPrice) }
              : {}),
            ...(row.sourceCreatedAt ? { createdAt: row.sourceCreatedAt } : {}),
            ...(row.sourceUpdatedAt ? { updatedAt: row.sourceUpdatedAt } : {}),
          },
        });
        await transaction.shopkiteImport.update({
          where: { sourceKey: row.sourceKey },
          data: { productId: savedProduct.id },
        });
        return savedProduct;
      });
      if (product.barcode && !productsByBarcode.has(product.barcode)) {
        productsByBarcode.set(product.barcode, product);
      }
      const key = getNameAndSizeKey(product.name, product.inventorySize);
      if (!productsByNameAndSize.has(key)) productsByNameAndSize.set(key, product);
      imported += 1;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const duplicate = await prisma.shopkiteImport.findUnique({
          where: { sourceKey: row.sourceKey },
          select: { id: true },
        });
        if (duplicate) {
          skipped += 1;
          continue;
        }
      }
      errors.push(
        `Row ${row.rowNumber}: ${error instanceof Error ? error.message : "import failed."}`
      );
    }
  }

  return NextResponse.json({
    success: errors.length === 0,
    imported,
    skipped,
    preservedWithoutStock,
    errors,
    pricesImported: importPrices,
    sourceCreatedDatesAvailable: Boolean(createdHeader),
    sourceModifiedDatesAvailable: Boolean(updatedHeader),
  });
}

async function importShopkiteSalesCsv(req: NextRequest) {
  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Select a Shopkite sales CSV file to import." }, { status: 400 });
  }
  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "CSV files must be 10 MB or smaller." }, { status: 413 });
  }

  const parsed = Papa.parse<Record<string, string>>(await file.text(), {
    header: true,
    skipEmptyLines: "greedy",
  });
  if (parsed.errors.length) {
    return NextResponse.json(
      { error: "Could not parse the sales CSV.", details: parsed.errors.slice(0, 5).map((error) => error.message) },
      { status: 400 }
    );
  }
  if (!parsed.data.length || parsed.data.length > 10000) {
    return NextResponse.json({ error: "The CSV must contain between 1 and 10,000 sale rows." }, { status: 400 });
  }

  const headers = new Map(
    Object.keys(parsed.data[0] || {}).map((key) => [key.replace(/^\uFEFF/, "").trim().toLowerCase(), key])
  );
  const requiredHeaders = [
    "receipt no.",
    "product name",
    "quantity",
    "total amount sold",
    "type of sale",
    "customers name",
    "product category",
    "time of sale",
  ];
  const missingHeaders = requiredHeaders.filter((header) => !headers.has(header));
  if (missingHeaders.length) {
    return NextResponse.json(
      { error: `Sales CSV is missing required columns: ${missingHeaders.join(", ")}.` },
      { status: 400 }
    );
  }

  const validationErrors: string[] = [];
  const salesRows = parsed.data.map((sourceRow, index) => {
    const rowNumber = index + 2;
    const value = (header: string) => String(sourceRow[headers.get(header)!] ?? "").trim();
    const receiptNo = value("receipt no.");
    const productName = value("product name");
    const totalValue = value("total amount sold");
    const saleType = value("type of sale");
    const customerName = value("customers name");
    const category = value("product category");
    const timeOfSale = value("time of sale");
    let quantity = 0;
    let total = 0;
    let saleDate: Date | null = null;
    try {
      if (!receiptNo || !productName) throw new Error(`Row ${rowNumber}: receipt number and product name are required.`);
      quantity = parseCsvNumber(value("quantity"), "quantity", rowNumber)!;
      if (!totalValue) throw new Error(`Row ${rowNumber}: total amount sold is required.`);
      total = parseCsvNumber(totalValue, "total amount sold", rowNumber)!;
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new Error(`Row ${rowNumber}: quantity must be a positive whole number.`);
      }
      saleDate = parseCsvDate(timeOfSale, rowNumber, "time of sale");
      if (!saleDate) throw new Error(`Row ${rowNumber}: time of sale is required.`);
    } catch (error) {
      validationErrors.push(error instanceof Error ? error.message : `Row ${rowNumber}: invalid data.`);
    }

    return {
      rowNumber,
      receiptNo,
      productName,
      quantity,
      total,
      saleType,
      customerName,
      category,
      saleDate,
      sourceData: Object.fromEntries(
        Object.entries(sourceRow).map(([key, rawValue]) => [key, String(rawValue ?? "")])
      ),
    };
  });

  if (validationErrors.length) {
    return NextResponse.json(
      { error: "Sales CSV validation failed; no sales were imported.", details: validationErrors.slice(0, 50), invalidRows: validationErrors.length },
      { status: 400 }
    );
  }

  const salesByReceipt = new Map<string, typeof salesRows>();
  for (const row of salesRows) {
    const receiptKey = `${row.receiptNo.trim().toLowerCase()}\u0000${row.saleDate!.toISOString()}`;
    salesByReceipt.set(receiptKey, [...(salesByReceipt.get(receiptKey) || []), row]);
  }
  const receiptGroups = Array.from(salesByReceipt, ([key, rows]) => ({
    key,
    rows,
    localSyncId: `shopkite-sale-${createHash("sha256").update(key).digest("hex")}`,
  }));
  const existingCarts = await prisma.cart.findMany({
    where: { localSyncId: { in: receiptGroups.map((group) => group.localSyncId) } },
    select: { localSyncId: true },
  });
  const existingSyncIds = new Set(existingCarts.map((cart) => cart.localSyncId).filter(Boolean));
  const pendingGroups = receiptGroups.filter((group) => !existingSyncIds.has(group.localSyncId));
  const products = pendingGroups.length
    ? await prisma.product.findMany({ select: { id: true, name: true } })
    : [];
  const productsByName = new Map<string, typeof products>();
  for (const product of products) {
    const key = product.name.trim().replace(/\s+/g, " ").toLowerCase();
    productsByName.set(key, [...(productsByName.get(key) || []), product]);
  }
  const userId = pendingGroups.length ? await getWalkInCustomerId() : null;
  let imported = 0;
  let skipped = existingSyncIds.size;
  const errors: string[] = [];

  for (const group of pendingGroups) {
    try {
      const items = group.rows.map((row) => {
        const key = row.productName.trim().replace(/\s+/g, " ").toLowerCase();
        const matches = productsByName.get(key) || [];
        const product = matches.length === 1 ? matches[0] : null;
        const unitPrice = row.total / row.quantity;
        return {
          productId: product?.id,
          customName: row.productName,
          quantity: row.quantity,
          unitPrice,
          customPrice: unitPrice,
          total: row.total,
          inventoryDetails: row.sourceData,
        };
      });
      const total = items.reduce((sum, item) => sum + item.total, 0);
      await prisma.cart.create({
        data: {
          userId: userId!,
          total,
          status: "paid",
          channel: "store",
          customerName: group.rows.find((row) => row.customerName)?.customerName || undefined,
          saleDate: group.rows[0].saleDate!,
          paymentMethod: `Shopkite import (${group.rows[0].saleType || "sale"})`,
          localSyncId: group.localSyncId,
          products: { create: items },
        },
      });
      imported += 1;
    } catch (error) {
      errors.push(
        `Receipt ${group.rows[0].receiptNo}: ${error instanceof Error ? error.message : "sale import failed."}`
      );
    }
  }

  return NextResponse.json({
    success: errors.length === 0,
    imported,
    skipped,
    receipts: receiptGroups.length,
    unmatchedProducts: pendingGroups
      .flatMap((group) => group.rows)
      .filter((row) => (productsByName.get(row.productName.trim().replace(/\s+/g, " ").toLowerCase()) || []).length !== 1)
      .map((row) => row.productName)
      .filter((name, index, names) => names.indexOf(name) === index)
      .slice(0, 50),
    errors,
  });
}

export async function GET(req: NextRequest) {
  const section = req.nextUrl.searchParams.get("section");
  if (section === "legacy-image-search" && (req.nextUrl.searchParams.get("q")?.trim().length ?? 0) < 2) {
    return NextResponse.json({ error: "Enter at least two letters to search the old database." }, { status: 400 });
  }
  const isAuthorized = section === "legacy-image-search"
    ? await requireStaff()
    : await requireAdmin();
  if (!isAuthorized) {
    return NextResponse.json({ error: "Unauthorized access." }, { status: 403 });
  }

  try {
    const data = await getSectionData(new URL(req.url).searchParams);
    return NextResponse.json(data);
  } catch (error) {
    console.error("Database migration GET failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to load migration data." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const section = req.nextUrl.searchParams.get("section");
  const isAuthorized = section === "legacy-image"
    ? await requireStaff()
    : await requireAdmin();
  if (!isAuthorized) {
    return NextResponse.json({ error: "Unauthorized access." }, { status: 403 });
  }

  try {
    if (section === "legacy-image") {
      const body = await req.json() as {
        productId?: unknown;
        sourceProductId?: unknown;
        includeProperties?: unknown;
      };
      if (!isObjectId(body.productId) || !isObjectId(body.sourceProductId)) {
        return NextResponse.json({ error: "A valid current and old product must be selected." }, { status: 400 });
      }
      const productId = body.productId;
      const sourceProductId = body.sourceProductId;

      const [target, source] = await Promise.all([
        prisma.product.findUnique({
          where: { id: productId },
          select: { id: true, name: true, images: true },
        }),
        getLegacyPrisma().product.findUnique({
          where: { id: sourceProductId },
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
      ]);
      if (!target) {
        return NextResponse.json({ error: "The selected current product no longer exists." }, { status: 404 });
      }
      if (!source || !source.images.some((image) => image.trim().length > 0)) {
        return NextResponse.json({ error: "The selected old product has no image to attach." }, { status: 404 });
      }

      const images = [...new Set([...target.images, ...source.images].map((image) => image.trim()).filter(Boolean))];
      const data: Prisma.ProductUpdateInput = { images };
      if (body.includeProperties === true) {
        if (source.description?.trim()) data.description = source.description;
        if (source.price >= 0) data.price = source.price;
        if (source.barcode) data.barcode = source.barcode;
        if (source.minimumQuantity != null) data.minimumQuantity = source.minimumQuantity;
        if (source.inventorySize) data.inventorySize = source.inventorySize;
        if (source.scarce != null) data.scarce = source.scarce;
        if (source.for.length) data.for = source.for;
        if (source.regulatoryClassification) data.regulatoryClassification = source.regulatoryClassification;
        if (source.requiresPrescription != null) data.requiresPrescription = source.requiresPrescription;
        if (source.weight) data.weight = source.weight;
        if (source.numberPcs) data.numberPcs = source.numberPcs;
        if (source.form) data.form = source.form;
        if (source.brand?.name) {
          data.brand = {
            connectOrCreate: {
              where: { name: source.brand.name },
              create: { name: source.brand.name },
            },
          };
        }
        if (source.activeIngredients.length) {
          data.activeIngredients = {
            connectOrCreate: source.activeIngredients.map(({ name }) => ({
              where: { name },
              create: { name },
            })),
          };
        }
        if (source.healthConcerns.length) {
          data.healthConcerns = {
            connectOrCreate: source.healthConcerns.map(({ name }) => ({
              where: { name },
              create: { name },
            })),
          };
        }
      }

      const product = await prisma.product.update({
        where: { id: target.id },
        data,
        select: { id: true, name: true, images: true },
      });
      return NextResponse.json({ product });
    }
    if (section === "shopkite") {
      return await importShopkiteCsv(req);
    }
    if (section === "shopkite-sales") return await importShopkiteSalesCsv(req);

    const body = await req.json();
    const action = typeof body?.action === "string" ? body.action : "";
    const sourceDb = getLegacyPrisma();

    if (action === "link-product") {
      await linkLegacyProduct(
        sourceDb,
        body.sourceProductId,
        body.targetProductId,
        getProductTransferOptions(body, true)
      );
      return NextResponse.json({ success: true });
    }

    if (action === "link-products") {
      const links: unknown = body.links;
      if (!Array.isArray(links) || links.length < 1 || links.length > PAGE_SIZE_MAX) {
        return NextResponse.json({ error: "Select between 1 and 30 product matches to link." }, { status: 400 });
      }
      if (links.some((item) =>
        !item ||
        typeof item !== "object" ||
        !OBJECT_ID_PATTERN.test((item as { sourceProductId?: string }).sourceProductId || "") ||
        !OBJECT_ID_PATTERN.test((item as { targetProductId?: string }).targetProductId || "")
      )) {
        return NextResponse.json({ error: "One or more selected product matches are invalid." }, { status: 400 });
      }
      const typedLinks = links as Array<{ sourceProductId: string; targetProductId: string }>;
      if (
        new Set(typedLinks.map((item) => item.sourceProductId)).size !== typedLinks.length ||
        new Set(typedLinks.map((item) => item.targetProductId)).size !== typedLinks.length
      ) {
        return NextResponse.json({ error: "Each source and destination product can only be selected once." }, { status: 400 });
      }

      const linked: string[] = [];
      const errors: Array<{ targetProductId: string; error: string }> = [];
      const options = getProductTransferOptions(body, true);
      for (const link of typedLinks) {
        try {
          await linkLegacyProduct(sourceDb, link.sourceProductId, link.targetProductId, options);
          linked.push(link.targetProductId);
        } catch (error) {
          errors.push({
            targetProductId: link.targetProductId,
            error: error instanceof Error ? error.message : "Could not link this product.",
          });
        }
      }
      return NextResponse.json({ success: errors.length === 0, linked, errors });
    }

    if (action === "import-products") {
      const sourceIds: unknown = body.sourceProductIds;
      if (!Array.isArray(sourceIds) || sourceIds.length < 1 || sourceIds.length > PAGE_SIZE_MAX) {
        return NextResponse.json({ error: "Select between 1 and 30 products." }, { status: 400 });
      }
      if (sourceIds.some((id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id))) {
        return NextResponse.json({ error: "One or more product IDs are invalid." }, { status: 400 });
      }
      const imported: string[] = [];
      const skipped: string[] = [];
      const errors: string[] = [];
      const options = getProductTransferOptions(body, false);
      for (const sourceId of sourceIds as string[]) {
        try {
          const existingLink = await prisma.migrationProductLink.findUnique({
            where: { sourceProductId: sourceId },
          });
          if (existingLink) {
            skipped.push(sourceId);
            continue;
          }
          const sourceProduct = await sourceDb.product.findUnique({
            where: { id: sourceId },
            select: { name: true },
          });
          if (!sourceProduct) throw new Error("Legacy product no longer exists.");
          const duplicate = await prisma.product.findFirst({
            where: { name: { equals: sourceProduct.name, mode: "insensitive" } },
            select: { id: true },
          });
          if (duplicate) {
            skipped.push(sourceId);
            continue;
          }
          await migrateLegacyProduct(sourceId, false, options);
          imported.push(sourceId);
        } catch (error) {
          errors.push(error instanceof Error ? error.message : `Could not import product ${sourceId}.`);
        }
      }
      return NextResponse.json({ success: errors.length === 0, imported, skipped, errors });
    }

    if (action === "import-do-you-knows") {
      const sourceIds: unknown = body.sourceDoYouKnowIds;
      if (!Array.isArray(sourceIds) || sourceIds.length < 1 || sourceIds.length > PAGE_SIZE_MAX) {
        return NextResponse.json({ error: "Select between 1 and 30 facts." }, { status: 400 });
      }
      if (sourceIds.some((id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id))) {
        return NextResponse.json({ error: "One or more Do You Know IDs are invalid." }, { status: 400 });
      }
      const sourceItems = await sourceDb.doYouKnow.findMany({
        where: { id: { in: Array.from(new Set(sourceIds as string[])) } },
      });
      const imported: string[] = [];
      const skipped: string[] = [];
      const errors: string[] = [];
      for (const sourceItem of sourceItems) {
        try {
          const existing = await prisma.doYouKnow.findFirst({
            where: { title: { equals: sourceItem.title, mode: "insensitive" } },
            select: { id: true },
          });
          if (existing) {
            skipped.push(sourceItem.id);
            continue;
          }
          await prisma.doYouKnow.create({
            data: {
              title: sourceItem.title,
              fact: sourceItem.fact,
              advice: sourceItem.advice || undefined,
              categoryTag: sourceItem.categoryTag || undefined,
              active: sourceItem.active,
              order: sourceItem.order,
              createdAt: sourceItem.createdAt,
              updatedAt: sourceItem.updatedAt,
            },
          });
          imported.push(sourceItem.id);
        } catch (error) {
          errors.push(error instanceof Error ? error.message : `Could not import fact ${sourceItem.id}.`);
        }
      }
      return NextResponse.json({ success: errors.length === 0, imported, skipped, errors });
    }

    if (action === "import-categories") {
      const sourceIds: unknown = body.sourceCategoryIds;
      if (!Array.isArray(sourceIds) || sourceIds.length < 1 || sourceIds.length > PAGE_SIZE_MAX) {
        return NextResponse.json({ error: "Select between 1 and 30 categories." }, { status: 400 });
      }
      if (sourceIds.some((id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id))) {
        return NextResponse.json({ error: "One or more category IDs are invalid." }, { status: 400 });
      }
      const categories = await sourceDb.category.findMany({ where: { id: { in: sourceIds as string[] } } });
      let imported = 0;
      let skipped = 0;
      for (const category of categories) {
        const existing = await prisma.category.findFirst({
          where: { name: { equals: category.name, mode: "insensitive" } },
          select: { id: true },
        });
        if (existing) {
          skipped += 1;
        } else {
          await prisma.category.create({
            data: {
              name: category.name,
              description: category.description || undefined,
              image: category.image || undefined,
              healthConcern: category.healthConcern || [],
            },
          });
          imported += 1;
        }
      }
      return NextResponse.json({ success: true, imported, skipped });
    }

    if (action === "import-packs") {
      const sourceIds: unknown = body.sourcePackIds;
      if (!Array.isArray(sourceIds) || sourceIds.length < 1 || sourceIds.length > PAGE_SIZE_MAX) {
        return NextResponse.json({ error: "Select between 1 and 30 packs." }, { status: 400 });
      }
      if (sourceIds.some((id) => typeof id !== "string" || !OBJECT_ID_PATTERN.test(id))) {
        return NextResponse.json({ error: "One or more pack IDs are invalid." }, { status: 400 });
      }
      const sourcePacks = await sourceDb.healthPack.findMany({
        where: { id: { in: sourceIds as string[] } },
      });
      const imported: string[] = [];
      const errors: string[] = [];
      for (const sourcePack of sourcePacks) {
        try {
          const alreadyImported = await prisma.migrationPackLink.findUnique({
            where: { sourcePackId: sourcePack.id },
          });
          if (alreadyImported) continue;

          const targetProductIds: string[] = [];
          for (const sourceProductId of sourcePack.productIds) {
            targetProductIds.push(await migrateLegacyProduct(
              sourceProductId,
              true,
              getProductTransferOptions({
                includeImages: true,
                includeDescription: true,
                includeActiveIngredients: true,
                includeHealthConcerns: true,
                includeUses: true,
                includeSpecifications: true,
                includeBrand: true,
              }, false)
            ));
          }
          const duplicateName = await prisma.healthPack.findFirst({
            where: { name: { equals: sourcePack.name, mode: "insensitive" } },
            select: { id: true },
          });
          if (duplicateName) throw new Error(`Pack "${sourcePack.name}" already exists in the destination database.`);

          const targetPack = await prisma.healthPack.create({
            data: {
              name: sourcePack.name,
              description: sourcePack.description || undefined,
              image: sourcePack.image || undefined,
              productIds: targetProductIds,
              discount: sourcePack.discount,
              categoryTag: sourcePack.categoryTag || undefined,
              active: sourcePack.active,
            },
            select: { id: true },
          });
          await prisma.migrationPackLink.create({
            data: { sourcePackId: sourcePack.id, targetPackId: targetPack.id },
          });
          imported.push(sourcePack.id);
        } catch (error) {
          errors.push(error instanceof Error ? error.message : `Could not import pack ${sourcePack.name}.`);
        }
      }
      return NextResponse.json({ success: errors.length === 0, imported, errors });
    }

    if (action === "update-quality-product") {
      const { productId, imageUrl, price } = body;
      if (!OBJECT_ID_PATTERN.test(productId || "")) {
        return NextResponse.json({ error: "A valid product ID is required." }, { status: 400 });
      }
      const data: Prisma.ProductUpdateInput = {};
      if (typeof imageUrl === "string") {
        const trimmedImage = imageUrl.trim();
        if (trimmedImage.length > 2000) {
          return NextResponse.json({ error: "Image URL must be 2,000 characters or fewer." }, { status: 400 });
        }
        if (trimmedImage && !trimmedImage.startsWith("/") && !/^https?:\/\//i.test(trimmedImage)) {
          return NextResponse.json({ error: "Image URL must be an HTTP(S) URL or a site-relative path." }, { status: 400 });
        }
        data.images = trimmedImage ? [trimmedImage] : [];
      }
      if (price !== undefined) {
        const numericPrice = Number(price);
        if (!Number.isFinite(numericPrice) || numericPrice < 0) {
          return NextResponse.json({ error: "Price must be a non-negative number." }, { status: 400 });
        }
        data.price = numericPrice;
      }
      await prisma.product.update({ where: { id: productId }, data });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Unknown migration action." }, { status: 400 });
  } catch (error) {
    console.error("Database migration POST failed:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Migration failed." },
      { status: 500 }
    );
  }
}
