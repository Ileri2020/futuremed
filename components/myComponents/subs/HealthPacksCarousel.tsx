"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight, HeartPulse, PackageCheck, ShoppingCart, Tag } from "lucide-react";
import { toast } from "sonner";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppContext } from "@/hooks/useAppContext";
import { useCart } from "@/hooks/use-cart";
import { formatPrice, getProductPrice, type ProductWithStock } from "@/lib/stock-pricing";

interface PackProduct extends ProductWithStock {
  images?: string[];
  category?: { id?: string; name?: string } | null;
}

interface HealthPackRecord {
  id: string;
  name: string;
  description: string;
  image?: string | null;
  discount: number;
  categoryTag: string;
  products: PackProduct[];
}

function HealthPackCard({
  pack,
  role,
  onAddPack,
}: {
  pack: HealthPackRecord;
  role?: string;
  onAddPack: (pack: HealthPackRecord) => void;
}) {
  const resolvedImage =
    pack.image ||
    pack.products?.find((p) => Array.isArray(p.images) && p.images[0])?.images?.[0] ||
    "/logo.png";

  const originalTotal = (pack.products || []).reduce(
    (sum, p) => sum + (getProductPrice(p, role) || Number(p.price || 0)),
    0
  );
  const discountPct = Number(pack.discount || 0);
  const discountedTotal =
    discountPct > 0 ? originalTotal * (1 - discountPct / 100) : originalTotal;

  return (
    <Card className="relative flex h-60vh w-full flex-col overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 shadow-md shadow-accent/40 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/55">
      {/* Soft accent glow behind pack visual */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -top-10 z-0 h-44 w-44 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 z-0 h-36 w-36 rounded-full bg-gradient-to-br from-accent/10 via-accent/25 to-accent/50 blur-3xl"
      />

      {/* Top Image (falls back to first product image if pack has no explicit image) */}
      <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center overflow-hidden border-b border-accent/15 bg-white p-4">
        <img
          src={resolvedImage}
          alt={pack.name}
          className="h-full w-full object-contain"
        />

        {/* Discount Mark indicating cheaper bundle pricing */}
        {discountPct > 0 && (
          <div className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-accent-yellow px-2.5 py-1 text-xs font-bold text-foreground shadow-sm">
            <Tag className="h-3 w-3" />
            <span>Save {discountPct}%</span>
          </div>
        )}

        <div className="absolute right-3 top-3 rounded-full border border-mint-border bg-background/95 px-2.5 py-0.5 text-xs font-semibold text-foreground">
          {pack.products.length} items
        </div>
      </div>

      {/* Bottom Content */}
      <div className="relative z-10 flex shrink-0 flex-col bg-transparent">
        <CardHeader className="p-4 pb-1.5">
          <span className="w-fit rounded-full bg-primary/15 px-2.5 py-0.5 text-xs font-semibold text-primary">
            {pack.categoryTag}
          </span>
          <CardTitle className="line-clamp-1 pt-1 text-base font-bold text-foreground md:text-lg">
            {pack.name}
          </CardTitle>
        </CardHeader>

        <CardContent className="space-y-2 px-4 py-0">
          <CardDescription className="line-clamp-2 text-xs text-foreground/75">
            {pack.description}
          </CardDescription>

          {originalTotal > 0 && (
            <div className="flex items-baseline gap-2 pt-0.5">
              <span className="text-base font-bold text-primary">
                ₦{formatPrice(discountedTotal)}
              </span>
              {discountPct > 0 && (
                <span className="text-xs text-muted-foreground line-through">
                  ₦{formatPrice(originalTotal)}
                </span>
              )}
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center gap-2 p-4 pt-3">
          <Button
            type="button"
            size="sm"
            onClick={() => onAddPack(pack)}
            className="flex-1 gap-1.5 rounded-xl bg-primary text-xs font-semibold text-primary-foreground shadow-sm hover:bg-primary/90"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span>Add Pack</span>
          </Button>

          <Dialog>
            <DialogTrigger asChild>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="rounded-xl border-accent/25 bg-background/80 text-xs font-semibold hover:bg-mint"
              >
                View Items
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto rounded-2xl sm:max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between gap-2 pr-6">
                  <span>{pack.name}</span>
                  {discountPct > 0 && (
                    <span className="rounded-full bg-accent-yellow px-2.5 py-0.5 text-xs font-bold text-foreground">
                      Save {discountPct}%
                    </span>
                  )}
                </DialogTitle>
              </DialogHeader>
              <p className="text-sm text-muted-foreground">{pack.description}</p>
              <div className="divide-y divide-border rounded-xl border border-border">
                {pack.products.map((item) => {
                  const unitPrice = getProductPrice(item, role) || Number(item.price || 0);
                  return (
                    <Link
                      key={item.id}
                      href={`/products/${item.id}`}
                      className="flex items-center gap-3 p-3 transition-colors hover:bg-secondary/50"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white border border-border">
                        {item.images?.[0] ? (
                          <img
                            src={item.images[0]}
                            alt={item.name}
                            className="h-full w-full object-contain p-1"
                          />
                        ) : (
                          <HeartPulse className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-foreground">
                          {item.name}
                        </p>
                        {item.category?.name && (
                          <p className="truncate text-xs text-muted-foreground">
                            {item.category.name}
                          </p>
                        )}
                      </div>
                      {unitPrice > 0 && (
                        <span className="shrink-0 text-xs font-semibold text-primary">
                          ₦{formatPrice(unitPrice)}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
              <Button
                type="button"
                onClick={() => onAddPack(pack)}
                className="w-full gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
              >
                <ShoppingCart className="h-4 w-4" />
                <span>Add All {pack.products.length} Items (Save {discountPct}%)</span>
              </Button>
            </DialogContent>
          </Dialog>
        </CardFooter>
      </div>
    </Card>
  );
}

export function HealthPacksCarousel() {
  const { user } = useAppContext();
  const { addItem } = useCart();
  const [packs, setPacks] = useState<HealthPackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const autoplay = useRef(Autoplay({ delay: 4000, stopOnInteraction: false }));

  useEffect(() => {
    let cancelled = false;
    async function loadPacks() {
      try {
        const res = await fetch("/api/dbhandler?model=healthPack&limit=20");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          setPacks(data);
        }
      } catch (err) {
        console.error("Failed to fetch health packs:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadPacks();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleAddPack = (pack: HealthPackRecord) => {
    if (!pack.products || pack.products.length === 0) return;
    const multiplier = pack.discount > 0 ? 1 - pack.discount / 100 : 1;

    for (const product of pack.products) {
      addItem(
        {
          id: product.id,
          name: product.name,
          price: Math.max(1, Number(product.price || 0) * multiplier),
          images: product.images,
          category: product.category?.name || pack.categoryTag,
        },
        1
      );
    }

    toast.success(`${pack.name} (${pack.products.length} products) added to cart!`);
  };

  return (
    <section aria-label="Health Packs" className="relative overflow-hidden bg-muted/30 py-10 md:py-16">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-mint-border bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground shadow-sm">
            <PackageCheck className="h-3.5 w-3.5 text-primary" />
            <span>Bundle &amp; Save</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Health Packs
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground md:text-base">
            Curated multi-product pharmacy packs at discounted bundle prices
          </p>
          <Link
            href="/store"
            className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            <span>Shop all packs</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {[...Array(4)].map((_, i) => (
              <Skeleton key={i} className="h-60vh w-full rounded-2xl" />
            ))}
          </div>
        ) : packs.length > 0 ? (
          <Carousel
            opts={{ align: "start", loop: true }}
            plugins={[autoplay.current]}
            className="relative w-full"
          >
            <CarouselContent className="-ml-4 py-2">
              {packs.map((pack) => (
                <CarouselItem
                  key={pack.id}
                  className="basis-full pl-4 md:basis-1/3 lg:basis-1/4"
                >
                  <HealthPackCard
                    pack={pack}
                    role={user?.role}
                    onAddPack={handleAddPack}
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
            <div className="hidden md:block">
              <CarouselPrevious className="-left-4 bg-background/80 backdrop-blur-sm" />
              <CarouselNext className="-right-4 bg-background/80 backdrop-blur-sm" />
            </div>
          </Carousel>
        ) : null}
      </div>
    </section>
  );
}

export default HealthPacksCarousel;
