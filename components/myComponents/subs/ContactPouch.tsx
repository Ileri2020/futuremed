"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "framer-motion";
import { MessageCircle, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { socials } from "@/data/env";
import { socialIcons } from "@/components/utility/social";

const BASE_PROGRESS = 0.02;
const ANIMATION_END_PROGRESS = 0.98;
const SCROLL_START = 0.05;
const SCROLL_END = 0.8;
const VIEWPORT_SCROLL_RANGE = (SCROLL_END - SCROLL_START) / (ANIMATION_END_PROGRESS - BASE_PROGRESS);
const SCROLL_OFFSET_START = 1 - SCROLL_START + BASE_PROGRESS * VIEWPORT_SCROLL_RANGE;
const SCROLL_OFFSET_END = 1 - SCROLL_END - (1 - ANIMATION_END_PROGRESS) * VIEWPORT_SCROLL_RANGE;

function SourceSocial({
  href,
  icon,
  label,
}: {
  href: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <a
      href={href}
      target={href.startsWith("mailto:") ? undefined : "_blank"}
      rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
      aria-label={label}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-accent/20 bg-background text-lg text-accent shadow-sm transition-transform hover:-translate-y-1 hover:border-accent/40 hover:shadow-md hover:shadow-accent/20 sm:h-12 sm:w-12"
    >
      {icon}
    </a>
  );
}

export default function ContactPouch() {
  const animationAnchorRef = useRef<HTMLSpanElement>(null);
  const previousProgress = useRef(0);
  const [pouchVisible, setPouchVisible] = useState(false);
  const [pouchOpen, setPouchOpen] = useState(false);
  const { scrollYProgress } = useScroll({
    target: animationAnchorRef,
    offset: [
      `start ${SCROLL_OFFSET_START * 100}%`,
      `start ${SCROLL_OFFSET_END * 100}%`,
    ],
  });
  useMotionValueEvent(scrollYProgress, "change", (progress) => {
    const isScrollingDown = progress > previousProgress.current;
    if (progress <= 0.015) {
      setPouchVisible(false);
      setPouchOpen(false);
    } else if (isScrollingDown) {
      setPouchVisible(true);
    }

    previousProgress.current = progress;
  });

  return (
    <section
      aria-label="Connect with FutureMed Pharmacy"
      className="relative flex min-h-0 items-center justify-center overflow-hidden px-4 py-2 sm:py-4 md:py-8"
    >
      <div className="pointer-events-none absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-accent/5 via-accent-secondary/15 to-accent/20 blur-3xl" />
      <div className="relative z-10 mx-auto flex w-full max-w-7xl items-center justify-center px-2 py-1">
        <span
          ref={animationAnchorRef}
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0"
        />
        <div className="flex items-center justify-center gap-3 sm:gap-5">
          {socials.map((item) => (
            <SourceSocial
              key={item.icon}
              href={item.path}
              icon={socialIcons[item.icon]}
              label={`Contact us via ${item.icon}`}
            />
          ))}
        </div>
      </div>

      {pouchVisible && (
        <>
          <div className="fixed bottom-4 right-4 z-[70] animate-pulse">
            <AnimatePresence>
              {pouchOpen && socials.map((item, index) => {
                const angle = Math.PI + (Math.PI / 2) * (index / Math.max(1, socials.length - 1));
                const radius = 88;
                return (
                  <motion.a
                    key={item.icon}
                    href={item.path}
                    target={item.path.startsWith("mailto:") ? undefined : "_blank"}
                    rel={item.path.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                    aria-label={`Contact us via ${item.icon}`}
                    initial={{ opacity: 0, scale: 0.3, x: 0, y: 0 }}
                    animate={{ opacity: 1, scale: 1, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }}
                    exit={{ opacity: 0, scale: 0.3, x: 0, y: 0 }}
                    transition={{ type: "spring", stiffness: 360, damping: 22, delay: index * 0.035 }}
                    className="absolute flex h-11 w-11 items-center justify-center rounded-full border border-accent/20 bg-background text-lg text-accent shadow-lg shadow-accent/25"
                  >
                    {socialIcons[item.icon]}
                  </motion.a>
                );
              })}
            </AnimatePresence>
            <motion.button
              type="button"
              aria-label={pouchOpen ? "Close contact links" : "Open contact links"}
              aria-expanded={pouchOpen}
              onClick={() => setPouchOpen((open) => !open)}
              initial={{ opacity: 0, scale: 0.5, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className="relative flex h-14 w-14 items-center justify-center rounded-full border border-primary-foreground/30 bg-gradient-to-br from-accent-green to-primary text-primary-foreground shadow-xl shadow-accent/40 transition-shadow hover:shadow-accent/60"
            >
              {pouchOpen ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
            </motion.button>
          </div>
        </>
      )}
    </section>
  );
}
