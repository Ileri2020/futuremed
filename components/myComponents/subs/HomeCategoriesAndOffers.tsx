"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import axios from "axios";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight, Edit3, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { useAppContext } from "@/hooks/useAppContext";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useCart } from "@/hooks/use-cart";
import CategoryForm from "@/prisma/forms/CategoryForm";
import FeaturedProductForm from "@/prisma/forms/FeaturedProductForm";
import { ProductCard } from "./productCard";
import { AppLogoFallbackImage } from "./AppLogoFallbackImage";
import { appLogoUrl } from "@/data/env";
import { isSupermarketCategory } from "@/lib/supermarket";

async function getCategories() {
  const res = await fetch(`/api/dbhandler?model=category`);
  if (!res.ok) return [];
  const categories = await res.json();
  return categories.filter((cat: any) => !isSupermarketCategory(cat.name)).map((cat: any) => {
    const productImages = cat.products?.flatMap((p: any) => p.images || []).filter(Boolean).slice(0, 3) || [];
    const images = productImages.length > 0 ? productImages : [cat.image || appLogoUrl];

    return {
      id: cat.id,
      images,
      name: cat.name,
      description: cat.description || "",
      productCount: cat._count?.products || 0,
    };
  });
}

const CategoryCard = ({
  category,
  isAdmin,
  onRefresh,
}: {
  category: any;
  isAdmin: boolean;
  onRefresh: () => void;
}) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    if (category.images.length > 1) {
      const interval = setInterval(() => {
        setCurrentImageIndex((prev) => (prev + 1) % category.images.length);
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [category.images]);

  const handleDelete = async (e: React.MouseEvent, id: string, name: string) => {
    e.preventDefault();
    if (confirm(`Are you sure you want to delete category "${name}"?`)) {
      try {
        await axios.delete(`/api/dbhandler?model=category&id=${id}`);
        toast.success("Category deleted");
        onRefresh();
      } catch (err) {
        toast.error("Failed to delete category");
      }
    }
  };

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/35 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 z-0 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
      />
      {isAdmin && (
        <div className="absolute right-2 top-2 z-30 flex gap-2">
          <Dialog onOpenChange={(open) => !open && onRefresh()}>
            <DialogTrigger asChild>
              <Button
                size="icon"
                variant="secondary"
                className="h-7 w-7 rounded-full bg-background/80 shadow-sm backdrop-blur-sm"
                onClick={(e) => e.stopPropagation()}
              >
                <Edit3 className="h-3 w-3" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[80vh] max-w-md overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Edit Category: {category.name}</DialogTitle>
              </DialogHeader>
              <CategoryForm initialCategory={category} hideList={true} />
            </DialogContent>
          </Dialog>
          <Button
            size="icon"
            variant="destructive"
            className="h-7 w-7 rounded-full bg-destructive/80 shadow-sm backdrop-blur-sm"
            onClick={(e) => handleDelete(e, category.id, category.name)}
          >
            <Trash2 className="h-3 w-3" />
          </Button>
        </div>
      )}
      <Link
        href={`/store?category=${encodeURIComponent(category.name)}`}
        className="relative z-10 flex h-full flex-col"
      >
        <div className="relative aspect-square overflow-hidden bg-white">
          {category.images.map((img: string, idx: number) => (
            <AppLogoFallbackImage
              key={idx}
              src={img}
              alt={category.name}
              fallbackSrc={appLogoUrl}
              className={`absolute inset-0 h-full w-full object-contain p-4 transition-opacity duration-1000 ${
                idx === currentImageIndex ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
        </div>
        <div className="relative z-10 mt-auto border-t border-accent/20 bg-transparent p-4 text-center">
          <div className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary">
            {category.name}
          </div>
          <div className="mt-1 text-xs font-medium text-foreground/75">
            {category.productCount} Products
          </div>
        </div>
      </Link>
    </div>
  );
};

export function HomeCategoriesSection() {
  const { user } = useAppContext();
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const isAdmin = user?.role === "admin" || user?.role === "staff";
  const autoplay1 = useRef(Autoplay({ delay: 3000, stopOnInteraction: false }));
  const autoplay2 = useRef(Autoplay({ delay: 3000, stopOnInteraction: false }));

  const fetchCategories = async () => {
    setLoading(true);
    const cats = await getCategories();
    const activeCats = isAdmin ? cats : cats.filter((c: any) => c.productCount > 0);
    setCategories(activeCats);
    setLoading(false);
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const carouselCategories = categories.slice(0, 20);
  const midPoint = Math.ceil(carouselCategories.length / 2);
  const topRow = carouselCategories.slice(0, midPoint);
  const bottomRow = carouselCategories.slice(midPoint);

  return (
    <section className="relative overflow-hidden bg-muted/30 py-10 md:py-14">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Shop by Categories
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground md:text-base">
            Discover our extensive range of health and wellness collections
          </p>
          {isAdmin && (
            <Dialog onOpenChange={(open) => !open && fetchCategories()}>
              <DialogTrigger asChild>
                <Button className="mt-2 gap-2 bg-primary hover:bg-primary/90">
                  <Plus className="h-4 w-4" />
                  Add Category
                </Button>
              </DialogTrigger>
              <DialogContent className="max-h-[80vh] max-w-md overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Category</DialogTitle>
                </DialogHeader>
                <CategoryForm />
              </DialogContent>
            </Dialog>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-4 lg:grid-cols-6">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="space-y-4">
                <Skeleton className="aspect-square w-full rounded-2xl" />
                <div className="space-y-2">
                  <Skeleton className="mx-auto h-4 w-2/3" />
                  <Skeleton className="mx-auto h-4 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : showAll ? (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
            {categories.map((category) => (
              <CategoryCard
                key={category.id}
                category={category}
                isAdmin={isAdmin}
                onRefresh={fetchCategories}
              />
            ))}
          </div>
        ) : (
          <>
            <div className="space-y-6">
              <Carousel
                opts={{ align: "start", loop: true }}
                plugins={[autoplay1.current]}
                className="w-full"
              >
                <CarouselContent className="-ml-4 py-2">
                  {topRow.map((category) => (
                    <CarouselItem
                      key={category.id}
                      className="basis-1/2 pl-4 sm:basis-1/3 md:basis-1/4 lg:basis-1/6"
                    >
                      <CategoryCard
                        category={category}
                        isAdmin={isAdmin}
                        onRefresh={fetchCategories}
                      />
                    </CarouselItem>
                  ))}
                </CarouselContent>
              </Carousel>

              {bottomRow.length > 0 && (
                <Carousel
                  opts={{ align: "start", loop: true }}
                  plugins={[autoplay2.current]}
                  className="w-full"
                >
                  <CarouselContent className="-ml-4 py-2">
                    {bottomRow.map((category) => (
                      <CarouselItem
                        key={category.id}
                        className="basis-1/2 pl-4 sm:basis-1/3 md:basis-1/4 lg:basis-1/6"
                      >
                        <CategoryCard
                          category={category}
                          isAdmin={isAdmin}
                          onRefresh={fetchCategories}
                        />
                      </CarouselItem>
                    ))}
                  </CarouselContent>
                </Carousel>
              )}
            </div>

            {categories.length > 20 && (
              <div className="mt-8 flex justify-center">
                <Button variant="outline" onClick={() => setShowAll(true)}>
                  See All Categories
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

export function HomeOffersSection() {
  const [offers, setOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const isAdmin = useIsAdmin();
  const { addItem } = useCart();
  const plugin = useRef(Autoplay({ delay: 3200, stopOnInteraction: false }));

  async function fetchOffers() {
    try {
      const featRes = await fetch("/api/dbhandler?model=featuredProduct&minimal=true&limit=15");
      const featData = await featRes.json();
      const mappedFeatured = Array.isArray(featData)
        ? featData
            .filter((item: any) => item?.product)
            .map((item: any) => ({
              ...item.product,
              categoryName: item.product.category?.name || "Featured Offer",
            }))
        : [];

      let featuredCategories: any[] = [];
      try {
        const categoryRes = await fetch("/api/dbhandler?model=category&limit=500");
        const categoryData = await categoryRes.json();
        const categories = Array.isArray(categoryData) ? categoryData : [];
        const productCategories = [
          categories.find((category: any) => /wine/i.test(category.name || "")),
          categories.find((category: any) => /skin[\s-]*care|skincare/i.test(category.name || "")),
        ].filter((category: any) => category?.id);
        const categoryProducts = await Promise.all(productCategories.map(async (category: any) => {
          const response = await fetch(
            `/api/dbhandler?model=product&categoryId=${encodeURIComponent(category.id)}&requirePrice=true&requireImages=true&minimal=true&limit=1`
          );
          const products = await response.json();
          return Array.isArray(products) ? products[0] : null;
        }));
        featuredCategories = categoryProducts
          .filter((product: any) => product?.id && Number(product.price) > 0)
          .map((product: any) => ({
            ...product,
            categoryName: product.category?.name || "Featured Offer",
          }));
      } catch (error) {
        console.error("Failed to load wine and skincare featured products", error);
      }

      let baseOffers = mappedFeatured;
      if (baseOffers.length === 0) {
        const fallbackRes = await fetch("/api/dbhandler?model=product&minimal=true&limit=12");
        const fallbackData = await fallbackRes.json();
        baseOffers = Array.isArray(fallbackData)
          ? fallbackData.map((p: any) => ({
              ...p,
              categoryName: p.category?.name || "Featured Offer",
            }))
          : [];
      }
      const featuredIds = new Set(featuredCategories.map((product) => product.id));
      setOffers([
        ...featuredCategories,
        ...baseOffers.filter((product) => !featuredIds.has(product.id)),
      ].slice(0, 15));
    } catch (err) {
      console.error("Failed to fetch offers", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchOffers();
  }, []);

  const handleAddToCart = (product: any) => {
    if (!addItem(product, 1)) {
      toast.error("Supermarket products are temporarily unavailable.");
      return;
    }
    toast.success(`${product.name} added to cart`);
  };

  return (
    <section className="relative overflow-hidden bg-background py-10 md:py-16">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Offers
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground md:text-base">
            Curated pharmacy essentials and special offers available right now
          </p>
          <Link
            href="/store?featured=true"
            className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            <span>View All</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-6 md:grid-cols-3 lg:grid-cols-5">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="space-y-4">
                <Skeleton className="aspect-square w-full rounded-2xl" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <Carousel
              opts={{ align: "start", loop: true }}
              plugins={[plugin.current]}
              className="relative w-full"
            >
              <CarouselContent className="-ml-4 py-2">
                {offers.map((product) => (
                  <CarouselItem
                    key={product.id}
                    className="basis-1/2 pb-2 pl-4 pt-2 md:basis-1/3 lg:basis-1/5"
                  >
                    <ProductCard
                      className="w-full"
                      cardClassName="rounded-2xl border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/35 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50"
                      showAmbientGlow={true}
                      variant="default"
                      orientation="vertical"
                      product={{
                        ...product,
                        inStock: true,
                        originalPrice: Number(product.price) * 1.2,
                        rating: 5,
                        categoryName: product.categoryName || product.category?.name || "Pharmacy",
                      }}
                      onAddToCart={() => handleAddToCart(product)}
                    />
                  </CarouselItem>
                ))}
              </CarouselContent>
              <div className="hidden md:block">
                <CarouselPrevious className="-left-4 bg-background/80 backdrop-blur-sm" />
                <CarouselNext className="-right-4 bg-background/80 backdrop-blur-sm" />
              </div>
            </Carousel>

            {isAdmin && (
              <div className="mt-8 flex justify-center">
                <Dialog onOpenChange={(open) => !open && fetchOffers()}>
                  <DialogTrigger asChild>
                    <Button className="gap-2 bg-accent hover:bg-accent/90">
                      <Plus className="h-4 w-4" />
                      Manage Offers
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="max-w-md">
                    <DialogHeader>
                      <DialogTitle>Offers &amp; Featured Products Manager</DialogTitle>
                    </DialogHeader>
                    <FeaturedProductForm hideList={true} />
                  </DialogContent>
                </Dialog>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
