import { prisma } from "@/lib/prisma";

const WALK_IN_EMAIL = "walk-in@futuremedpharmacy.invalid";

function normalizedName(value: string) {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

export async function getWalkInCustomerId() {
  const customer = await prisma.user.upsert({
    where: { email: WALK_IN_EMAIL },
    create: { email: WALK_IN_EMAIL, name: "Walk-in Customer", role: "customer" },
    update: {},
    select: { id: true },
  });
  return customer.id;
}

export async function createStoreSaleCart({
  rows,
  date,
  staffName,
  staffId,
  customerName,
  paymentMethod,
  cashPaid,
  posPayment,
  change,
  localSyncId,
}: {
  rows: Record<string, unknown>[];
  date?: { date?: string; from?: string; to?: string };
  staffName?: string;
  staffId?: string;
  customerName?: string;
  paymentMethod?: string;
  cashPaid?: number;
  posPayment?: number;
  change?: number;
  localSyncId?: string;
}) {
  const rowNames = rows.map((row) => String(row.productName || "").trim());
  if (rowNames.some((name) => !name)) throw new Error("Every sale row must select a product.");
  const names = Array.from(new Set(rowNames));

  const products = await prisma.product.findMany({
    where: { OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) },
    select: { id: true, name: true },
  });
  const groupedProducts = new Map<string, typeof products>();
  for (const product of products) {
    const key = normalizedName(product.name);
    groupedProducts.set(key, [...(groupedProducts.get(key) || []), product]);
  }
  const ambiguous = names.filter((name) => (groupedProducts.get(normalizedName(name))?.length || 0) > 1);
  if (ambiguous.length) throw new Error(`Merge duplicate catalog products before recording sales: ${ambiguous.join(", ")}`);
  const productByName = new Map(Array.from(groupedProducts, ([key, matches]) => [key, matches[0]]));
  const missing = names.filter((name) => !productByName.has(normalizedName(name)));
  if (missing.length) throw new Error(`Products not found in the shared catalog: ${missing.join(", ")}`);

  const cartItems = rows.map((row) => {
    const product = productByName.get(normalizedName(String(row.productName)))!;
    const quantity = Number(row.totalPcs ?? row.qty ?? row.pcsQty ?? 0);
    const unitPrice = Number(row.salesPrice ?? row.price ?? row.pcsSalesPrice ?? 0);
    const enteredTotal = row.total;
    const total = enteredTotal == null || String(enteredTotal).trim() === ""
      ? quantity * unitPrice
      : Number(enteredTotal);
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(total)) {
      throw new Error(`Invalid quantity or price for ${product.name}.`);
    }
    return {
      productId: product.id,
      customName: product.name,
      quantity: Math.trunc(quantity),
      customPrice: unitPrice,
      unitPrice,
      costPrice: Number(row.costPrice) || undefined,
      total,
      inventoryDetails: JSON.parse(JSON.stringify(row)),
    };
  });
  const userId = await getWalkInCustomerId();
  const total = cartItems.reduce((sum, item) => sum + item.total, 0);

  return prisma.cart.create({
    data: {
      userId,
      total,
      status: "paid",
      channel: "store",
      customerName: customerName || undefined,
      staffName: staffName || undefined,
      staffId: staffId || undefined,
      staffActionAt: staffId ? new Date() : undefined,
      saleDate: date?.date
        ? new Date(date.date)
        : date?.to
          ? new Date(date.to)
          : date?.from
            ? new Date(date.from)
            : undefined,
      rangeFrom: date?.from ? new Date(date.from) : undefined,
      rangeTo: date?.to ? new Date(date.to) : undefined,
      paymentMethod: paymentMethod || undefined,
      cashPaid,
      posPayment,
      change,
      localSyncId,
      products: { create: cartItems },
    },
    include: { products: { include: { product: true } } },
  });
}
