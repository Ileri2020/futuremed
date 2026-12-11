/** Product prices are the database selling prices for every account type. */
import { productPriceMarkup } from "@/data/env";

/** Round a price UP to the nearest 5 NGN. e.g. 25472.8 → 25475 */
export function roundUpToNearest5(price: number): number {
    return Math.ceil(price / 5) * 5;
}

/** Format price with commas and no decimals (rounded to nearest 5). e.g. 5000000 → "5,000,000" */
export function formatPrice(price: number): string {
    return roundUpToNearest5(price).toLocaleString("en-NG");
}


export interface StockItem {
    id: string;
    addedQuantity: number | null;
    pricePerProduct: number | null;
    costPerProduct: number | null;
    costPrice?: number | null;
    pcsSalesPrice?: number | null;
    pcsCostPrice?: number | null;
    createdAt: string | Date;
}

export interface ProductWithStock {
    id: string;
    name: string;
    price: number;
    stock?: StockItem[];
}

/**
 * Calculate total available stock quantity
 */
export function getTotalStockQuantity(stocks: StockItem[]): number {
    if (!stocks || stocks.length === 0) return 0;
    return stocks.reduce((total, stock) => total + (stock.addedQuantity || 0), 0);
}

/** Use the saved selling price, or derive one only when a stocked item has cost but no sales price. */
export function getProductPrice(product: ProductWithStock): number {
    const savedPrice = Number(product.price);
    if (Number.isFinite(savedPrice) && savedPrice > 0) return savedPrice;

    const availableStock = [...(product.stock || [])]
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
        .find((stock) => (stock.addedQuantity || 0) > 0);
    if (!availableStock) return 0;

    const stockSalesPrice = Number(availableStock.pcsSalesPrice || availableStock.pricePerProduct || 0);
    if (Number.isFinite(stockSalesPrice) && stockSalesPrice > 0) return stockSalesPrice;

    const stockCost = Number(
        availableStock.pcsCostPrice || availableStock.costPrice || availableStock.costPerProduct || 0
    );
    return Number.isFinite(stockCost) && stockCost > 0 ? stockCost * productPriceMarkup : 0;
}

/**
 * Get the cost price for a product (for profit calculation)
 */
export function getProductCost(product: ProductWithStock): number {
    if (!product.stock || product.stock.length === 0) {
        return 0;
    }

    const sortedStocks = [...product.stock].sort((a, b) => {
        const dateA = new Date(a.createdAt).getTime();
        const dateB = new Date(b.createdAt).getTime();
        return dateA - dateB;
    });

    const availableStock = sortedStocks.find(stock => stock.addedQuantity > 0);

    if (availableStock) {
        return availableStock.costPrice || availableStock.costPerProduct || 0;
    }

    const mostRecentStock = sortedStocks[sortedStocks.length - 1];
    return mostRecentStock?.costPrice || mostRecentStock?.costPerProduct || 0;
}

/**
 * Check if product is in stock
 */
export function isProductInStock(product: ProductWithStock): boolean {
    return getTotalStockQuantity(product.stock || []) > 0;
}

/**
 * Get stock status information
 */
export function getStockStatus(product: ProductWithStock): {
    inStock: boolean;
    quantity: number;
    currentPrice: number;
    currentCost: number;
} {
    const quantity = getTotalStockQuantity(product.stock || []);

    return {
        inStock: quantity > 0,
        quantity,
        currentPrice: getProductPrice(product),
        currentCost: getProductCost(product),
    };
}
