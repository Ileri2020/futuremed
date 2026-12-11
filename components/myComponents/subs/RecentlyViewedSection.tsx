"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  EyeOff,
  History,
  ShoppingCart,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppContext } from "@/hooks/useAppContext";
import { useCart } from "@/hooks/use-cart";
import {
  clearRecentlyViewedProducts,
  getHistoryConsent,
  getRecentlyViewedProductIds,
  registerVisitAndCheckReturning,
  setHistoryConsent,
  type HistoryConsentState,
} from "@/lib/browsing-history";
import { formatPrice, getProductPrice, type ProductWithStock } from "@/lib/stock-pricing";
import { cn } from "@/lib/utils";
import { AppLogoFallbackImage } from "./AppLogoFallbackImage";
import { appLogoUrl } from "@/data/env";

type FeedSource = "viewed" | "purchased" | "arrival";

interface FeedProduct extends ProductWithStock {
  images?: string[];
  categoryId?: string;
  categoryName?: string;
  brandName?: string;
  source: FeedSource;
}

const SOURCE_BADGE_LABEL: Record<FeedSource, string> = {
  viewed: "Viewed",
  purchased: "Bought before",
  arrival: "New arrival",
};

function mapApiProduct(p: any, source: FeedSource): FeedProduct {
  return {
    id: p.id,
    name: p.name,
    price: Number(p.price || 0),
    stock: p.stock,
    images: p.images,
    categoryId: p.categoryId || p.category?.id,
    categoryName: p.category?.name,
    brandName: p.brand?.name,
    source,
  };
}

