import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { APPROVED_STOCK_WHERE } from "@/lib/stock-approval";

export const runtime = "nodejs";

export async function GET() {
  try {
    const session = await auth();
    const user = session?.user as { id?: string; role?: string } | undefined;
    const role = user?.role?.trim().toLowerCase();
    const isStaff = role === "admin" || role === "staff";
    const discountVisibility = isStaff
      ? {}
      : user?.id
        ? { OR: [{ approved: true }, { creatorId: user.id }] }
        : { approved: true };

    const products = await prisma.product.findMany({
      where: {
        price: { gt: 0 },
        images: { isEmpty: false },
        regulatoryClassification: { not: "Controlled Medicine" },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      select: {
        id: true,
        name: true,
        description: true,
        price: true,
        images: true,
        form: true,
        numberPcs: true,
        weight: true,
        regulatoryClassification: true,
        requiresPrescription: true,
        category: {
          select: {
            id: true,
            name: true,
            description: true,
            image: true,
            healthConcern: true,
            _count: { select: { products: true } },
          },
        },
        brand: {
          select: {
            id: true,
            name: true,
            order: true,
            _count: { select: { products: true } },
          },
        },
        activeIngredients: { select: { id: true, name: true } },
        stock: {
          where: APPROVED_STOCK_WHERE,
          select: {
            addedQuantity: true,
            costPerProduct: true,
            pricePerProduct: true,
            createdAt: true,
          },
        },
        Featured: { select: { id: true } },
        heavilyDiscountedProducts: {
          where: discountVisibility,
          orderBy: { createdAt: "desc" },
          select: { id: true, productId: true, creatorId: true, approved: true },
        },
      },
    });

    const categories = new Map<string, (typeof products)[number]["category"]>();
    const brands = new Map<string, NonNullable<(typeof products)[number]["brand"]>>();
    const ingredientBuckets = new Map<string, { name: string; productCount: number; images: string[] }>();

    for (const product of products) {
      categories.set(product.category.id, product.category);
      if (product.brand)
        brands.set(product.brand.id, product.brand);
      for (const ingredient of product.activeIngredients) {
        const key = ingredient.name.trim().toLocaleLowerCase();
        if (key.length < 3)
          continue;
        const bucket = ingredientBuckets.get(key) ?? {
          name: ingredient.name.trim(),
          productCount: 0,
          images: [],
        };
        bucket.productCount++;
        const image = product.images.find((value) => value.trim().length > 0);
        if (image && bucket.images.length < 3 && !bucket.images.includes(image))
          bucket.images.push(image);
        ingredientBuckets.set(key, bucket);
      }
    }

    const featuredProducts = products
      .filter((product) => product.Featured
        && !product.requiresPrescription
        && product.regulatoryClassification !== "Prescription Medicine")
      .slice(0, 15)
      .map((product) => ({
        id: product.Featured!.id,
        productId: product.id,
        product,
      }));
    const discountedProducts = products
      .flatMap((product) => product.heavilyDiscountedProducts.map((listing) => ({
        ...listing,
        product,
      })))
      .filter((listing) => !listing.product.requiresPrescription
        && listing.product.regulatoryClassification !== "Prescription Medicine")
      .slice(0, 18);

    return NextResponse.json({
      products: products.slice(0, 50),
      featuredProducts,
      discountedProducts,
      categories: [...categories.values()],
      brands: [...brands.values()].sort((left, right) => left.order - right.order),
      ingredients: [...ingredientBuckets.values()]
        .sort((left, right) => right.productCount - left.productCount || left.name.localeCompare(right.name))
        .slice(0, 24),
    });
  } catch (error) {
    console.error("Failed to load homepage data:", error);
    return NextResponse.json({ error: "Homepage data could not be loaded." }, { status: 500 });
  }
}
