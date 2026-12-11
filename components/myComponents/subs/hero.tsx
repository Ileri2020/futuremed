"use client";

import { Button } from "@/components/ui/button";
import { Phone, MessageCircle, Clock, ShieldCheck, HeartPulse, Camera, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { appSymbolLogoUrl, name, pharmacyPhoneNumbers } from "@/data/env";
import Image from "next/image";
import landingimg from '@/public/pharmacist.png'
import { RiseAndFadeText } from "./textctrl";
import { GlobalSearch, SpecialOrderForm } from "./index";
import { SnapPrescription } from "./SnapPrescription";
import { FlaskConical } from "lucide-react";
import { useAppContext } from "@/hooks/useAppContext";
import ContactPouch from "./ContactPouch";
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
        <a href={`tel:${pharmacyPhoneNumbers[0].tel}`} className="bg-primary text-white p-3 rounded-full shadow-2xl hover:scale-110 transition-transform flex items-center gap-2 group">
          <Phone className="w-6 h-6" />
          <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 font-medium whitespace-nowrap">Call to Order</span>
        </a>
      </div>

    </div>
  );
};

const ROTATING_NEEDS = [
  "Everyday wellness",
  "Home health",
  "Personal care",
  "First aid",
] as const;

export const HeroBannerSection = () => {
  const brandWord = name.split(" ")[0] || name;
  const hasMedSuffix = brandWord.toLowerCase().endsWith("med") && brandWord.length > 3;
  const brandLead = hasMedSuffix ? brandWord.slice(0, -3) : brandWord;
  const brandTail = hasMedSuffix ? brandWord.slice(-3) : "";
  const [activeNeedIndex, setActiveNeedIndex] = useState(0);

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

  return (
    <section aria-label="Featured pharmacy hero and pharmacist support" className="w-full bg-background text-foreground justify-center items-center mx-auto">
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
              Your Health, Our Priority
            </p>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="flex h-20 w-20 p-1 shrink-0 items-center justify-center sm:h-20 sm:w-20 rounded-lg shadow-lg shadow-accent-green/70 bg-gradient-to-br from-transparent via-accent-yellow/10 to-accent-yellow/30 animate-pulse [animation-duration:2s]">
                <Image
                  src={appSymbolLogoUrl}
                  alt=""
                  width={120}
                  height={120}
                  priority
                  className="h-20 w-20 object-contain drop-shadow-lg sm:h-20 sm:w-20 md:h-24 md:w-24"
                />
              </div>
              <div className="min-w-0">
                <p className="font-roboto_mono font-bold /italic tracking-tighter whitespace-nowrap text-5xl md:text-7xl">
                  <span className="text-accent-green">{brandLead}</span>
                  {brandTail && <span className="text-accent-yellow">{brandTail}</span>}
                </p>
                <p className="font-roboto_mono font-semibold tracking-tighter whitespace-nowrap animate-pulse [animation-duration:3000ms] text-5xl md:text-7xl">
                  <span className="text-accent-green inline-block skew-x-12">Pharmacy</span>
                </p>
              </div>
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
                <span>Pharmacy</span>
                <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
              </Link>

              <Link
                href="/contact"
                className="inline-flex h-10 flex-1 items-center justify-center whitespace-nowrap rounded-xl border-2 border-accent bg-transparent px-4 text-accent font-semibold transition-colors hover:bg-forest-foreground/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow sm:flex-none sm:text-sm"
              >
                Ask a Pharmacist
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

      {/* Pharmacist support callout */}
      <div className="mx-auto w-full max-w-7xl px-4 pb-2 pt-2 md:px-6 md:pb-5 md:pt-4">
        <div className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-4 text-mint-foreground shadow-lg shadow-accent/40 sm:flex-row sm:items-center sm:justify-between md:p-5">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-10 z-0 h-44 w-44 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/30 to-accent/35 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-12 -left-10 z-0 h-36 w-36 rounded-full bg-gradient-to-br from-accent/10 via-accent/25 to-accent-secondary/30 blur-3xl"
          />
          <div className="relative z-10 flex items-start gap-3 sm:items-center">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-background/70 text-primary shadow-sm">
              <MessageCircle aria-hidden="true" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-snug text-foreground sm:text-base">
                Have a symptom or need help choosing a product?
              </p>
              <p className="text-xs leading-snug text-foreground/75 sm:text-sm">
                Tell a pharmacist what you're experiencing and get free, confidential guidance on suitable products.
              </p>
            </div>
          </div>

          <Link
            href="/pharmacist"
            className="relative z-10 inline-flex h-11 shrink-0 items-center justify-center gap-2 self-start whitespace-nowrap rounded-xl bg-accent px-4 text-sm font-bold text-accent-foreground shadow-md shadow-accent/35 transition-all hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-lg hover:shadow-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-yellow sm:self-center"
          >
            <span>Talk to a pharmacist</span>
            <motion.span
              aria-hidden="true"
              animate={{ x: [0, 5, 0, -5, 0] }}
              transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
            >
              <ArrowRight className="h-4 w-4" />
            </motion.span>
          </Link>
        </div>
      </div>
      <ContactPouch />
    </section>
  );
};

export default Hero;