function CompactProductCard({
  product,
  role,
  showSourceBadge,
  onAddToCart,
}: {
  product: FeedProduct;
  role?: string;
  showSourceBadge: boolean;
  onAddToCart: (p: FeedProduct) => void;
}) {
  const displayPrice = getProductPrice(product, role) || 0;

  return (
    <div className="group relative flex h-full w-40 shrink-0 flex-col overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/35 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-8 -right-8 z-0 h-28 w-28 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
      />
      <Link href={`/products/${product.id}`} className="relative z-10 flex flex-1 flex-col">
        <div className="relative flex h-28 w-full items-center justify-center overflow-hidden bg-white p-2">
          <AppLogoFallbackImage
            src={product.images?.[0] || appLogoUrl}
            alt={product.name}
            fallbackSrc={appLogoUrl}
            className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
          />
          {showSourceBadge && (
            <span className="absolute left-2 top-2 rounded-full border border-mint-border bg-mint px-2 py-0.5 text-xs font-medium text-mint-foreground">
              {SOURCE_BADGE_LABEL[product.source]}
            </span>
          )}
        </div>

        <div className="relative z-10 flex flex-1 flex-col gap-1 border-t border-accent/15 bg-transparent p-2.5">
          {product.categoryName && (
            <span className="truncate text-xs text-foreground/70">
              {product.categoryName}
            </span>
          )}
          <h3 className="line-clamp-2 min-h-8 text-xs font-semibold leading-snug text-foreground group-hover:text-accent">
            {product.name}
          </h3>
        </div>
      </Link>

      <div className="relative z-10 flex items-center justify-between gap-1 border-t border-accent/15 bg-transparent px-2.5 py-2">
        <span className="truncate text-sm font-bold text-accent">
          {displayPrice > 0 ? `₦${formatPrice(displayPrice)}` : "Ask price"}
        </span>
        <button
          type="button"
          onClick={() => onAddToCart(product)}
          aria-label={`Add ${product.name} to cart`}
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function RecentlyViewedSection() {
  const { user } = useAppContext();
  const { addItem } = useCart();

  const [mounted, setMounted] = useState(false);
  const [isReturningVisitor, setIsReturningVisitor] = useState(false);
  const [consent, setConsent] = useState<HistoryConsentState>(null);
  const [showPrivacyControls, setShowPrivacyControls] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | FeedSource>("all");

  const [recentlyViewed, setRecentlyViewed] = useState<FeedProduct[]>([]);
  const [purchasedProducts, setPurchasedProducts] = useState<FeedProduct[]>([]);
  const [newArrivals, setNewArrivals] = useState<FeedProduct[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMounted(true);
    setConsent(getHistoryConsent());
    setIsReturningVisitor(registerVisitAndCheckReturning());
  }, []);

  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;

    async function loadPersonalizedFeeds() {
      setLoading(true);
      try {
        const storedIds = getRecentlyViewedProductIds();

        // Fetch recently viewed products by stored IDs (up to 50) + newest products in parallel
        const viewedPromise =
          storedIds.length > 0
            ? fetch(
                `/api/dbhandler?model=product&ids=${encodeURIComponent(storedIds.join(","))}&card=true&limit=50`
              ).then((res) => (res.ok ? res.json() : []))
            : Promise.resolve([]);

        const arrivalsPromise = fetch(
          "/api/dbhandler?model=product&card=true&limit=16"
        ).then((res) => (res.ok ? res.json() : []));

        const [viewedRaw, arrivalRaw] = await Promise.all([viewedPromise, arrivalsPromise]);

        // Reorder viewed items to strictly preserve localStorage recency order (latest first)
        const viewedById = new Map<string, any>();
        if (Array.isArray(viewedRaw)) {
          viewedRaw.forEach((p: any) => {
            if (p?.id) viewedById.set(p.id, p);
          });
        }
        const orderedViewed: FeedProduct[] = storedIds
          .map((id) => viewedById.get(id))
          .filter(Boolean)
          .map((p) => mapApiProduct(p, "viewed"));

        const arrivalItems: FeedProduct[] = Array.isArray(arrivalRaw)
          ? arrivalRaw
              .filter((p: any) => p?.id && p.price > 0)
              .map((p: any) => mapApiProduct(p, "arrival"))
          : [];

        // Fetch previously purchased products for authenticated returning customers
        const boughtItems: FeedProduct[] = [];
        if (user?.id && user.id !== "nil") {
          try {
            const cartRes = await fetch(
              `/api/dbhandler?model=cart&userId=${encodeURIComponent(user.id)}&limit=10`
            );
            if (cartRes.ok) {
              const carts = await cartRes.json();
              const seenBought = new Set<string>();
              if (Array.isArray(carts)) {
                carts.forEach((cart: any) => {
                  if (Array.isArray(cart?.products)) {
                    cart.products.forEach((ci: any) => {
                      const prod = ci?.product;
                      if (prod?.id && !seenBought.has(prod.id)) {
                        seenBought.add(prod.id);
                        boughtItems.push(mapApiProduct(prod, "purchased"));
                      }
                    });
                  }
                });
              }
            }
          } catch {
            // Silently ignore if past cart fetch is unavailable
          }
        }

        if (cancelled) return;

        setRecentlyViewed(orderedViewed);
        setPurchasedProducts(boughtItems);
        if (orderedViewed.length > 0 || boughtItems.length > 0) {
          setIsReturningVisitor(true);
        }

        // Prioritize relevant new arrivals matching categories of viewed/purchased items
        const preferredCategoryIds = new Set(
          [...orderedViewed, ...boughtItems]
            .map((p) => p.categoryId)
            .filter(Boolean)
        );
        const sortedArrivals = [...arrivalItems].sort((a, b) => {
          const aMatch = a.categoryId && preferredCategoryIds.has(a.categoryId) ? 1 : 0;
          const bMatch = b.categoryId && preferredCategoryIds.has(b.categoryId) ? 1 : 0;
          return bMatch - aMatch;
        });

        setNewArrivals(sortedArrivals);
      } catch (err) {
        console.error("Failed to load personalized shopping feed:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadPersonalizedFeeds();
    return () => {
      cancelled = true;
    };
  }, [mounted, user?.id]);

  const mergedReturningProducts = useMemo(() => {
    const seen = new Set<string>();
    const combined: FeedProduct[] = [];

    for (const group of [recentlyViewed, purchasedProducts, newArrivals]) {
      for (const item of group) {
        if (!seen.has(item.id)) {
          seen.add(item.id);
          combined.push(item);
        }
      }
    }
    return combined.slice(0, 20);
  }, [recentlyViewed, purchasedProducts, newArrivals]);

  const displayedProducts = useMemo(() => {
    if (!isReturningVisitor) return newArrivals.slice(0, 12);
    if (activeTab === "viewed") return recentlyViewed;
    if (activeTab === "purchased") return purchasedProducts;
    if (activeTab === "arrival") return newArrivals.slice(0, 12);
    return mergedReturningProducts;
  }, [isReturningVisitor, activeTab, recentlyViewed, purchasedProducts, newArrivals, mergedReturningProducts]);

  const handleToggleConsent = (next: "granted" | "declined") => {
    setHistoryConsent(next);
    setConsent(next);
    if (next === "declined") {
      setRecentlyViewed([]);
      if (activeTab === "viewed") setActiveTab("all");
      toast.info("Browsing history saving paused and cleared.");
    } else {
      toast.success("Browsing history saving enabled.");
    }
  };

  const handleClearHistory = () => {
    clearRecentlyViewedProducts();
    setRecentlyViewed([]);
    if (activeTab === "viewed") setActiveTab("all");
    toast.success("Recently viewed history cleared.");
  };

  const handleAddToCart = (product: FeedProduct) => {
    addItem(
      {
        id: product.id,
        name: product.name,
        price: product.price,
        images: product.images,
        category: product.categoryName,
      },
      1
    );
    toast.success(`${product.name} added to cart`);
  };

  if (!mounted) {
    return (
      <section className="bg-background py-8 md:py-12">
        <div className="container mx-auto max-w-7xl px-4">
          <Skeleton className="mb-4 h-7 w-64" />
          <div className="flex gap-3 overflow-hidden">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-52 w-40 shrink-0 rounded-xl" />
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={
        isReturningVisitor
          ? "Continue Where You Left Off"
          : "Discover More Healthcare Essentials"
      }
      className="bg-background py-8 md:py-12"
    >
      <div className="container mx-auto max-w-7xl px-4">
        {/* Header Row (Centered by default) */}
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="space-y-1.5 text-center">
            <div className="inline-flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-accent">
              {isReturningVisitor ? (
                <>
                  <History className="h-3.5 w-3.5" />
                  <span>Personalized For You</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Explore Trusted Care</span>
                </>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
              {isReturningVisitor
                ? "Continue Where You Left Off"
                : "Discover More Healthcare Essentials"}
            </h2>
            <p className="mx-auto max-w-xl text-sm text-muted-foreground">
              {isReturningVisitor
                ? "Pick up your recently viewed items, repeat purchases, and new arrivals matched to your needs."
                : "Start exploring everyday wellness staples, vitamins, and home care products."}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {isReturningVisitor && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowPrivacyControls((prev) => !prev)}
                className="gap-1.5 text-xs"
              >
                {consent === "declined" ? (
                  <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-accent" />
                )}
                <span>Privacy &amp; History</span>
              </Button>
            )}
            <Link
              href="/store"
              className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
            >
              <span>Browse all</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>

        {/* Consent & Privacy Controls Panel (Returning visitors) */}
        {isReturningVisitor && (showPrivacyControls || consent === null) && (
          <div className="mb-4 flex flex-col gap-3 rounded-xl border border-mint-border bg-mint p-3 text-xs text-mint-foreground sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2 sm:items-center">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-accent sm:mt-0" />
              <p>
                {consent === "declined"
                  ? "Browsing history saving is currently paused on this device."
                  : "We save up to 50 recently viewed product IDs locally on this device to personalize your shopping experience."}
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {consent !== "granted" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleToggleConsent("granted")}
                  className="h-8 rounded-lg bg-primary px-3 text-xs text-primary-foreground hover:bg-primary/90"
                >
                  Allow History
                </Button>
              )}
              {consent !== "declined" && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => handleToggleConsent("declined")}
                  className="h-8 rounded-lg bg-background px-3 text-xs"
                >
                  Pause Saving
                </Button>
              )}
              {recentlyViewed.length > 0 && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={handleClearHistory}
                  className="h-8 gap-1 rounded-lg px-2.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear</span>
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Source Filter Pills (Returning visitors) */}
        {isReturningVisitor && (
          <div className="mb-5 flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: "all", label: "All Recommendations", show: true },
                { id: "viewed", label: "Recently Viewed", show: recentlyViewed.length > 0 },
                { id: "purchased", label: "Bought Before", show: purchasedProducts.length > 0 },
                { id: "arrival", label: "Relevant New Arrivals", show: newArrivals.length > 0 },
              ] as const
            )
              .filter((tab) => tab.show)
              .map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    activeTab === tab.id
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-secondary text-secondary-foreground hover:bg-mint"
                  )}
                >
                  {tab.label}
                </button>
              ))}
          </div>
        )}

        {/* Horizontal Carousel (~160px wide cards, 2 partially visible on mobile) */}
        {loading ? (
          <div className="flex gap-3 overflow-hidden py-1">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-52 w-40 shrink-0 rounded-xl" />
            ))}
          </div>
        ) : displayedProducts.length > 0 ? (
          <Carousel
            opts={{ align: "start", dragFree: true }}
            className="relative w-full"
          >
            <CarouselContent className="-ml-3 py-2">
              {displayedProducts.map((product) => (
                <CarouselItem key={`${product.source}-${product.id}`} className="basis-auto pl-3">
                  <CompactProductCard
                    product={product}
                    role={user?.role}
                    showSourceBadge={isReturningVisitor}
                    onAddToCart={handleAddToCart}
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
            <div className="hidden md:block">
              <CarouselPrevious className="-left-4 bg-background/80 backdrop-blur-sm" />
              <CarouselNext className="-right-4 bg-background/80 backdrop-blur-sm" />
            </div>
          </Carousel>
        ) : (
          <div className="rounded-xl border border-border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            Explore our catalog in the{" "}
            <Link href="/store" className="font-semibold text-primary hover:underline">
              Store
            </Link>{" "}
            to discover healthcare essentials.
          </div>
        )}
      </div>
    </section>
  );
}

export default RecentlyViewedSection;
