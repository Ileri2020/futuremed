"use client";

import { appKebab } from "@/data/env";

export type HistoryConsentState = "granted" | "declined" | null;

interface VisitRecord {
  firstVisitedAt: number;
  lastSessionId: string;
  visitCount: number;
}

const VISIT_KEY = `${appKebab}-visit-history`;
const SESSION_KEY = `${appKebab}-visit-session`;
const HISTORY_KEY = `${appKebab}-recently-viewed`;
const CONSENT_KEY = `${appKebab}-history-consent`;
export const MAX_RECENTLY_VIEWED_IDS = 50;

export function getHistoryConsent(): HistoryConsentState {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(CONSENT_KEY);
    if (val === "granted" || val === "declined") return val;
    return null;
  } catch {
    return null;
  }
}

export function setHistoryConsent(state: Exclude<HistoryConsentState, null>): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(CONSENT_KEY, state);
    if (state === "declined") {
      localStorage.removeItem(HISTORY_KEY);
    }
  } catch {
    // noop
  }
}

/**
 * Returns up to 50 recently viewed product IDs (most recent first).
 */
export function getRecentlyViewedProductIds(): string[] {
  if (typeof window === "undefined") return [];
  if (getHistoryConsent() === "declined") return [];
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Normalize both plain string IDs and any legacy stored objects
    const normalized: string[] = [];
    const seen = new Set<string>();
    for (const entry of parsed) {
      const id =
        typeof entry === "string"
          ? entry.trim()
          : typeof entry?.id === "string"
            ? entry.id.trim()
            : "";
      if (id && !seen.has(id)) {
        seen.add(id);
        normalized.push(id);
      }
      if (normalized.length >= MAX_RECENTLY_VIEWED_IDS) break;
    }
    return normalized;
  } catch {
    return [];
  }
}

export function clearRecentlyViewedProducts(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // noop
  }
}

/**
 * Records a viewed product ID at index 0 and keeps at most 50 unique IDs (evicting the oldest).
 */
export function recordViewedProduct(productOrId: string | { id?: string } | null | undefined): void {
  if (typeof window === "undefined") return;
  if (getHistoryConsent() === "declined") return;

  const id =
    typeof productOrId === "string"
      ? productOrId.trim()
      : typeof productOrId?.id === "string"
        ? productOrId.id.trim()
        : "";
  if (!id) return;

  try {
    const existing = getRecentlyViewedProductIds().filter((existingId) => existingId !== id);
    const updated = [id, ...existing].slice(0, MAX_RECENTLY_VIEWED_IDS);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
  } catch {
    // noop
  }
}

/**
 * Tracks browser visits across sessions. Returns true when this browser has visited
 * in a prior session (or already recorded multi-visit / viewed-product activity).
 */
export function registerVisitAndCheckReturning(): boolean {
  if (typeof window === "undefined") return false;
  try {
    let currentSessionId = sessionStorage.getItem(SESSION_KEY);
    if (!currentSessionId) {
      currentSessionId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      sessionStorage.setItem(SESSION_KEY, currentSessionId);
    }

    const rawVisit = localStorage.getItem(VISIT_KEY);
    if (!rawVisit) {
      const initial: VisitRecord = {
        firstVisitedAt: Date.now(),
        lastSessionId: currentSessionId,
        visitCount: 1,
      };
      localStorage.setItem(VISIT_KEY, JSON.stringify(initial));
      return getRecentlyViewedProductIds().length > 0;
    }

    const parsed = JSON.parse(rawVisit) as VisitRecord;
    const isNewSession = parsed.lastSessionId !== currentSessionId;
    const nextCount = isNewSession ? (parsed.visitCount || 1) + 1 : parsed.visitCount || 1;

    if (isNewSession) {
      const updated: VisitRecord = {
        firstVisitedAt: parsed.firstVisitedAt || Date.now(),
        lastSessionId: currentSessionId,
        visitCount: nextCount,
      };
      localStorage.setItem(VISIT_KEY, JSON.stringify(updated));
    }

    return nextCount > 1 || getRecentlyViewedProductIds().length > 0;
  } catch {
    return false;
  }
}
