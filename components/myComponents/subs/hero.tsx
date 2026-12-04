"use client";

import { useIsAdmin } from "@/hooks/useIsAdmin";
import { Button } from "@/components/ui/button";
import { Phone, MessageCircle, Clock, ShieldCheck, HeartPulse, Search, Camera, ArrowRight, ArrowLeft, Pill, Activity, Sparkles, Cross, Loader2 } from "lucide-react";
import Link from "next/link";
import React, { useState, useEffect, useRef } from "react";
import axios from "axios";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { formatPrice, getProductPrice, type ProductWithStock } from "@/lib/stock-pricing";
import { name } from "@/data/env";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import landingimg from '@/public/pharmacist.png'
import { RiseAndFadeText } from "./textctrl";
import { GlobalSearch, SpecialOrderForm } from "./index";
import { SnapPrescription } from "./SnapPrescription";
import { FlaskConical } from "lucide-react";
import { useAppContext } from "@/hooks/useAppContext";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const Hero = () => {
  const { user } = useAppContext();
  const thingsToDo = [
    "Order authentic medications online",
    "Consult with expert pharmacists",
    "Track your medical supplies delivery",
    "Access wholesale healthcare products",
    "Read the latest clinical insights",
    "Manage your prescriptions easily",
    "NAFDAC Approved Pharmacy Products",
    "24/7 Professional Health Support",
    "Direct Supply for Wholesalers",
    "Verified Medical Research & News"
  ];

  return (
    <div className="relative bg-background">
      {/* Background Decor */}
      <div className="absolute inset-0 bg-grid-black/[0.02] bg-[length:20px_20px]" />
      <div className="absolute top-0 right-0 -tr-y-1/2 w-1/3 h-1/2 bg-primary/5 blur-3xl rounded-full" />
      
      <div className="relative z-10 container mx-auto max-w-7xl px-4 py-8 md:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          
          {/* Left Column: Text & Search */}
          <div className="flex flex-col space-y-8 animate-in fade-in slide-in-from-left duration-700">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-sm font-medium">
                <ShieldCheck className="w-4 h-4" />
                NAFDAC Approved Pharmacy
              </div>
              
              <RiseAndFadeText 
                texts={thingsToDo}
                className="text-xl md:text-2xl font-bold text-accent italic h-8 overflow-hidden" 
              />

              <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-foreground leading-[1.1]">
                With a click, get your <br />
                <span className="text-accent text-5xl md:text-6xl font-black underline decoration-accent/30">Premium Medical Supplies</span>
              </h1>
              
              <p className="text-lg text-muted-foreground max-w-xl">
                Order authentic medications, pharmaceutical products, and medical equipment at the lowest prices, delivered to your doorstep.
              </p>
            </div>

            {/* Instant Search Bar (OneHealth Replication) */}
            <div className="relative w-full max-w-lg">
                <GlobalSearch 
                  placeholder="Search for medications, brands or ingredients..." 
                  className="h-14"
                />
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap gap-4">
              <Link href="/store">
                <Button size="lg" className="h-14 px-8 rounded-xl text-lg bg-accent hover:bg-accent/90">
                  Shop All Meds
                </Button>
              </Link>

              <SnapPrescription>
                <Button size="lg" variant="outline" className="h-14 px-8 rounded-xl text-lg gap-2 border-2 border-accent text-accent hover:bg-accent hover:text-white transition-all">
                  <Camera className="w-5 h-5" />
                  Snap or List Prescription
                </Button>
              </SnapPrescription>
              {user?.email !== "nil" ? (
                <Link href="/contact">
                  <Button size="lg" variant="outline" className="h-14 px-8 rounded-xl text-lg gap-2 border-2">
                    <MessageCircle className="w-5 h-5 text-primary" />
                    Speak to the Pharmacist
                  </Button>
                </Link>
              ) : (
                <Dialog>
                  <DialogTrigger asChild>
                    <Button size="lg" variant="outline" className="h-14 px-8 rounded-xl text-lg gap-2 border-2">
                      <MessageCircle className="w-5 h-5 text-primary" />
                      Speak to the Pharmacist
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md rounded-2xl">
                    <DialogHeader>
                      <DialogTitle className="text-2xl font-bold">Login Required</DialogTitle>
                    </DialogHeader>
                    <div className="flex flex-col items-center justify-center py-6 text-center">
                       <MessageCircle className="h-16 w-16 text-primary mb-4 opacity-50" />
                       <p className="text-muted-foreground mb-6">You need to log in to chat directly with our expert pharmacists.</p>
                       <Link href="/account" className="w-full">
                         <Button size="lg" className="rounded-xl w-full text-lg h-14">Sign In to Continue</Button>
                       </Link>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
              <SpecialOrderForm>
                <Button size="lg" variant="secondary" className="h-14 px-8 rounded-xl text-lg gap-2 bg-amber-500/10 text-amber-600 hover:bg-amber-500 hover:text-white border-2 border-amber-500/20 group transition-all">
                  <FlaskConical className="w-5 h-5 group-hover:animate-bounce" />
                  Order Scarce / Special Meds
                </Button>
              </SpecialOrderForm>
            </div>

            {/* Value Badges */}
            <div className="flex flex-wrap gap-6 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Clock className="w-5 h-5 text-primary" />
                <span>Doorstep Delivery (1-4 hrs)</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <HeartPulse className="w-5 h-5 text-primary" />
                <Link href="/contact" className="hover:text-primary transition-colors">Talk to a Pharmacist</Link>
              </div>
            </div>
          </div>

          {/* Right Column: Visuals */}
          <div className="relative hidden lg:block animate-in fade-in slide-in-from-right duration-700">
            <div className="relative aspect-square w-full max-w-lg mx-auto overflow-hidden rounded-3xl border-8 border-background shadow-2xl rotate-2 hover:rotate-0 transition-transform duration-500">
               <img
                src={landingimg.src}
                alt="Expert Pharmacist"
                className="w-full h-full object-cover scale-110 hover:scale-100 transition-transform duration-700"
              />
            </div>
            
            {/* Float Cards */}
            <div className="absolute -bottom-6 -left-6 bg-card p-4 rounded-2xl shadow-xl border animate-bounce-slow">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                  <ShieldCheck className="w-6 h-6 text-green-600" />
                </div>
                <div>
                  <div className="text-xs text-muted-foreground font-medium">Quality Guaranteed</div>
                  <div className="text-sm font-bold">100% Authentic</div>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>

      {/* Quick Action Floating Widget */}
      <div className="fixed left-6 bottom-24 z-50 flex flex-col gap-2">
        <a href="tel:+2348188762448" className="bg-primary text-white p-3 rounded-full shadow-2xl hover:scale-110 transition-transform flex items-center gap-2 group">
          <Phone className="w-6 h-6" />
          <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 font-medium whitespace-nowrap">Call to Order</span>
        </a>
      </div>

    </div>
  );
};

interface ConciergeProduct extends ProductWithStock {
  images?: string[];
  brand?: { name?: string } | null;
  category?: { name?: string } | null;
}

interface ConciergeCategory {
  id: string;
  label: string;
  searchQuery: string;
  summary: string;
  education: string;
  quickTopics: string[];
  icon: "vitamins" | "devices" | "personal" | "firstaid";
}

const CONCIERGE_CATEGORIES: ConciergeCategory[] = [
  {
    id: "vitamins",
    label: "Vitamins",
    searchQuery: "Vitamin",
    summary: "Daily nutrition, immunity, bone & energy support",
    education:
      "General wellness supplements complement balanced meals. Check labels for daily recommended intake and consult a pharmacist if you take regular medications.",
    quickTopics: ["Vitamin C", "Multivitamin", "Vitamin D", "Zinc"],
    icon: "vitamins",
  },
  {
    id: "devices",
    label: "Medical devices",
    searchQuery: "Monitor",
    summary: "Blood pressure monitors, thermometers & home checks",
    education:
      "Home monitoring devices help you track readings consistently over time. Follow cuff sizing or placement instructions on the packaging for accurate tracking.",
    quickTopics: ["Blood Pressure", "Thermometer", "Glucometer", "Oximeter"],
    icon: "devices",
  },
  {
    id: "personal",
    label: "Personal care",
    searchQuery: "Care",
    summary: "Gentle skincare, oral hygiene & daily wellness",
    education:
      "Look for fragrance-free or dermatologist-tested options if you have sensitive skin. Daily hygiene essentials support comfort without harsh irritants.",
    quickTopics: ["Moisturizer", "Oral Care", "Sanitizer", "Sunscreen"],
    icon: "personal",
  },
  {
    id: "firstaid",
    label: "First aid",
    searchQuery: "Bandage",
    summary: "Wound care, antiseptics & home emergency kits",
    education:
      "Keep minor cuts clean with gentle antiseptic solutions and breathable sterile dressings. Seek medical care promptly for deep wounds or signs of infection.",
    quickTopics: ["Bandage", "Antiseptic", "Gauze", "Plaster"],
    icon: "firstaid",
  },
];

function ConciergeCategoryIcon({ kind }: { kind: ConciergeCategory["icon"] }) {
  if (kind === "vitamins") return <Pill className="h-5 w-5 text-primary" />;
  if (kind === "devices") return <Activity className="h-5 w-5 text-primary" />;
  if (kind === "personal") return <Sparkles className="h-5 w-5 text-primary" />;
  return <Cross className="h-5 w-5 text-primary" />;
}

const ROTATING_NEEDS = [
  "Everyday wellness",
  "Home health",
  "Personal care",
  "First aid",
] as const;

export const HeroBannerSection = () => {
  const { user } = useAppContext();
  const brandWord = name.split(" ")[0] || name;
  const hasMedSuffix = brandWord.toLowerCase().endsWith("med") && brandWord.length > 3;
  const brandLead = hasMedSuffix ? brandWord.slice(0, -3) : brandWord;
  const brandTail = hasMedSuffix ? brandWord.slice(-3) : "";
  const [activeNeedIndex, setActiveNeedIndex] = useState(0);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<ConciergeCategory | null>(null);
  const [activeTopic, setActiveTopic] = useState<string>("");
  const [matchingProducts, setMatchingProducts] = useState<ConciergeProduct[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mediaQuery.matches) return;

    let intervalId: ReturnType<typeof setInterval> | null = setInterval(() => {
      setActiveNeedIndex((prev) => (prev + 1) % ROTATING_NEEDS.length);
    }, 3200);

    const handleMotionChange = (e: MediaQueryListEvent) => {
      if (e.matches && intervalId) {
        clearInterval(intervalId);
        intervalId = null;
      } else if (!e.matches && !intervalId) {
        intervalId = setInterval(() => {
          setActiveNeedIndex((prev) => (prev + 1) % ROTATING_NEEDS.length);
        }, 3200);
      }
    };

    mediaQuery.addEventListener("change", handleMotionChange);
    return () => {
      if (intervalId) clearInterval(intervalId);
      mediaQuery.removeEventListener("change", handleMotionChange);
    };
  }, []);

  const loadCategoryProducts = async (searchTerm: string) => {
    setLoadingMatches(true);
    try {
      const params = new URLSearchParams({
        model: "product",
        query: searchTerm,
        include: "category,brand,stock",
      });
      const res = await axios.get<ConciergeProduct[]>(`/api/dbhandler?${params.toString()}`);
      setMatchingProducts(Array.isArray(res.data) ? res.data.slice(0, 4) : []);
    } catch (error) {
      console.error("Concierge product lookup error:", error);
      setMatchingProducts([]);
    } finally {
      setLoadingMatches(false);
    }
  };

  const handleSelectCategory = (category: ConciergeCategory) => {
    setSelectedCategory(category);
    setActiveTopic(category.searchQuery);
    loadCategoryProducts(category.searchQuery);
  };

  const handleSelectTopic = (topic: string) => {
    setActiveTopic(topic);
    loadCategoryProducts(topic);
  };

  const resetAssistant = () => {
    setSelectedCategory(null);
    setActiveTopic("");
    setMatchingProducts([]);
    setLoadingMatches(false);
  };

  return (
    <section aria-label="Featured pharmacy hero and shopping concierge" className="w-full bg-background text-foreground justify-center items-center mx-auto">
      {/* Full-width, text-led deep forest-green banner */}
      <div className="relative w-full overflow-clip rounded-sm bg-gradient-to-br from-transparent via-accent/20 to-accent/50">
        {/* Quiet subtle tonal glow layers for depth */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/20 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl animate-pulse [animation-duration:1.5s]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full bg-gradient-to-br from-accent-secondary/5 via-accent-secondary/30 to-accent-secondary/50 dark:to-accent-secondary blur-3xl"
        />

        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-8 sm:py-12 md:px-6 md:py-14">
          <div className="flex max-w-2xl flex-col gap-3 sm:gap-4">
            <p className="text-xs font-semibold uppercase tracking-widest">
              {name} · Your Health, Our Priority
            </p>

            <div className="gap-0">
              <p className="font-roboto_mono text-5xl md:text-7xl font-bold tracking-tighter italic whitespace-nowrap">
                <span className="text-accent-green">{brandLead}</span>
                {brandTail && <span className="text-accent-yellow">{brandTail}</span>}
              </p>
              <p className="font-roboto_mono text-5xl md:text-7xl font-semibold tracking-tighter whitespace-nowrap animate-pulse [animation-duration:3000ms]">
                <span>&emsp;</span><span className="text-accent-green inline-block skew-x-12 ">Pharmacy</span>
              </p>
            </div>

            <h1 className="text-2xl font-extrabold leading-tight tracking-tight sm:text-4xl md:text-5xl text-accent">
              Better health starts with the right essentials.
            </h1>

            <p className="max-w-xl text-sm leading-relaxed sm:text-base md:text-lg">
              Find trusted pharmacy, wellness and everyday care products—all in one place.
            </p>

            {/* Rotating customer needs line */}
            <div className="flex items-center gap-2 text-xs sm:text-sm">
              <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-accent-yellow" />
              <span>Serving</span>
              <span
                key={activeNeedIndex}
                className="font-semibold text-accent-yellow animate-in fade-in-0 slide-in-from-bottom-1 duration-500 motion-reduce:animate-none"
              >
                {ROTATING_NEEDS[activeNeedIndex]}
              </span>
            </div>

            {/* Clear routes into store, categories, and pharmacist support */}
            <div className="flex flex-row w-full max-w-sm gap-2.5 pt-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
              <Link
                href="/store"
                className="inline-flex h-11 w-full max-w-[200px] items-center justify-center whitespace-nowrap rounded-xl bg-accent px-6 font-semibold text-background animate-bounce transition-all duration-1500 hover:-translate-y-0.5 hover:bg-mint active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-forest motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:w-auto"
              >
                <span>Shop all products</span>
                <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
              </Link>

              <Link
                href="/store"
                className="inline-flex h-10 flex-1 items-center justify-center whitespace-nowrap rounded-xl border-2 border-accent bg-transparent px-4 text-accent font-semibold transition-colors hover:bg-forest-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow sm:flex-none sm:text-sm"
              >
                Explore categories
              </Link>

              {/* <div className="flex items-center gap-2 sm:gap-3">
                
                <Link
                  href="/contact"
                  className="inline-flex h-10 flex-1 items-center justify-center whitespace-nowrap rounded-xl px-3.5 font-semibold text-accent transition-colors hover:bg-forest-foreground/10 hover:text-forest-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow sm:flex-none sm:text-sm"
                >
                  Ask a pharmacist
                </Link>
              </div> */}
            </div>
          </div>
        </div>
      </div>

      {/* Separate compact Shopping Concierge Card directly below hero */}
      <div className="mx-auto w-full max-w-7xl px-4 pt-3.5 pb-6 md:px-6 md:pt-4 md:pb-8">
        <div className="relative flex flex-col gap-3 overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-4 text-mint-foreground shadow-lg shadow-accent/60 sm:flex-row sm:items-center sm:justify-between">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 z-0 h-44 w-44 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-10 z-0 h-36 w-36 rounded-full bg-gradient-to-br from-accent/10 via-accent/25 to-accent/50 blur-3xl"
          />
          <div className="relative z-10 flex items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-mint-border bg-background text-primary">
              <MessageCircle aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-snug text-foreground">
                Need help finding something?
              </p>
              <p className="text-xs leading-snug text-foreground/75 sm:text-sm">
                Tell us what you’re looking for and we’ll point you to relevant products.
              </p>
            </div>
          </div>

          <Dialog
            open={assistantOpen}
            onOpenChange={(open) => {
              setAssistantOpen(open);
              if (!open) resetAssistant();
            }}
          >
            <DialogTrigger asChild>
              <button
                type="button"
                className="relative z-10 inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-lg border border-mint-border bg-background px-3.5 text-sm font-semibold text-primary transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-center"
              >
                <span>Find a product</span>
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
            </DialogTrigger>

            <DialogContent className="sm:max-w-lg rounded-2xl border border-mint-border bg-background p-0 overflow-hidden">
              <DialogHeader className="border-b border-mint-border bg-mint p-5 text-left">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <MessageCircle className="h-4 w-4" />
                  </div>
                  <div>
                    <DialogTitle className="text-base font-bold text-mint-foreground">
                      Shopping Concierge
                    </DialogTitle>
                    <p className="text-xs text-muted-foreground">
                      Product navigation and general wellness info
                    </p>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-4 p-5 animate-in fade-in-0 duration-200 motion-reduce:animate-none">
                {!selectedCategory ? (
                  <>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-foreground">
                        What are you looking for?
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Choose a category below to explore trusted products.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {CONCIERGE_CATEGORIES.map((category) => (
                        <button
                          key={category.id}
                          type="button"
                          onClick={() => handleSelectCategory(category)}
                          className="flex items-start gap-3 rounded-xl border border-mint-border bg-mint/60 p-3 text-left transition-colors hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-mint-border bg-background">
                            <ConciergeCategoryIcon kind={category.icon} />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-foreground">
                              {category.label}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {category.summary}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={resetAssistant}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span>All categories</span>
                      </button>
                      <span className="text-xs font-semibold text-mint-foreground">
                        {selectedCategory.label}
                      </span>
                    </div>

                    <div className="rounded-xl border border-mint-border bg-mint p-3 text-xs leading-relaxed text-mint-foreground">
                      {selectedCategory.education}
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {selectedCategory.quickTopics.map((topic) => (
                        <button
                          key={topic}
                          type="button"
                          onClick={() => handleSelectTopic(topic)}
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            activeTopic === topic
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-mint-border bg-background text-foreground hover:bg-mint"
                          )}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      {loadingMatches ? (
                        <div className="flex items-center justify-center gap-2 py-6 text-xs text-muted-foreground">
                          <Loader2 className="h-4 w-4 animate-spin text-primary" />
                          <span>Finding matching products…</span>
                        </div>
                      ) : matchingProducts.length > 0 ? (
                        <ul className="divide-y divide-border rounded-xl border border-border bg-card">
                          {matchingProducts.map((product) => {
                            const price = getProductPrice(product, user?.role) || 0;
                            return (
                              <li key={product.id}>
                                <Link
                                  href={`/products/${product.id}`}
                                  onClick={() => setAssistantOpen(false)}
                                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-secondary/60"
                                >
                                  <div className="min-w-0">
                                    <p className="truncate text-sm font-medium text-foreground">
                                      {product.name}
                                    </p>
                                    {product.brand?.name && (
                                      <p className="truncate text-xs text-muted-foreground">
                                        {product.brand.name}
                                      </p>
                                    )}
                                  </div>
                                  {price > 0 && (
                                    <span className="shrink-0 text-xs font-semibold text-primary">
                                      ₦{formatPrice(price)}
                                    </span>
                                  )}
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      ) : (
                        <div className="rounded-xl border border-border bg-muted/40 p-3 text-center text-xs text-muted-foreground">
                          Explore more {selectedCategory.label.toLowerCase()} in our full catalog.
                        </div>
                      )}

                      <Link
                        href={`/store?query=${encodeURIComponent(activeTopic || selectedCategory.searchQuery)}`}
                        onClick={() => setAssistantOpen(false)}
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <span>View in Store</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </>
                )}

                {/* Safe medical escalation to qualified pharmacy staff */}
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-secondary/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    Medicine or dosage question? We do not diagnose or recommend prescriptions—speak with our pharmacy team.
                  </p>
                  <Link
                    href="/contact"
                    onClick={() => setAssistantOpen(false)}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                  >
                    <span>Ask a Pharmacist</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    </section>
  );
};

export default Hero;