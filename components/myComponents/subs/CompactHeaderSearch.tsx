"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import axios from "axios";
import {
  Search,
  Mic,
  Camera,
  X,
  HeartPulse,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { name } from "@/data/env";
import { useAppContext } from "@/hooks/useAppContext";
import { formatPrice, getProductPrice, type ProductWithStock } from "@/lib/stock-pricing";
import { cn } from "@/lib/utils";
import { SnapPrescription } from "./SnapPrescription";

interface SearchProduct extends ProductWithStock {
  images?: string[];
  brand?: { name?: string } | null;
  category?: { name?: string } | null;
  activeIngredients?: Array<{ name?: string }>;
}

/**
 * Compact top search strip for the homepage leading directly into the hero section.
 */
export function CompactHeaderSearch({ className }: { className?: string }) {
  const router = useRouter();
  const { user } = useAppContext();

  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<SearchProduct[]>([]);
  const [isOpen, setIsOpen] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);

  const containerRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const debounceRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close suggestions dropdown on outside click
  React.useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const runSearch = React.useCallback(async (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      const params = new URLSearchParams({
        model: "product",
        query: trimmed,
        include: "category,brand,stock,activeIngredients",
      });
      const res = await axios.get<SearchProduct[]>(`/api/dbhandler?${params.toString()}`);
      setResults(Array.isArray(res.data) ? res.data.slice(0, 8) : []);
    } catch (error) {
      console.error("CompactHeaderSearch fetch error:", error);
      setResults([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const next = e.target.value;
    setQuery(next);
    setIsOpen(true);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      runSearch(next);
    }, 250);
  };

  const handleClear = () => {
    setQuery("");
    setResults([]);
    inputRef.current?.focus();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setIsOpen(true);
      inputRef.current?.focus();
      return;
    }
    if (results.length === 1) {
      setIsOpen(false);
      router.push(`/products/${results[0].id}`);
      return;
    }
    setIsOpen(true);
    runSearch(trimmed);
  };

  return (
    <section
      aria-label={`Search ${name}`}
      className={cn("w-full max-w-screen-sm bg-background text-foreground", className)}
    >
      <div className="mx-auto w-full max-w-7xl px-4 py-3 md:px-6 md:py-4">
        {/* Search row: full-width pale green-gray field (~48px tall, 12px radius) */}
        <div ref={containerRef} className="relative w-full">
          <form
            role="search"
            onSubmit={handleSubmit}
            className="flex h-12 w-full shadow-md shadow-accent/60 items-center rounded-xl border border-border bg-primary/5 text-foreground transition-colors focus-within:border-primary focus-within:bg-background focus-within:ring-1 focus-within:ring-ring"
          >
            <Search
              aria-hidden="true"
              className="pointer-events-none ml-3.5 h-5 w-5 shrink-0 text-muted-foreground"
            />
            <input
              ref={inputRef}
              type="text"
              inputMode="search"
              autoComplete="off"
              value={query}
              onChange={handleQueryChange}
              onFocus={() => setIsOpen(true)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setIsOpen(false);
                  inputRef.current?.blur();
                }
              }}
              placeholder="Search medicines, vitamins, healthcare products…"
              aria-label={`Search ${name} products`}
              className="h-full w-full flex-1 bg-transparent px-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none md:text-base"
            />

            <div className="flex shrink-0 items-center gap-0.5 pr-1.5">
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Clear search"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                disabled
                aria-label="Voice search disabled"
                title="Voice search currently disabled"
                className="inline-flex h-8 w-8 cursor-not-allowed bg-foreground/5 items-center justify-center rounded-full text-muted-foreground/40"
              >
                <Mic className="h-4 w-4 text-foreground" />
              </button>

              <SnapPrescription>
                <button
                  type="button"
                  aria-label="Snap a prescription for AI search"
                  title="Snap or list prescription"
                  className="inline-flex h-8 w-8 items-center animate-pulse justify-center rounded-full text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Camera className="h-4 w-4" />
                </button>
              </SnapPrescription>
            </div>
          </form>

          {/* Live search suggestions panel */}
          {isOpen && (
            <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-md">
              {query.trim().length < 2 ? (
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-muted-foreground">
                  <span>Type at least 2 characters to match names, brands, ingredients, or categories.</span>
                  <Link
                    href="/store"
                    onClick={() => setIsOpen(false)}
                    className="inline-flex shrink-0 items-center gap-1 font-medium text-primary hover:underline"
                  >
                    <span>Browse</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              ) : isLoading ? (
                <div className="flex items-center justify-center gap-2 px-4 py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Searching products…</span>
                </div>
              ) : results.length > 0 ? (
                <div>
                  <div className="border-b border-border bg-muted/50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Suggestions
                  </div>
                  <ul className="max-h-72 divide-y divide-border overflow-y-auto">
                    {results.map((product) => {
                      const subtitleParts = [
                        product.brand?.name,
                        product.category?.name,
                        product.activeIngredients?.[0]?.name,
                      ].filter(Boolean);
                      const price = getProductPrice(product, user?.role) || 0;

                      return (
                        <li key={product.id}>
                          <Link
                            href={`/products/${product.id}`}
                            onClick={() => setIsOpen(false)}
                            className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-secondary/60"
                          >
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
                              {product.images?.[0] ? (
                                <img
                                  src={product.images[0]}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <HeartPulse className="h-5 w-5 text-muted-foreground" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-medium text-foreground">
                                {product.name}
                              </p>
                              {subtitleParts.length > 0 && (
                                <p className="truncate text-xs text-muted-foreground">
                                  {subtitleParts.join(" · ")}
                                </p>
                              )}
                            </div>
                            {price > 0 && (
                              <span className="shrink-0 text-sm font-semibold text-primary">
                                ₦{formatPrice(price)}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                  <Link
                    href="/store"
                    onClick={() => setIsOpen(false)}
                    className="flex items-center justify-center gap-1.5 border-t border-border bg-background px-4 py-2.5 text-sm font-medium text-primary transition-colors hover:bg-primary/5"
                  >
                    <span>Explore full catalog</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 px-4 py-6 text-center text-sm text-muted-foreground">
                  <p>No matching products found for “{query.trim()}”.</p>
                  <Link
                    href="/store"
                    onClick={() => setIsOpen(false)}
                    className="font-medium text-primary hover:underline"
                  >
                    Browse all healthcare products
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export default CompactHeaderSearch;
