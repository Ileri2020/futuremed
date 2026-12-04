"use client";

import React, { useRef } from "react";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight, PackageCheck } from "lucide-react";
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
import { Button } from "@/components/ui/button";

interface HealthPackItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  image: string;
  href: string;
  ctaLabel: string;
}

const HEALTH_PACKS: HealthPackItem[] = [
  {
    id: "family-wellness",
    tag: "Family Care",
    title: "Family Wellness & Immunity Pack",
    description:
      "Daily multivitamins, vitamin C, and household preventive essentials curated to support everyday family health.",
    image: "/pharmacy-family.svg",
    href: "/store?query=Vitamin",
    ctaLabel: "Explore Family Pack",
  },
  {
    id: "bp-heart-monitoring",
    tag: "Home Monitoring",
    title: "Blood Pressure & Heart Care Pack",
    description:
      "Reliable digital monitoring devices and daily cardiovascular wellness support designed for accurate readings at home.",
    image: "/blood-pressure-check.svg",
    href: "/store?query=Monitor",
    ctaLabel: "Shop Monitoring Pack",
  },
  {
    id: "pharmacist-care",
    tag: "Guided Refills",
    title: "Prescription & Chronic Care Pack",
    description:
      "Convenient monthly wellness refills and pharmacist-reviewed care supplies tailored to ongoing health routines.",
    image: "/pharmacy-tablet.svg",
    href: "/store",
    ctaLabel: "Browse Care Pack",
  },
  {
    id: "vitals-recovery",
    tag: "First Aid & Vitals",
    title: "Home Vitals & First-Aid Pack",
    description:
      "Thermometers, antiseptic wound care, and essential recovery supplies bundled so your home stays prepared.",
    image: "/vitals-consultation.svg",
    href: "/store?query=Bandage",
    ctaLabel: "View Vitals Pack",
  },
];

export function HealthPacksCarousel() {
  const autoplay = useRef(Autoplay({ delay: 4000, stopOnInteraction: false }));

  return (
    <section aria-label="Health Packs" className="bg-muted/30 py-10 md:py-16">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="text-left">
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground border border-mint-border">
              <PackageCheck className="h-3.5 w-3.5 text-primary" />
              <span>Curated Bundles</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
              Health Packs
            </h2>
            <p className="mt-1.5 text-sm text-muted-foreground md:text-base">
              Targeted health bundles paired by our pharmacy team for home and family care
            </p>
          </div>

          <Link
            href="/store"
            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
          >
            <span>Shop all packs</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <Carousel
          opts={{ align: "start", loop: true }}
          plugins={[autoplay.current]}
          className="relative w-full"
        >
          <CarouselContent>
            {HEALTH_PACKS.map((pack) => (
              <CarouselItem key={pack.id} className="basis-full">
                <Card className="flex h-60vh w-full flex-col overflow-hidden rounded-2xl border border-mint-border bg-card shadow-sm">
                  {/* Top Image */}
                  <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden border-b border-mint-border bg-mint/40 p-4 md:p-6">
                    <img
                      src={pack.image}
                      alt={pack.title}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  {/* Bottom Content */}
                  <div className="shrink-0 bg-card">
                    <CardHeader className="p-4 pb-1.5 md:p-6 md:pb-2">
                      <span className="w-fit rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {pack.tag}
                      </span>
                      <CardTitle className="pt-1 text-lg font-bold text-foreground md:text-2xl">
                        {pack.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="px-4 py-0 md:px-6">
                      <CardDescription className="line-clamp-2 text-xs text-muted-foreground md:text-sm">
                        {pack.description}
                      </CardDescription>
                    </CardContent>
                    <CardFooter className="p-4 pt-3 md:p-6 md:pt-4">
                      <Link href={pack.href}>
                        <Button className="gap-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90">
                          <span>{pack.ctaLabel}</span>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </Link>
                    </CardFooter>
                  </div>
                </Card>
              </CarouselItem>
            ))}
          </CarouselContent>
          <div className="hidden md:block">
            <CarouselPrevious className="-left-4 bg-background/80 backdrop-blur-sm" />
            <CarouselNext className="-right-4 bg-background/80 backdrop-blur-sm" />
          </div>
        </Carousel>
      </div>
    </section>
  );
}

export default HealthPacksCarousel;
