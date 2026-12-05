"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Camera,
  FileCheck2,
  Mail,
  MessageCircle,
  PackageSearch,
  Phone,
  ShoppingBag,
  Truck,
  ArrowRight,
  Stethoscope,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { name, pharmacyWhatsappNumber, supportEmail } from "@/data/env";
import { SnapPrescription } from "./SnapPrescription";
import { cn } from "@/lib/utils";

const PHARMACY_PHONE_DISPLAY = "(+234) 816 968 4400";
const PHARMACY_PHONE_TEL = "+2348169684400";

type EnquiryType = "order" | "delivery" | "availability" | "prescription";

interface EnquiryTopic {
  id: EnquiryType;
  label: string;
  description: string;
  prefill: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ENQUIRY_TOPICS: EnquiryTopic[] = [
  {
    id: "order",
    label: "Order enquiry",
    description: "Check an existing order, payment confirmation, or saved cart.",
    prefill: `Hello ${name} team, I have an enquiry about an order.`,
    icon: ShoppingBag,
  },
  {
    id: "delivery",
    label: "Delivery enquiry",
    description: "Ask about delivery timing, Lagos dispatch, or nationwide shipping.",
    prefill: `Hello ${name} team, I would like to enquire about delivery options and timing.`,
    icon: Truck,
  },
  {
    id: "availability",
    label: "Product availability",
    description: "Confirm stock availability or ask our team to source an item.",
    prefill: `Hello ${name} team, I would like to check product availability.`,
    icon: PackageSearch,
  },
  {
    id: "prescription",
    label: "Prescription enquiry",
    description:
      "Routed directly to qualified pharmacy personnel for verification and guidance.",
    prefill: `Hello ${name} Pharmacist, I have a prescription-related enquiry and need qualified guidance.`,
    icon: FileCheck2,
  },
];

export function HomeAssistanceSection() {
  return (
    <section aria-label="Customer support" className="bg-background py-8 md:py-12">
      <div className="container mx-auto max-w-7xl px-4">
        <div className="relative flex flex-col gap-4 overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-5 shadow-md shadow-accent/40 sm:flex-row sm:items-center sm:justify-between md:p-7">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/30 to-accent/35 blur-3xl"
          />
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-background/60 text-primary shadow-sm">
              <MessageCircle className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground md:text-lg">
                Need help choosing the right product?
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Contact our pharmacy support team for help with products, orders, and prescriptions.
              </p>
            </div>
          </div>
          <Link
            href="/contact"
            className="relative z-10 inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-accent px-4 text-sm font-semibold text-accent-foreground shadow-md shadow-accent/30 transition-all hover:-translate-y-0.5 hover:bg-accent/90 hover:shadow-lg hover:shadow-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-center"
          >
            Contact us
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function ContactAssistanceSection() {
  const [selectedTopic, setSelectedTopic] = useState<EnquiryTopic>(ENQUIRY_TOPICS[0]);

  const whatsappUrl = `https://wa.me/${pharmacyWhatsappNumber}?text=${encodeURIComponent(
    selectedTopic.prefill
  )}`;
  const mailtoUrl = `mailto:${supportEmail}?subject=${encodeURIComponent(
    `${name} — ${selectedTopic.label}`
  )}&body=${encodeURIComponent(selectedTopic.prefill)}`;

  return (
    <>
      <section
        aria-label="Professional assistance and customer support"
        className="bg-background py-10 md:py-16"
      >
        <div className="container mx-auto max-w-7xl px-4">
          <div className="relative overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-5 text-mint-foreground shadow-md shadow-accent/40 md:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-gradient-to-br from-accent/10 via-accent/25 to-accent/50 blur-3xl"
            />
            <div className="relative z-10 mx-auto max-w-2xl text-center">
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-mint-border bg-background px-3 py-1 text-xs font-semibold text-primary">
                <Stethoscope className="h-3.5 w-3.5" />
                <span>Human Pharmacy Support</span>
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">
                Need Help Choosing the Right Product?
              </h2>
              <p className="mt-2 text-sm text-muted-foreground md:text-base">
                Speak with our pharmacy support team for assistance with product enquiries and orders.
              </p>
            </div>

            {/* Enquiry Topic Selector (Order, Delivery, Availability, Prescription Routing) */}
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              {ENQUIRY_TOPICS.map((topic) => {
                const Icon = topic.icon;
                const active = selectedTopic.id === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopic(topic)}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-mint-border bg-background text-foreground hover:bg-secondary"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{topic.label}</span>
                  </button>
                );
              })}
            </div>

            <p className="mt-3 text-center text-xs text-muted-foreground md:text-sm">
              {selectedTopic.description}
            </p>

            {/* Three Contact Options: WhatsApp, Call Us, Email */}
            <div className="relative z-10 mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
              {/* WhatsApp */}
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 text-card-foreground shadow-md shadow-accent/35 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-8 -right-8 z-0 h-28 w-28 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                />
                <div className="relative z-10 flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <FaWhatsapp className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">WhatsApp</h3>
                    <p className="text-sm text-foreground/75">Chat with us</p>
                  </div>
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between border-t border-accent/20 pt-3 text-xs font-semibold text-primary">
                  <span>{PHARMACY_PHONE_DISPLAY}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>

              {/* Call Us */}
              <a
                href={`tel:${PHARMACY_PHONE_TEL}`}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 text-card-foreground shadow-md shadow-accent/35 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-8 -right-8 z-0 h-28 w-28 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                />
                <div className="relative z-10 flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <Phone className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">Call Us</h3>
                    <p className="text-sm text-foreground/75">Speak to support</p>
                  </div>
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between border-t border-accent/20 pt-3 text-xs font-semibold text-primary">
                  <span>{PHARMACY_PHONE_DISPLAY}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>

              {/* Email */}
              <a
                href={mailtoUrl}
                className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 text-card-foreground shadow-md shadow-accent/35 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg hover:shadow-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-8 -right-8 z-0 h-28 w-28 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                />
                <div className="relative z-10 flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
                    <Mail className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-foreground">Email</h3>
                    <p className="text-sm text-foreground/75">Send an enquiry</p>
                  </div>
                </div>
                <div className="relative z-10 mt-4 flex items-center justify-between gap-2 border-t border-accent/20 pt-3 text-xs font-semibold text-primary">
                  <span className="truncate">{supportEmail}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                </div>
              </a>
            </div>

            {/* Prescription & Qualified Pharmacy Personnel Routing Banner */}
            <div className="relative z-10 mt-6 flex flex-col gap-3 rounded-xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 p-4 shadow-sm shadow-accent/20 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3 sm:items-center">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <FileCheck2 className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    Prescription-related enquiries
                  </p>
                  <p className="text-xs text-muted-foreground">
                    All prescription questions are routed directly to qualified pharmacy personnel for verification and guidance.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <SnapPrescription>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-mint-border bg-mint px-3 text-xs font-semibold text-mint-foreground transition-colors hover:bg-primary hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    <span>Upload Prescription</span>
                  </button>
                </SnapPrescription>
                <Link
                  href="/pharmacist"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>Ask a Pharmacist</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Accessible Floating WhatsApp Button (compact corner placement, non-intrusive while scrolling) */}
      <a
        href={`https://wa.me/${pharmacyWhatsappNumber}?text=${encodeURIComponent(
          `Hello ${name}, I need assistance with a product or order.`
        )}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Chat with ${name} on WhatsApp`}
        className="fixed bottom-5 right-4 z-40 inline-flex h-12 w-12 items-center justify-center gap-2 rounded-full border border-primary-foreground/20 bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:bottom-6 sm:right-6 sm:w-auto sm:px-4"
      >
        <FaWhatsapp className="h-5 w-5 shrink-0" />
        <span className="hidden text-xs font-semibold sm:inline">WhatsApp</span>
      </a>
    </>
  );
}

export default HomeAssistanceSection;
