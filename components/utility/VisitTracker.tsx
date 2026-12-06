"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { appKebab } from "@/data/env";

/**
 * VisitTracker
 * Posts one site-level visit per browser per UTC day to /api/visit.
 * Works for all users — signed in or not — since it uses only browser-side info.
 */
export function VisitTracker() {
  const pathname = usePathname();
  const sentRef = useRef<Set<string>>(new Set());
  const browserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname) return;

    const storageKey = `${appKebab}-browser-id`;
    const cookieKey = `${appKebab}-browser-id`;
    const isBrowserId = (value: string | null): value is string =>
      !!value && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value);

    let browserId = browserIdRef.current;
    if (!isBrowserId(browserId)) {
      try {
        browserId = localStorage.getItem(storageKey);
      } catch {
        browserId = null;
      }

      if (!isBrowserId(browserId)) {
        try {
          browserId =
            document.cookie
              .split("; ")
              .find((cookie) => cookie.startsWith(`${cookieKey}=`))
              ?.slice(cookieKey.length + 1) || null;
        } catch {
          browserId = null;
        }
      }

      if (!isBrowserId(browserId)) {
        browserId = crypto.randomUUID();
      }

      browserIdRef.current = browserId;
      try {
        localStorage.setItem(storageKey, browserId);
      } catch {
        // Continue with the first-party cookie when local storage is unavailable.
      }
      try {
        const secure = window.location.protocol === "https:" ? "; Secure" : "";
        document.cookie = `${cookieKey}=${browserId}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
      } catch {
        // The in-memory ID still allows this visit to be recorded.
      }
    }

    // The server also deduplicates to cover other tabs and browsers with blocked storage.
    const dayKey = new Date().toISOString().slice(0, 10);
    if (sentRef.current.has(dayKey)) return;
    sentRef.current.add(dayKey);

    // Fire-and-forget — never block the page
    fetch("/api/visit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ browserId }),
      keepalive: true,
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Visit tracking failed (${response.status}).`);
      })
      .catch((error) => {
        sentRef.current.delete(dayKey);
        console.error("Could not record this browser's daily visit:", error);
      });
  }, [pathname]);

  return null; // renders nothing
}
