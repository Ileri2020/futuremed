"use client";

import { CartItem } from "@/components/myComponents/subs/cart";
import * as React from "react";
import { useAppContext } from "./useAppContext";
import { toast } from "sonner";
import { usePathname } from "next/navigation";
import { isSupermarketProduct } from "@/lib/supermarket";

//import type { CartItem } from "~/ui/components/cart";

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export interface CartContextType {
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => boolean;
  clearCart: () => void;
  itemCount: number;
  items: CartItem[];
  removeItem: (id: string, bulkPriceId?: string) => void;
  subtotal: number;
  updateQuantity: (id: string, quantity: number, bulkPriceId?: string) => void;
}

/* -------------------------------------------------------------------------- */
/*                                Context                                     */
/* -------------------------------------------------------------------------- */

const CartContext = React.createContext<CartContextType | undefined>(undefined);

/* -------------------------------------------------------------------------- */
/*                         Local-storage helpers                              */
/* -------------------------------------------------------------------------- */

const STORAGE_KEY = "cart";
const DEBOUNCE_MS = 500;

const loadCartFromStorage = (): CartItem[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      return (parsed as CartItem[]).filter((item) => !isSupermarketProduct(item));
    }
  } catch (err) {
    console.error("Failed to load cart:", err);
  }
  return [];
};

/* -------------------------------------------------------------------------- */
/*                               Provider                                     */
/* -------------------------------------------------------------------------- */

export function CartProvider({ children }: React.PropsWithChildren) {
  const { user } = useAppContext();
  const pathname = usePathname();
  const [items, setItems] = React.useState<CartItem[]>(loadCartFromStorage);
  const itemsRef = React.useRef(items);
  
  React.useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  React.useEffect(() => {
    if (!user?.id || user.id === "nil" || user.role !== "customer" || pathname !== "/pharmacist") return;
    let active = true;
    let syncing = false;
    const importedIdsKey = `hc_pharmacist_cart_ids_${user.id}`;

    const importPharmacistCarts = async () => {
      if (syncing) return;
      syncing = true;
      try {
        const response = await fetch("/api/cart/pharmacist-import");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load pharmacist-added items.");
        if (!active) return;

        const carts = Array.isArray(data.carts) ? data.carts : [];
        const storedIds = localStorage.getItem(importedIdsKey);
        const parsedIds: unknown = storedIds ? JSON.parse(storedIds) : [];
        const importedIds = Array.isArray(parsedIds)
          ? parsedIds.filter((id): id is string => typeof id === "string")
          : [];
        const importedSet = new Set(importedIds);
        const newCarts = carts.filter((cart: any) => typeof cart.id === "string" && !importedSet.has(cart.id));
        let nextItems = itemsRef.current;

        for (const cart of newCarts) {
          for (const cartItem of cart.products || []) {
            const product = cartItem.product;
            if (
              !product
              || !Number.isFinite(product.price)
              || cartItem.quantity < 1
              || isSupermarketProduct(product)
            ) continue;

            const existingIndex = nextItems.findIndex(
              (item) => item.id === product.id && !item.bulkPriceId,
            );
            if (existingIndex >= 0) {
              nextItems = nextItems.map((item, index) =>
                index === existingIndex
                  ? { ...item, quantity: item.quantity + cartItem.quantity }
                  : item,
              );
            } else {
              nextItems = [
                ...nextItems,
                {
                  id: product.id,
                  name: product.name,
                  price: product.price,
                  quantity: cartItem.quantity,
                  category: product.category?.name,
                  images: product.images,
                  img: product.images?.[0],
                },
              ];
            }
          }
        }

        const allImportedIds = Array.from(
          new Set([...importedIds, ...carts.map((cart: any) => cart.id).filter(Boolean)]),
        );
        if (newCarts.length > 0) {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(nextItems));
          localStorage.setItem(importedIdsKey, JSON.stringify(allImportedIds));
          itemsRef.current = nextItems;
          setItems(nextItems);
          toast.success("A pharmacist added products to your cart.");
        }

        const cartIds = carts.map((cart: any) => cart.id).filter((id: unknown) => typeof id === "string");
        if (cartIds.length > 0) {
          const finalizeResponse = await fetch("/api/cart/pharmacist-import", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ cartIds }),
          });
          const finalizeData = await finalizeResponse.json();
          if (!finalizeResponse.ok) {
            throw new Error(finalizeData.error || "Could not mark pharmacist items as imported.");
          }
        }
      } catch (error) {
        console.error("Failed to import pharmacist-added cart items:", error);
      } finally {
        syncing = false;
      }
    };

    void importPharmacistCarts();
    const interval = setInterval(importPharmacistCarts, 30000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [user?.id, user?.role, pathname]);

  /* -------------------- Persist to localStorage (debounced) ------------- */
  const saveTimeout = React.useRef<null | ReturnType<typeof setTimeout>>(null);

  React.useEffect(() => {
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch (err) {
        console.error("Failed to save cart:", err);
      }
    }, DEBOUNCE_MS);

    return () => {
      if (saveTimeout.current) clearTimeout(saveTimeout.current);
    };
  }, [items]);

  /* ----------------------------- Actions -------------------------------- */
  const addItem = React.useCallback(
    (newItem: Omit<CartItem, "quantity">, qty = 1) => {
      if (qty <= 0 || isSupermarketProduct(newItem)) return false;
      setItems((prev) => {
        const existing = prev.find((i) => i.id === newItem.id && i.bulkPriceId === newItem.bulkPriceId);
        if (existing) {
          return prev.map((i) =>
            (i.id === newItem.id && i.bulkPriceId === newItem.bulkPriceId) ? { ...i, quantity: i.quantity + qty } : i,
          );
        }
        return [...prev, { ...newItem, quantity: qty }];
      });
      return true;
    },
    [],
  );

  const removeItem = React.useCallback((id: string, bulkPriceId?: string) => {
    setItems((prev) => prev.filter((i) => !(i.id === id && i.bulkPriceId === bulkPriceId)));
  }, []);

  const updateQuantity = React.useCallback((id: string, qty: number, bulkPriceId?: string) => {
    setItems((prev) =>
      prev.flatMap((i) => {
        if (!(i.id === id && i.bulkPriceId === bulkPriceId)) return i;
        if (qty <= 0) return []; // treat zero/negative as remove
        if (qty === i.quantity) return i;
        return { ...i, quantity: qty };
      }),
    );
  }, []);

  const clearCart = React.useCallback(() => setItems([]), []);

  /* --------------------------- Derived data ----------------------------- */
  const itemCount = React.useMemo(
    () => items.reduce((t, i) => t + i.quantity, 0),
    [items],
  );

  const subtotal = React.useMemo(
    () => items.reduce((t, i) => t + i.price * i.quantity, 0),
    [items],
  );

  /* ----------------------------- Context value -------------------------- */
  const value = React.useMemo<CartContextType>(
    () => ({
      addItem,
      clearCart,
      itemCount,
      items,
      removeItem,
      subtotal,
      updateQuantity,
    }),
    [
      items,
      addItem,
      removeItem,
      updateQuantity,
      clearCart,
      itemCount,
      subtotal,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

/* -------------------------------------------------------------------------- */
/*                                 Hook                                      */
/* -------------------------------------------------------------------------- */

export function useCart(): CartContextType {
  const ctx = React.use(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}
