import { supermarketEnabled } from "@/data/env";

export function isSupermarketCategory(categoryName: unknown): boolean {
  if (supermarketEnabled || typeof categoryName !== "string") return false;
  return categoryName.trim().toLowerCase().replace(/[\s_-]+/g, "").startsWith("supermarket");
}

export function isSupermarketProduct(product: {
  category?: unknown;
  categoryName?: unknown;
}): boolean {
  const categoryName =
    typeof product.category === "string"
      ? product.category
      : product.category && typeof product.category === "object" && "name" in product.category
        ? product.category.name
        : product.categoryName;

  return isSupermarketCategory(categoryName) || isSupermarketCategory(product.categoryName);
}
