"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight } from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { AppLogoFallbackImage } from "./AppLogoFallbackImage";
import { appLogoUrl } from "@/data/env";

interface HealthConcernItem {
  name: string;
  images: string[];
  productCount: number;
}

function HealthConcernCard({ concern }: { concern: HealthConcernItem }) {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    if (concern.images.length <= 1) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % concern.images.length);
    }, 2000);

    return () => clearInterval(interval);
  }, [concern.images.length]);

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/35 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -right-10 z-0 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
      />
      <Link
        href={`/store?concern=${encodeURIComponent(concern.name)}`}
        className="relative z-10 flex h-full flex-col"
      >
        <div className="relative aspect-square overflow-hidden bg-white">
          {concern.images.length > 0 ? (
            concern.images.map((img, idx) => (
              <AppLogoFallbackImage
                key={`${concern.name}-${idx}`}
                src={img}
                alt={concern.name}
                fallbackSrc={appLogoUrl}
                className={`absolute inset-0 h-full w-full object-contain p-4 transition-opacity duration-1000 ${
                  idx === currentImageIndex ? "opacity-100" : "opacity-0"
                }`}
              />
            ))
          ) : (
            <AppLogoFallbackImage
              src={appLogoUrl}
              alt={`${concern.name} product image unavailable`}
              className="h-full w-full object-contain p-4"
            />
          )}
        </div>

        <div className="relative z-10 mt-auto border-t border-accent/20 bg-transparent p-4 text-center">
          <div className="truncate text-sm font-bold text-foreground transition-colors group-hover:text-primary">
            {concern.name}
          </div>
          <div className="mt-1 text-xs font-medium text-foreground/75">
            {concern.productCount} Products
          </div>
        </div>
      </Link>
    </div>
  );
}

export function HomeHealthConcernsSection() {
  const [concerns, setConcerns] = useState<HealthConcernItem[]>([]);
  const [loading, setLoading] = useState(true);
  const autoplay = useRef(Autoplay({ delay: 3200, stopOnInteraction: false }));

  useEffect(() => {
    let cancelled = false;
    async function loadConcerns() {
      try {
        const res = await fetch("/api/dbhandler?model=healthConcern&summary=true&limit=24");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          setConcerns(data);
        }
      } catch (err) {
        console.error("Failed to fetch health concerns:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadConcerns();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      aria-label="Shop by Health Concerns"
      className="relative overflow-hidden bg-background py-10 md:py-14"
    >
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
            Shop by Health Concerns
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground md:text-base">
            Quickly find medicines and wellness care tailored to how you feel
          </p>
          <Link
            href="/store"
            className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            <span>Browse all</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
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
        ) : concerns.length > 0 ? (
          <Carousel
            opts={{ align: "start", loop: true }}
            plugins={[autoplay.current]}
            className="relative w-full"
          >
            <CarouselContent className="-ml-4 py-2">
              {concerns.map((concern) => (
                <CarouselItem
                  key={concern.name}
                  className="basis-1/2 pl-4 sm:basis-1/3 md:basis-1/4 lg:basis-1/6"
                >
                  <HealthConcernCard concern={concern} />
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

export default HomeHealthConcernsSection;
