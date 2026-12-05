"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import { ArrowRight, Lightbulb, MessageCircle, ShieldAlert } from "lucide-react";
import {
  Card,
  CardContent,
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
import { Skeleton } from "@/components/ui/skeleton";

interface DoYouKnowItem {
  id: string;
  title: string;
  fact: string;
  advice?: string;
  categoryTag: string;
}

export function DoYouKnowSection() {
  const [items, setItems] = useState<DoYouKnowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const autoplay = useRef(Autoplay({ delay: 4500, stopOnInteraction: false }));

  useEffect(() => {
    let cancelled = false;
    async function loadFacts() {
      try {
        const res = await fetch("/api/dbhandler?model=doYouKnow&limit=12");
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data)) {
          setItems(data);
        }
      } catch (err) {
        console.error("Failed to fetch Do You Know items:", err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadFacts();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      aria-label="Do You Know pharmacy health facts"
      className="relative overflow-hidden bg-background py-10 md:py-14"
    >
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-mint-border bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground shadow-sm">
            <Lightbulb className="h-3.5 w-3.5 text-primary" />
            <span>Pharmacist Insights</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-accent-yellow animate-pulse md:text-3xl">
            Do You Know?
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground md:text-base">
            Essential pharmacist tips to help you use medicines safely and get better results
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-72 w-full rounded-2xl" />
            ))}
          </div>
        ) : items.length > 0 ? (
          <Carousel
            opts={{ align: "start", loop: true }}
            plugins={[autoplay.current]}
            className="relative w-full"
          >
            <CarouselContent className="-ml-4 py-2">
              {items.map((item) => (
                <CarouselItem
                  key={item.id}
                  className="basis-full pl-4 sm:basis-1/2 lg:basis-1/3"
                >
                  <Card className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/35 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-10 -right-10 z-0 h-36 w-36 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
                    />

                    <CardHeader className="relative z-10 p-5 pb-2">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-accent-yellow px-2.5 py-0.5 text-xs font-bold text-foreground shadow-sm">
                          {item.categoryTag}
                        </span>
                        <div className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/20 bg-background/80 text-primary">
                          <Lightbulb className="h-6 w-6 font-semibold text-accent-yellow bg-accent-yellow/30 bg-blend-color-burn rounded-full animate-pulse" />
                        </div>
                      </div>
                      <CardTitle className="text-2xl font-bold leading-snug text-foreground md:text-lg">
                        {item.title}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="relative z-10 flex flex-1 flex-col gap-3 px-5 py-2">
                      <p className=" leading-relaxed text-foreground/80 sm:text-sm">
                        {item.fact}
                      </p>

                      {item.advice && (
                        <div className="mt-auto rounded-xl border border-mint-border bg-mint/85 p-3 text-xs leading-relaxed text-mint-foreground">
                          <div className="mb-1 flex items-center gap-1.5 font-semibold text-primary">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                            <span>Pharmacist Advice</span>
                          </div>
                          <p>{item.advice}</p>
                        </div>
                      )}
                    </CardContent>

                    <CardFooter className="relative z-10 border-t border-accent/15 px-5 py-3">
                      <Link
                        href="/pharmacist"
                        className="inline-flex w-full items-center justify-between text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Ask a Pharmacist</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </CardFooter>
                  </Card>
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

export default DoYouKnowSection;
