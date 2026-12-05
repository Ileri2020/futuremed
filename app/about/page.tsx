"use client";

import { motion } from "framer-motion";
import {
  Activity,
  Clock3,
  HeartPulse,
  Mail,
  MapPin,
  MessageCircle,
  Pill,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
} from "lucide-react";
import {
  companyName,
  formerBusinessName,
  name,
  pharmacyAddress,
  pharmacyMapUrl,
  pharmacyOpeningHours,
  pharmacyPhoneNumbers,
  supportEmail,
} from "@/data/env";

const services = [
  {
    icon: <HeartPulse className="h-6 w-6 text-primary" />,
    title: "FutureMed Weight Loss Clinic",
    description: "Pharmacist-led weight loss support with consultations and follow-up.",
  },
  {
    icon: <Sparkles className="h-6 w-6 text-primary" />,
    title: "Authentic skincare and beauty",
    description: "Genuine Korean skincare sourced from Korea and UK skincare sourced from the UK, with pharmacist advice.",
  },
  {
    icon: <Pill className="h-6 w-6 text-primary" />,
    title: "Medicines",
    description: "Prescription and over-the-counter medicines, with professional pharmacy support.",
  },
  {
    icon: <MessageCircle className="h-6 w-6 text-primary" />,
    title: "Free pharmacist advice",
    description: "Speak with our pharmacy team for clear, friendly guidance.",
  },
  {
    icon: <Activity className="h-6 w-6 text-primary" />,
    title: "Health checks",
    description: "Blood pressure and blood sugar checks.",
  },
  {
    icon: <Stethoscope className="h-6 w-6 text-primary" />,
    title: "Rapid tests",
    description: "Rapid tests for malaria, H. pylori, and more.",
  },
];

const reasons = [
  "A weight loss clinic run by pharmacists, with consultations and follow-up.",
  "Genuine Korean and UK skincare sourced directly from their countries of origin.",
  "Open late until 10pm Monday to Saturday, and open on Sundays.",
  "Fair prices and a friendly team that lives locally.",
  "Pharmacy leadership with UK clinical and prescribing experience.",
];

export default function About() {
  return (
    <main className="min-h-screen bg-muted/20 px-4 py-10 md:px-8 md:py-14">
      <div className="mx-auto max-w-6xl space-y-12">
        <motion.header
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mx-auto max-w-3xl space-y-4 text-center"
        >
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">{companyName}</p>
          <h1 className="text-4xl font-black tracking-tight text-foreground md:text-5xl">
            Your neighbourhood pharmacy
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            {name} is a pharmacist-led community pharmacy in Awoyaya, offering professional care,
            honest advice, and genuine products at fair prices.
          </p>
          <p className="text-sm text-muted-foreground">Formerly {formerBusinessName}</p>
        </motion.header>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <Users className="mb-4 h-8 w-8 text-primary" />
            <h2 className="mb-3 text-2xl font-bold">About FutureMed</h2>
            <p className="leading-relaxed text-muted-foreground">
              We serve individuals and families in Awoyaya and nearby communities with friendly,
              pharmacist-led support. Our team is here for everyday pharmacy needs, health checks,
              rapid tests, and trusted advice.
            </p>
          </article>
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <ShieldCheck className="mb-4 h-8 w-8 text-primary" />
            <h2 className="mb-3 text-2xl font-bold">Our promise</h2>
            <p className="leading-relaxed text-muted-foreground">
              We want people to come to us first for professional care, honest advice, and genuine
              products—whether they visit our Awoyaya pharmacy or, soon, order online for delivery
              across Lagos.
            </p>
          </article>
        </section>

        <section aria-labelledby="services-heading" className="space-y-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <h2 id="services-heading" className="text-3xl font-bold">How we can help</h2>
            <p className="text-muted-foreground">
              Practical pharmacy care and wellness services, delivered with professional guidance.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((service) => (
              <article
                key={service.title}
                className="rounded-2xl border border-primary/10 bg-background/80 p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                  {service.icon}
                </div>
                <h3 className="mb-2 text-lg font-semibold">{service.title}</h3>
                <p className=" leading-relaxed text-muted-foreground">{service.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-6 shadow-md shadow-accent/20 md:p-8">
          <div className="grid gap-6 md:grid-cols-[0.8fr_1.2fr] md:items-center">
            <div>
              <HeartPulse className="mb-4 h-9 w-9 text-primary" />
              <h2 className="text-2xl font-bold">Care that puts people first</h2>
              <p className="mt-2 leading-relaxed text-muted-foreground">
                Our locally rooted team is committed to fair prices, accessible advice, and
                pharmacist-led care.
              </p>
            </div>
            <ul className="space-y-3">
              {reasons.map((reason) => (
                <li key={reason} className="flex items-start gap-3 leading-relaxed">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="visit-heading" className="rounded-2xl border bg-background p-6 shadow-sm md:p-8">
          <div className="mb-6">
            <h2 id="visit-heading" className="text-2xl font-bold">Visit or contact us</h2>
            <p className="mt-2 text-muted-foreground">We look forward to welcoming you to our Awoyaya pharmacy.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-4">
              <a
                href={pharmacyMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-3 hover:text-primary"
              >
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <span>{pharmacyAddress}</span>
              </a>
              <a href={`mailto:${supportEmail}`} className="flex items-center gap-3 hover:text-primary">
                <Mail className="h-5 w-5 shrink-0 text-primary" />
                <span>{supportEmail}</span>
              </a>
              {/* {pharmacyPhoneNumbers.map((phone) => (
                <a key={phone.tel} href={`tel:${phone.tel}`} className="flex items-center gap-3 hover:text-primary">
                  <Phone className="h-5 w-5 shrink-0 text-primary" />
                  <span>{phone.display}</span>
                </a>
              ))} */}
              <div className="flex flex-wrap gap-2">
                {pharmacyPhoneNumbers.map((phone) => (
                  <a
                    key={phone.whatsapp}
                    href={`https://wa.me/${phone.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-semibold text-primary-foreground transition hover:bg-primary/90"
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp {phone.display}
                  </a>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-muted/50 p-4">
              <div className="mb-3 flex items-center gap-2 font-semibold">
                <Clock3 className="h-5 w-5 text-primary" />
                Opening hours
              </div>
              <div className="space-y-2 text-muted-foreground">
                {pharmacyOpeningHours.map((schedule) => (
                  <p key={schedule.days}>
                    <span className="font-medium text-foreground">{schedule.days}:</span> {schedule.hours}
                  </p>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
