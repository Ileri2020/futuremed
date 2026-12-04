"use client";

import React from "react";
import Link from "next/link";
import {
  Building2,
  Clock,
  Headset,
  Lock,
  MapPin,
  ShieldCheck,
  Truck,
  ArrowRight,
} from "lucide-react";
import { companyName, name } from "@/data/env";

const TRUST_STRIP_ITEMS = [
  {
    icon: ShieldCheck,
    title: "Authentic products",
    detail: "Sourced from verified pharmaceutical suppliers",
  },
  {
    icon: Truck,
    title: "Reliable delivery",
    detail: "Prompt doorstep fulfillment from our pharmacy",
  },
  {
    icon: Lock,
    title: "Secure checkout",
    detail: "Protected encrypted payment processing",
  },
  {
    icon: Headset,
    title: "Customer support",
    detail: "Direct access to pharmacy support staff",
  },
] as const;

export function HomeTrustAndInfoSection() {
  return (
    <section
      aria-label="Trust, delivery and pharmacy information"
      className="border-t border-border bg-muted/30 py-10 pb-20 md:py-14 md:pb-16"
    >
      <div className="container mx-auto max-w-7xl space-y-8 px-4">
        {/* Compact Four-Column Trust Strip (wraps 2x2 on smaller screens) */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
          {TRUST_STRIP_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex flex-col items-start gap-2.5 rounded-xl border border-border bg-card p-4 text-card-foreground shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint text-primary border border-mint-border">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold leading-snug text-foreground">
                    {item.title}
                  </p>
                  <p className="text-xs leading-snug text-muted-foreground">
                    {item.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Short Pharmacy Information Block */}
        <div className="rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm md:p-8">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            {/* About FutureMed & Licensing */}
            <div className="space-y-3 lg:col-span-6">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground border border-mint-border">
                <Building2 className="h-3.5 w-3.5 text-primary" />
                <span>{companyName}</span>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-foreground md:text-2xl">
                Your Trusted Healthcare Shopping Destination
              </h2>

              <p className="text-sm leading-relaxed text-muted-foreground">
                {companyName} ({name}) is owned and managed by licensed Pharmacists dedicated to making safe, authentic medications, wellness essentials, and everyday healthcare supplies accessible to individuals, families, and healthcare providers.
              </p>

              <div className="rounded-xl border border-mint-border bg-mint/60 p-3.5 text-xs leading-relaxed text-mint-foreground">
                <span className="font-semibold">Pharmacy Registration &amp; Compliance: </span>
                Operates under the supervision of qualified Pharmacists in compliance with Nigerian pharmaceutical regulations and aligned with the Nigerian National Drug Policy, prioritizing NAFDAC-compliant healthcare products.
              </div>

              <div className="pt-1">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                >
                  <span>Learn more about {name}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Physical Address, Operating Hours & Delivery Coverage */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
              <div className="rounded-xl border border-border bg-background p-4">
                <div className="mb-2 flex items-center gap-2 text-primary">
                  <MapPin className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold text-foreground">
                    Physical Pharmacy Address
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  22 Akinagbe, Alapere, Ketu, Lagos State, Nigeria
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-4">
                <div className="mb-2 flex items-center gap-2 text-primary">
                  <Clock className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold text-foreground">
                    Operating Hours
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Online Storefront: Open 24/7 for browsing &amp; orders.
                  <br />
                  Pharmacy Support: Reach our team directly by phone or WhatsApp before in-person pickup.
                </p>
              </div>

              <div className="rounded-xl border border-border bg-background p-4 sm:col-span-2">
                <div className="mb-2 flex items-center gap-2 text-primary">
                  <Truck className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold text-foreground">
                    Delivery Coverage
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                  Doorstep delivery across Lagos State (including Alapere, Ketu, Mainland &amp; Island routes) with scheduled dispatch nationwide across Nigeria.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HomeTrustAndInfoSection;
