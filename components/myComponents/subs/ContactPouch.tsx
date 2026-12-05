"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion";
import { MessageCircle, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { socials } from "@/data/env";
import { socialIcons } from "@/components/utility/social";

interface Point {
  x: number;
  y: number;
}

const BASE_PROGRESS = 0.02;
const DROP_DURATION = 0.08;
const ANIMATION_END_PROGRESS = 0.98;
const SCROLL_START = 0.05;
const SCROLL_END = 0.8;
// Compensate for animation margins so icon travel spans exactly 5% to 80% of viewport height.
const VIEWPORT_SCROLL_RANGE = (SCROLL_END - SCROLL_START) / (ANIMATION_END_PROGRESS - BASE_PROGRESS);
const SCROLL_OFFSET_START = 1 - SCROLL_START + BASE_PROGRESS * VIEWPORT_SCROLL_RANGE;
const SCROLL_OFFSET_END = 1 - SCROLL_END - (1 - ANIMATION_END_PROGRESS) * VIEWPORT_SCROLL_RANGE;
const HORIZONTAL_DURATION = (ANIMATION_END_PROGRESS - BASE_PROGRESS - DROP_DURATION) / socials.length;

function getHorizontalStart(index: number) {
  const movementOrder = socials.length - 1 - index;
  return BASE_PROGRESS + movementOrder * HORIZONTAL_DURATION;
}

function TravelingSocial({
  href,
  icon,
  label,
  origin,
  target,
  progress,
  index,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  origin: Point;
  target: Point;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
  index: number;
}) {
  const start = getHorizontalStart(index);
  const horizontalEnd = start + HORIZONTAL_DURATION;
  const arrival = horizontalEnd + DROP_DURATION;
  const x = useTransform(
    progress,
    [0, start, horizontalEnd, arrival, 1],
    [origin.x, origin.x, target.x, target.x, target.x]
  );
  const y = useTransform(
    progress,
    [0, start, horizontalEnd, arrival, 1],
    [origin.y, origin.y, origin.y, target.y, target.y]
  );
  const opacity = useTransform(
    progress,
    [0, start, start + 0.005, arrival - 0.005, arrival, 1],
    [0, 0, 1, 1, 0, 0]
  );

  return (
    <motion.a
      href={href}
      target={href.startsWith("mailto:") ? undefined : "_blank"}
      rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
      aria-label={label}
      aria-hidden="true"
      tabIndex={-1}
      className="pointer-events-none fixed z-[60] flex h-10 w-10 items-center justify-center rounded-full border border-accent/25 bg-background text-accent shadow-lg shadow-accent/25"
      style={{ left: -20, top: -20, x, y, opacity }}
    >
      {icon}
    </motion.a>
  );
}

function SourceSocial({
  href,
  icon,
  label,
  index,
  progress,
  setRef,
  hidden,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  index: number;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
  setRef: (element: HTMLAnchorElement | null) => void;
  hidden: boolean;
}) {
  const start = getHorizontalStart(index);
  const opacity = useTransform(progress, [0, start, start + 0.005, 1], [1, 1, 0, 0]);

  return (
    <motion.a
      ref={setRef}
      href={href}
      target={href.startsWith("mailto:") ? undefined : "_blank"}
      rel={href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
      aria-label={label}
      aria-hidden={hidden}
      tabIndex={hidden ? -1 : 0}
      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-accent/20 bg-background text-lg text-accent shadow-sm transition-transform hover:-translate-y-1 hover:border-accent/40 hover:shadow-md hover:shadow-accent/20 sm:h-12 sm:w-12 ${hidden ? "pointer-events-none" : ""}`}
      style={{ opacity }}
    >
      {icon}
    </motion.a>
  );
}

export default function ContactPouch() {
  const animationAnchorRef = useRef<HTMLSpanElement>(null);
  const iconRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const originPositions = useRef<Point[]>([]);
  const originLocked = useRef<boolean[]>([]);
  const previousProgress = useRef(0);
  const [origins, setOrigins] = useState<Point[]>([]);
  const [target, setTarget] = useState<Point>({ x: 0, y: 0 });
  const [pouchVisible, setPouchVisible] = useState(false);
  const [pouchOpen, setPouchOpen] = useState(false);
  const { scrollYProgress } = useScroll({
    target: animationAnchorRef,
    offset: [
      `start ${SCROLL_OFFSET_START * 100}%`,
      `start ${SCROLL_OFFSET_END * 100}%`,
    ],
  });
  const animationProgress = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    mass: 0.3,
  });
  useMotionValueEvent(animationProgress, "change", (progress) => {
    const isScrollingDown = progress > previousProgress.current;
    let originsChanged = false;
    if (progress <= 0.015) {
      setPouchVisible(false);
      setPouchOpen(false);
      originLocked.current = socials.map(() => false);
    } else if (isScrollingDown) {
      setPouchVisible(true);
    }

    socials.forEach((_, index) => {
      const start = getHorizontalStart(index);
      if (progress < start) {
        originLocked.current[index] = false;
      } else if (!originLocked.current[index]) {
        const element = iconRefs.current[index];
        if (element) {
          const rect = element.getBoundingClientRect();
          originPositions.current[index] = {
            x: rect.left + rect.width / 2,
            y: rect.top + rect.height / 2,
          };
          originLocked.current[index] = true;
          originsChanged = true;
        }
      }
    });
    if (originsChanged) setOrigins([...originPositions.current]);

    previousProgress.current = progress;
  });

  useEffect(() => {
    const measure = () => {
      const currentOrigins = iconRefs.current.map((element) => {
          if (!element) return { x: 0, y: 0 };
          const rect = element.getBoundingClientRect();
          return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        });
      originPositions.current = currentOrigins;
      originLocked.current = socials.map(() => false);
      setOrigins(currentOrigins);
      setTarget({ x: window.innerWidth - 44, y: window.innerHeight - 44 });
    };

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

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
          {socials.map((item, index) => (
            <SourceSocial
              key={item.icon}
              href={item.path}
              icon={socialIcons[item.icon]}
              label={`Contact us via ${item.icon}`}
              index={index}
              progress={animationProgress}
              hidden={pouchVisible}
              setRef={(element) => {
                iconRefs.current[index] = element;
              }}
            />
          ))}
        </div>
      </div>

      {origins.length === socials.length &&
        socials.map((item, index) => (
          <TravelingSocial
            key={item.icon}
            href={item.path}
            icon={socialIcons[item.icon]}
            label={`Contact us via ${item.icon}`}
            origin={origins[index]}
            target={target}
            progress={animationProgress}
            index={index}
          />
        ))}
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
