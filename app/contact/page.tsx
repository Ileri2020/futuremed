"use client"
import { motion } from "framer-motion"
import contact from "@/data/cont"
import Social from "@/components/utility/social"
import ContactForm from "@/components/utility/contactForm"
import Link from "next/link"
import Image from "next/image"
import { ArrowRight, MessageCircle } from "lucide-react"
import { ContactAssistanceSection } from "@/components/myComponents/subs/HomeAssistanceSection"
import {
  pharmacyAddress,
  pharmacyMapEmbedUrl,
  pharmacyMapUrl,
} from "@/data/env"

const Contact = () => {
  return (
    <motion.section
      initial = {{ opacity: 0 }}
      animate = {{
        opacity : 1,
        transition : { delay: 0.5, duration: 0.6, ease: "easeIn"}
      }}
      className="w-[100vw] overflow-clip py-6"
    >
      <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-7">
          <h1 className="my-3 text-center text-2xl font-semibold md:text-start">Let&apos;s talk</h1>
          <p className="max-w-3xl text-center md:text-start">{contact.description}</p>
          <div className="mt-5 flex justify-center md:justify-start">
            <Social
              containerStyles="flex gap-4 md:gap-6"
              iconStyles="flex h-9 w-9 items-center justify-center rounded-full border border-accent text-base text-accent transition-all duration-500 hover:bg-accent hover:text-background/80"
            />
          </div>
        </div>

        
      </div>

      <ContactAssistanceSection />

      <div className="container mx-auto max-w-7xl px-4">
        <section className="relative isolate w-full overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-4 shadow-md shadow-accent/40 sm:p-6 md:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-0 z-0 h-56 w-56 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/30 to-accent/35 blur-3xl"
          />
          <div className="relative z-10">
            <ContactForm />
          </div>
        </section>
        <Link
          href="/pharmacist"
          className="group relative mx-auto mt-16 flex max-w-5xl items-center justify-between gap-4 overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 shadow-md shadow-accent/35 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50 md:p-7"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 -right-10 h-36 w-36 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
          />
          <div className="relative z-10 flex items-center gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <MessageCircle className="h-6 w-6" />
            </div>
            <div>
              <h2 className="font-bold text-foreground">Chat with our Pharmacist</h2>
              <p className="mt-1 text-sm text-muted-foreground">Sign in to continue a private conversation with our pharmacy team.</p>
            </div>
          </div>
          <ArrowRight className="relative z-10 h-5 w-5 shrink-0 text-primary transition-transform group-hover:translate-x-1" />
        </Link>
      </div>

      <section
        aria-labelledby="pharmacy-map-heading"
        className="container mx-auto mt-10 max-w-7xl px-4"
      >
        <div className="overflow-hidden rounded-2xl border border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 p-4 shadow-md shadow-accent/20 sm:p-6">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3">
              <Image src="/contact-icons/address.svg" alt="" width={24} height={27} className="h-7 w-6 shrink-0 object-contain" />
              <div className="min-w-0">
                <h2 id="pharmacy-map-heading" className="text-xl font-bold">Find us in Awoyaya</h2>
                <p className="break-words text-sm text-muted-foreground">{pharmacyAddress}</p>
              </div>
            </div>
            <a
              href={pharmacyMapUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Open pharmacy address in Google Maps: ${pharmacyAddress}`}
              title={`Open pharmacy address in Google Maps: ${pharmacyAddress}`}
              className="rounded-lg p-2 transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>
          </div>
          <div className="relative h-[320px] overflow-hidden rounded-xl border border-border/60 sm:h-[400px]">
            <iframe
              title="Google Maps location of FutureMed Pharmacy in Awoyaya"
              src={pharmacyMapEmbedUrl}
              className="absolute inset-0 h-full w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </section>
    </motion.section>
  )
}

export default Contact
