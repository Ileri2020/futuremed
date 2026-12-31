"use client";

import { motion } from "framer-motion";
import { ContactDetails } from "@/components/utility/ContactDetails";
import { Clock3, HeartPulse, ShieldCheck, Sparkles, Users } from "lucide-react";
import { pharmacyOpeningHours } from "@/data/env";

const commitments = [
  {
    title: "Quality",
    description: "We are committed to providing quality-assured healthcare products and professional pharmaceutical services.",
  },
  {
    title: "Compassion",
    description: "We treat everyone with empathy, respect, dignity, and genuine concern.",
  },
  {
    title: "Accessibility",
    description: "We strive to make healthcare products and services more accessible and convenient.",
  },
  {
    title: "Trust",
    description: "We uphold professionalism, integrity, and responsible pharmaceutical practice.",
  },
  {
    title: "Innovation",
    description: "We continually embrace better ways to deliver healthcare and improve patients experiences.",
  },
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
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-primary">About Us</p>
          <h1 className="text-4xl font-black tracking-tight text-foreground md:text-5xl">
            Caring for people and communities
          </h1>
          <div className="space-y-4 text-lg leading-relaxed text-muted-foreground">
            <p>
              At Caremore Pharmacy, we believe that healthcare is about caring for people, improving
              lives, restoring hope, and building healthier communities.
            </p>
            <p>
              Our story is built around one simple but powerful belief: Everyone deserves access to
              quality, affordable, and compassionate healthcare.
            </p>
            <p>
              We established Caremore Pharmacy with a vision to make reliable pharmaceutical care
              accessible, convenient, and centred on the needs of every individual and family we
              serve.
            </p>
            <p>
              We are embracing smarter ways to bring quality healthcare closer to your doorstep
              through innovation such as telemedicine consultation, online pharmacy services and
              medication ordering, Point of care screening services, Health insurance collaboration,
              and convenient medication delivery.
            </p>
          </div>
        </motion.header>

        <section aria-labelledby="commitments-heading" className="space-y-6">
          <div className="mx-auto max-w-2xl space-y-2 text-center">
            <h2 id="commitments-heading" className="text-3xl font-bold">Our commitments</h2>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {commitments.map((commitment) => (
              <article
                key={commitment.title}
                className="rounded-2xl border border-primary/10 bg-background/80 p-6 shadow-sm"
              >
                <ShieldCheck className="mb-4 h-7 w-7 text-primary" />
                <h3 className="mb-2 text-lg font-semibold">{commitment.title}</h3>
                <p className="leading-relaxed text-muted-foreground">{commitment.description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <Users className="mb-4 h-8 w-8 text-primary" />
            <h2 className="mb-3 text-2xl font-bold">Our Vision</h2>
            <p className="leading-relaxed text-muted-foreground">
              To become a trusted and innovative healthcare partner, making quality pharmaceutical
              care accessible to every household.
            </p>
          </article>
          <article className="rounded-2xl border border-primary/15 bg-background/80 p-6 shadow-sm md:p-8">
            <HeartPulse className="mb-4 h-8 w-8 text-primary" />
            <h2 className="mb-3 text-2xl font-bold">Our Mission</h2>
            <p className="leading-relaxed text-muted-foreground">
              To deliver safe, quality, affordable, and patient-centred pharmaceutical services
              through professionalism, compassion, and innovation.
            </p>
          </article>
        </section>

        <section aria-labelledby="visit-heading" className="rounded-2xl border bg-background p-6 shadow-sm md:p-8">
          <div className="mb-6">
            <div className="mb-3 flex items-center gap-2 font-semibold">
              <Sparkles className="h-5 w-5 text-primary" />
              <h2 id="visit-heading" className="text-2xl font-bold">Visit or contact us</h2>
            </div>
            <p className="mt-2 text-muted-foreground">We look forward to welcoming you.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <ContactDetails className="rounded-xl bg-muted/40 p-4" />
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
