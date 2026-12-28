"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Building2,
  Clock,
  Headset,
  Lock,
  ShieldCheck,
  Truck,
  ArrowRight,
} from "lucide-react";
import {
  companyName,
  name,
  pharmacyAddress,
  pharmacyDeliveryCoverage,
  pharmacyMapUrl,
  pharmacyOpeningHours,
  pharmacyPhoneNumbers,
  supportEmail,
} from "@/data/env";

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
                className="relative flex flex-col items-center gap-2.5 overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-4 text-center text-card-foreground shadow-md shadow-accent/35 sm:flex-row sm:items-center sm:text-left"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                />
                <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-mint-border bg-mint text-primary shadow-sm">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </div>
                <div className="relative z-10 min-w-0">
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
        <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-5 text-card-foreground shadow-md shadow-accent/40 md:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-16 -top-16 h-52 w-52 rounded-full bg-gradient-to-br from-accent/10 via-accent/25 to-accent/50 blur-3xl"
          />

          <div className="relative z-10 mb-6 flex flex-col items-center gap-2 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-mint-border bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground shadow-sm">
              <Building2 className="h-3.5 w-3.5 text-primary" />
              <span>{companyName}</span>
            </div>

            <h2 className="text-xl font-bold tracking-tight text-foreground md:text-2xl">
              Your Trusted Healthcare Shopping Destination
            </h2>
          </div>

          <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
            {/* About FutureMed & Licensing */}
            <div className="space-y-3 lg:col-span-6">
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
                  className="inline-flex items-center gap-1 rounded text-sm font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span>Learn more about {name}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Physical Address, Operating Hours & Delivery Coverage */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:col-span-6">
              <div className="flex min-h-24 items-center justify-center rounded-xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 p-4 shadow-sm shadow-accent/20">
                <a
                  href={pharmacyMapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`View pharmacy address on a map: ${pharmacyAddress}`}
                  title={`View pharmacy address on a map: ${pharmacyAddress}`}
                  className="rounded-lg p-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Image src="/contact-icons/address.svg" alt="" width={42} height={46} className="h-11 w-10 object-contain" />
                </a>
              </div>

              <div className="rounded-xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 p-4 shadow-sm shadow-accent/20">
                <div className="mb-2 flex items-center gap-2 text-primary">
                  <Clock className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold text-foreground">
                    Operating Hours
                  </h3>
                </div>
                <div className="space-y-1 text-xs leading-relaxed text-foreground/75 sm:text-sm">
                  {pharmacyOpeningHours.map(({ days, hours }) => (
                    <p key={days}>
                      <span className="font-semibold">{days}:</span> {hours}
                    </p>
                  ))}
                </div>
              </div>

              <div className="flex min-h-24 items-center justify-center rounded-xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 p-3 shadow-sm shadow-accent/20">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  {pharmacyPhoneNumbers.map((phone) => (
                    <React.Fragment key={phone.tel}>
                      <a
                        href={`tel:${phone.tel}`}
                        aria-label={`Call ${phone.display}`}
                        title={`Call ${phone.display}`}
                        className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Image src="/contact-icons/phone.webp" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
                      </a>
                      <a
                        href={`https://wa.me/${phone.whatsapp}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`WhatsApp ${phone.display}`}
                        title={`WhatsApp ${phone.display}`}
                        className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <Image src="/contact-icons/whatsapp.webp" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
                      </a>
                    </React.Fragment>
                  ))}
                  <a
                    href={`mailto:${supportEmail}`}
                    aria-label={`Email ${supportEmail}`}
                    title={`Email ${supportEmail}`}
                    className="rounded-lg p-1 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Image src="/contact-icons/gmail.png" alt="" width={32} height={32} className="h-8 w-8 object-contain" />
                  </a>
                </div>
              </div>

              <div className="rounded-xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 p-4 shadow-sm shadow-accent/20 sm:col-span-2">
                <div className="mb-2 flex items-center gap-2 text-primary">
                  <Truck className="h-4 w-4 shrink-0" />
                  <h3 className="text-sm font-bold text-foreground">
                    Delivery Coverage
                  </h3>
                </div>
                <p className="text-xs leading-relaxed text-foreground/75 sm:text-sm">
                  {pharmacyDeliveryCoverage}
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
