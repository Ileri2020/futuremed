"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { toast } from "sonner";
import { Check, ChevronLeft, ChevronRight, Database, ImagePlus, Link2, Loader2, Upload } from "lucide-react";
import { ProductCard } from "@/components/myComponents/subs/productCard";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const PAGE_SIZE = 30;

interface CategoryOption {
  id: string;
  name: string;
}

function ProductTransferOptionsPanel({
  options,
  onChange,
  showPrice,
}: {
  options: ProductTransferOptions;
  onChange: (options: ProductTransferOptions) => void;
  showPrice: boolean;
}) {
  const fields: Array<{ key: keyof ProductTransferOptions; label: string }> = [
    { key: "includeImages", label: "Images" },
    { key: "includeDescription", label: "Description" },
    { key: "includeActiveIngredients", label: "Active ingredients / constituents" },
    { key: "includeHealthConcerns", label: "Health concerns" },
    { key: "includeUses", label: "Uses / patient groups" },
    { key: "includeSpecifications", label: "Product specifications and prescription details" },
    { key: "includeBrand", label: "Brand" },
    ...(showPrice ? [{ key: "includePrice" as const, label: "Price" }] : []),
  ];

  return (
    <div className="flex flex-wrap gap-4 rounded-md border p-3">
      {fields.map(({ key, label }) => (
        <label key={key} className="flex items-center gap-2 text-sm">
          <Checkbox
            checked={options[key]}
            onCheckedChange={(checked) => onChange({ ...options, [key]: checked === true })}
          />
          Copy {label.toLowerCase()}
        </label>
      ))}
    </div>
  );
}

interface MigrationProduct {
  id: string;
  name: string;
  description?: string | null;
  images?: string[];
  price?: number;
  category?: { name: string } | null;
  categoryId?: string;
  weight?: string | null;
  inventorySize?: string | null;
  barcode?: string | null;
}

interface MigrationCategory {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  healthConcern?: string[];
}

interface MigrationPack {
  id: string;
  name: string;
  description?: string | null;
  image?: string | null;
  productIds: string[];
  discount?: number;
  categoryTag?: string | null;
}

interface MigrationDoYouKnow {
  id: string;
  title: string;
  fact: string;
  advice?: string | null;
  categoryTag?: string | null;
  active: boolean;
  order: number;
}

interface ProductTransferOptions {
  includeImages: boolean;
  includeDescription: boolean;
  includePrice: boolean;
  includeActiveIngredients: boolean;
  includeHealthConcerns: boolean;
  includeUses: boolean;
  includeSpecifications: boolean;
  includeBrand: boolean;
}

interface MigrationMatch extends MigrationProduct {
  similarity: number;
}

interface MatchedProductLink {
  product: MigrationProduct;
  matches: MigrationMatch[];
}

interface LinkageBatchResponse {
  products: MigrationProduct[];
  matchedProducts: MatchedProductLink[];
  total: number;
  page: number;
  limit: number;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error || "Could not load migration data.");
  return payload as T;
}

async function postJson<T>(body: unknown): Promise<T> {
  const response = await fetch("/api/admin/database-migration", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error || "Migration request failed.");
  return payload as T;
}

function useMigrationList<T>(
  section: string,
  page: number,
  query: string,
  categoryId = "",
  enabled = true
) {
  const [items, setItems] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      section,
      page: String(page),
      limit: String(PAGE_SIZE),
    });
    if (query.trim()) params.set("q", query.trim());
    if (categoryId) params.set("categoryId", categoryId);

    getJson<Record<string, unknown>>(`/api/admin/database-migration?${params}`)
      .then((payload) => {
        if (!active) return;
        const key = section === "categories"
          ? "categories"
          : section === "packs"
            ? "packs"
            : section === "doYouKnow"
              ? "doYouKnows"
              : "products";
        setItems(Array.isArray(payload[key]) ? (payload[key] as T[]) : []);
        setTotal(typeof payload.total === "number" ? payload.total : 0);
      })
      .catch((error) => {
        if (active) {
          setItems([]);
          toast.error(error instanceof Error ? error.message : "Could not load migration data.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [section, page, query, categoryId, refreshKey, enabled]);

  return { items, total, loading, refresh };
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Database className="h-5 w-5 text-primary" />
          {title}
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  );
}

function Pager({
  page,
  total,
  onChange,
}: {
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="flex items-center justify-between gap-3 border-t pt-3">
      <p className="text-sm text-muted-foreground">
        Page {page} of {pages} · {total} records
      </p>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="mr-1 h-4 w-4" /> Previous
        </Button>
        <Button type="button" variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function useSelection() {
  const [selected, setSelected] = useState<string[]>([]);
  const toggle = (id: string) =>
    setSelected((current) => {
      if (current.includes(id)) return current.filter((value) => value !== id);
      if (current.length >= PAGE_SIZE) {
        toast.error(`Select no more than ${PAGE_SIZE} items at a time.`);
        return current;
      }
      return [...current, id];
    });
  const clear = () => setSelected([]);
  return { selected, toggle, clear };
}

function FilterRow({
  query,
  onQueryChange,
  categoryId,
  onCategoryChange,
  categories,
  categoryPlaceholder = "All categories",
}: {
  query: string;
  onQueryChange: (value: string) => void;
  categoryId?: string;
  onCategoryChange?: (value: string) => void;
  categories?: CategoryOption[];
  categoryPlaceholder?: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(220px,320px)]">
      <Input value={query} onChange={(event) => onQueryChange(event.target.value)} placeholder="Search by name..." />
      {onCategoryChange && (
        <Select value={categoryId || "all"} onValueChange={(value) => onCategoryChange(value === "all" ? "" : value)}>
          <SelectTrigger aria-label="Filter by category">
            <SelectValue placeholder={categoryPlaceholder} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{categoryPlaceholder}</SelectItem>
            {(categories || []).map((category) => (
              <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

function TargetLinkCard({
  product,
  matches,
  selectedId,
  onSelect,
}: {
  product: MigrationProduct;
  matches: MigrationMatch[];
  selectedId?: string;
  onSelect: (targetProductId: string, sourceProductId: string) => void;
}) {
  return (
    <Card className="overflow-hidden rounded-2xl border-accent/25 bg-gradient-to-br from-background/5 via-accent/10 to-accent/20 shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="text-base font-bold">{product.name}</CardTitle>
            <CardDescription className="mt-1">{product.category?.name || "Uncategorized"}</CardDescription>
            <p className="mt-1 text-sm font-bold text-primary">
              Destination price: {product.price == null ? "—" : `₦${Math.round(product.price).toLocaleString()}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {!product.images?.length && (
              <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                Missing image
              </span>
            )}
            {!product.description?.trim() && (
              <span className="rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                Missing description
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Up to 3 legacy product matches
        </p>
        <div className="grid gap-3 md:grid-cols-3">
          {matches.map((match, index) => {
            const selected = selectedId === match.id;
            return (
              <label
                key={match.id}
                className={`relative flex cursor-pointer flex-col gap-3 rounded-xl border p-3 transition-colors ${
                  selected
                    ? "border-primary/50 bg-primary/10 shadow-sm"
                    : "border-border/70 bg-background/70 hover:border-accent/40 hover:bg-accent/5"
                }`}
              >
                <span className="flex items-start gap-2.5">
                  <input
                    type="radio"
                    name={`match-${product.id}`}
                    checked={selectedId === match.id}
                    onChange={() => onSelect(product.id, match.id)}
                    className="mt-1 accent-primary"
                  />
                  <Image
                    src={match.images?.[0] || "/placeholder.png"}
                    alt=""
                    width={64}
                    height={64}
                    unoptimized
                    className="h-16 w-16 shrink-0 rounded-lg border border-border/70 bg-background object-contain p-1"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold uppercase tracking-wide text-muted-foreground">
                      Suggestion {index + 1}
                    </span>
                    <span className="mt-1 block line-clamp-2 text-sm font-semibold text-foreground">{match.name}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      {match.category?.name || "Uncategorized"}
                    </span>
                  </span>
                </span>
                <span className="mt-auto flex items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
                  <span className="font-semibold text-primary">{Math.round(match.similarity * 100)}% name similarity</span>
                  {match.price != null ? <span className="font-medium text-foreground">₦{Math.round(match.price).toLocaleString()}</span> : null}
                </span>
                {match.description?.trim() ? (
                  <span className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">{match.description}</span>
                ) : null}
              </label>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function useProductLinkage(query: string, threshold: number, enabled: boolean) {
  const [items, setItems] = useState<MatchedProductLink[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [hasMoreCandidates, setHasMoreCandidates] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const itemsRef = useRef<MatchedProductLink[]>([]);
  const nextCandidatePageRef = useRef(1);
  const hasMoreCandidatesRef = useRef(true);
  const loadingRef = useRef(false);
  const generationRef = useRef(0);

  const scanUntil = useCallback(async (requiredMatches: number, generation: number, reset = false) => {
    if (loadingRef.current && !reset) return;
    loadingRef.current = true;
    setLoading(true);
    let loaded = reset ? [] : itemsRef.current;
    let candidatePage = reset ? 1 : nextCandidatePageRef.current;
    let canContinue = reset ? true : hasMoreCandidatesRef.current;

    try {
      while (loaded.length < requiredMatches && canContinue && generation === generationRef.current) {
        const params = new URLSearchParams({
          section: "linkage",
          page: String(candidatePage),
          limit: String(PAGE_SIZE),
          threshold: String(threshold),
        });
        if (query.trim()) params.set("q", query.trim());
        const batch = await getJson<LinkageBatchResponse>(`/api/admin/database-migration?${params}`);
        if (generation !== generationRef.current) return;
        loaded = [...loaded, ...batch.matchedProducts];
        candidatePage = batch.page + 1;
        canContinue = batch.products.length > 0 && batch.page * batch.limit < batch.total;

        itemsRef.current = loaded;
        nextCandidatePageRef.current = candidatePage;
        hasMoreCandidatesRef.current = canContinue;
        setItems(loaded);
        setHasMoreCandidates(canContinue);
      }
    } catch (error) {
      if (generation === generationRef.current) {
        hasMoreCandidatesRef.current = false;
        setHasMoreCandidates(false);
        toast.error(error instanceof Error ? error.message : "Could not search for product matches.");
      }
    } finally {
      if (generation === generationRef.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  }, [query, threshold]);

  useEffect(() => {
    const generation = ++generationRef.current;
    itemsRef.current = [];
    nextCandidatePageRef.current = 1;
    hasMoreCandidatesRef.current = true;
    loadingRef.current = false;
    setItems([]);
    setPage(1);
    setLoading(false);
    setHasMoreCandidates(true);
    if (enabled) void scanUntil(PAGE_SIZE, generation, true);

    return () => {
      if (generationRef.current === generation) generationRef.current += 1;
    };
  }, [enabled, refreshKey, scanUntil]);

  const nextPage = useCallback(async () => {
    if (loadingRef.current) return;
    const nextPageStart = page * PAGE_SIZE;
    const requiredMatches = nextPageStart + PAGE_SIZE;
    if (itemsRef.current.length < requiredMatches && hasMoreCandidatesRef.current) {
      await scanUntil(requiredMatches, generationRef.current);
    }
    if (itemsRef.current.length > nextPageStart) setPage((current) => current + 1);
  }, [page, scanUntil]);

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), []);
  const hasNextPage = items.length > page * PAGE_SIZE || hasMoreCandidates;

  return {
    items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    page,
    previousPage: () => setPage((current) => Math.max(1, current - 1)),
    nextPage,
    hasNextPage,
    loading,
    refresh,
  };
}

export default function DatabaseMigrationWorkspace() {
  const [selectedSection, setSelectedSection] = useState("shopkite");
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [legacyCategories, setLegacyCategories] = useState<CategoryOption[]>([]);
  const [shopkiteFile, setShopkiteFile] = useState<File | null>(null);
  const [importPrices, setImportPrices] = useState(false);
  const [shopkiteBusy, setShopkiteBusy] = useState(false);
  const [shopkiteSalesFile, setShopkiteSalesFile] = useState<File | null>(null);
  const [shopkiteSalesBusy, setShopkiteSalesBusy] = useState(false);
  const [linkQuery, setLinkQuery] = useState("");
  const [linkSearchQuery, setLinkSearchQuery] = useState("");
  const [linkSimilarityThreshold, setLinkSimilarityThreshold] = useState(40);
  const [selectedLinkOptions, setSelectedLinkOptions] = useState<Record<string, string>>({});
  const [bulkLinkBusy, setBulkLinkBusy] = useState(false);
  const [productTransferOptions, setProductTransferOptions] = useState<ProductTransferOptions>({
    includeImages: true,
    includeDescription: true,
    includePrice: false,
    includeActiveIngredients: false,
    includeHealthConcerns: false,
    includeUses: false,
    includeSpecifications: false,
    includeBrand: false,
  });
  const [productQuery, setProductQuery] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productPage, setProductPage] = useState(1);
  const [categoryQuery, setCategoryQuery] = useState("");
  const [categoryPage, setCategoryPage] = useState(1);
  const [doYouKnowQuery, setDoYouKnowQuery] = useState("");
  const [doYouKnowPage, setDoYouKnowPage] = useState(1);
  const [packQuery, setPackQuery] = useState("");
  const [packPage, setPackPage] = useState(1);
  const [qualityQuery, setQualityQuery] = useState("");
  const [qualityCategory, setQualityCategory] = useState("");
  const [qualityPage, setQualityPage] = useState(1);
  const [busyAction, setBusyAction] = useState(false);
  const productSelection = useSelection();
  const categorySelection = useSelection();
  const packSelection = useSelection();
  const doYouKnowSelection = useSelection();

  useEffect(() => {
    const timer = setTimeout(() => setLinkSearchQuery(linkQuery), 300);
    return () => clearTimeout(timer);
  }, [linkQuery]);

  useEffect(() => {
    setSelectedLinkOptions({});
  }, [linkSearchQuery, linkSimilarityThreshold]);

  const linkage = useProductLinkage(linkSearchQuery, linkSimilarityThreshold, selectedSection === "linkage");
  const products = useMigrationList<MigrationProduct>("products", productPage, productQuery, productCategory, selectedSection === "products");
  const importedCategories = useMigrationList<MigrationCategory>("categories", categoryPage, categoryQuery, "", selectedSection === "categories");
  const packs = useMigrationList<MigrationPack>("packs", packPage, packQuery, "", selectedSection === "packs");
  const doYouKnows = useMigrationList<MigrationDoYouKnow>("doYouKnow", doYouKnowPage, doYouKnowQuery, "", selectedSection === "doYouKnow");
  const quality = useMigrationList<MigrationProduct>("quality", qualityPage, qualityQuery, qualityCategory, selectedSection === "quality");

  useEffect(() => {
    getJson<{ categories: CategoryOption[]; legacyCategories: CategoryOption[] }>(
      "/api/admin/database-migration?section=lookups"
    )
      .then((data) => {
        setCategories(data.categories);
        setLegacyCategories(data.legacyCategories);
      })
      .catch((error) => toast.error(error instanceof Error ? error.message : "Could not load category filters."));
  }, []);

  const importShopkite = async () => {
    if (!shopkiteFile) {
      toast.error("Choose the Shopkite products CSV first.");
      return;
    }
    setShopkiteBusy(true);
    try {
      const data = new FormData();
      data.set("file", shopkiteFile);
      data.set("importPrices", String(importPrices));
      const response = await fetch("/api/admin/database-migration?section=shopkite", {
        method: "POST",
        body: data,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Shopkite inventory import failed.");
      toast.success(
        `Imported ${result.imported} stock rows; skipped ${result.skipped}; preserved ${result.preservedWithoutStock} source-only rows.`
      );
      if (!result.pricesImported) toast.info("CSV selling and cost prices were not imported.");
      if (!result.sourceCreatedDatesAvailable || !result.sourceModifiedDatesAvailable) {
        toast.info("The CSV has no creation/modification date columns; database defaults were used.");
      }
      if (result.errors?.length) toast.error(result.errors.slice(0, 3).join(" "));
      setShopkiteFile(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Shopkite inventory import failed.");
    } finally {
      setShopkiteBusy(false);
    }
  };

  const importShopkiteSales = async () => {
    if (!shopkiteSalesFile) {
      toast.error("Choose a Shopkite sales CSV first.");
      return;
    }
    setShopkiteSalesBusy(true);
    try {
      const data = new FormData();
      data.set("file", shopkiteSalesFile);
      const response = await fetch("/api/admin/database-migration?section=shopkite-sales", {
        method: "POST",
        body: data,
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result?.error || "Shopkite sales import failed.");
      toast.success(`Imported ${result.imported} receipts; skipped ${result.skipped} already imported receipts.`);
      if (result.unmatchedProducts?.length) {
        toast.warning(
          `Some sale lines were saved by product name but could not be linked to a unique catalog product: ${result.unmatchedProducts.slice(0, 5).join(", ")}${result.unmatchedProducts.length > 5 ? "…" : ""}`
        );
      }
      if (result.errors?.length) toast.error(result.errors.slice(0, 3).join(" "));
      setShopkiteSalesFile(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Shopkite sales import failed.");
    } finally {
      setShopkiteSalesBusy(false);
    }
  };

  const runImport = async (
    action: string,
    ids: string[],
    key: "sourceProductIds" | "sourceCategoryIds" | "sourcePackIds" | "sourceDoYouKnowIds",
    clear: () => void,
    refresh: () => void,
    extraBody: Record<string, unknown> = {}
  ) => {
    if (!ids.length) {
      toast.error("Select at least one item.");
      return;
    }
    setBusyAction(true);
    try {
      const result = await postJson<{
        imported?: string[] | number;
        skipped?: string[] | number;
        errors?: string[];
      }>({
        action,
        [key]: ids,
        ...extraBody,
      });
      const importedCount = typeof result.imported === "number" ? result.imported : result.imported?.length ?? 0;
      const skippedCount = typeof result.skipped === "number" ? result.skipped : result.skipped?.length ?? 0;
      toast.success(`Imported ${importedCount}; skipped ${skippedCount}.`);
      if (result.errors?.length) toast.error(result.errors.slice(0, 3).join(" "));
      clear();
      refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed.");
    } finally {
      setBusyAction(false);
    }
  };

  const selectLinkOption = (targetProductId: string, sourceProductId: string) => {
    const alreadySelectedFor = Object.entries(selectedLinkOptions).find(
      ([targetId, sourceId]) => targetId !== targetProductId && sourceId === sourceProductId
    );
    if (alreadySelectedFor) {
      toast.error("A legacy product can only be linked to one destination product.");
      return;
    }

    setSelectedLinkOptions((current) => {
      if (current[targetProductId] === sourceProductId) return current;
      if (!current[targetProductId] && Object.keys(current).length >= PAGE_SIZE) {
        toast.error(`Select no more than ${PAGE_SIZE} product matches at a time.`);
        return current;
      }
      return { ...current, [targetProductId]: sourceProductId };
    });
  };

  const submitProductLinks = async () => {
    const links = Object.entries(selectedLinkOptions).map(([targetProductId, sourceProductId]) => ({
      targetProductId,
      sourceProductId,
    }));
    if (!links.length) {
      toast.error("Choose a legacy match for at least one product first.");
      return;
    }

    setBulkLinkBusy(true);
    try {
      const result = await postJson<{
        linked: string[];
        errors: Array<{ targetProductId: string; error: string }>;
      }>({
        action: "link-products",
        links,
        ...productTransferOptions,
      });
      if (result.linked.length) {
        toast.success(`Linked ${result.linked.length} product${result.linked.length === 1 ? "" : "s"}.`);
        setSelectedLinkOptions({});
        linkage.refresh();
      }
      if (result.errors.length) {
        toast.error(`${result.errors.length} product link${result.errors.length === 1 ? "" : "s"} failed. ${result.errors[0].error}`);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not link selected products.");
    } finally {
      setBulkLinkBusy(false);
    }
  };

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-8">
      <header className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">Database migration</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Move inventory and catalog data from Shopkite and the previous database. Product lists are paginated to 30 items.
          Product prices are excluded unless you explicitly enable or select price copying.
        </p>
      </header>

      <div className="max-w-md space-y-2">
        <Label htmlFor="migration-section">Choose a migration section</Label>
        <Select value={selectedSection} onValueChange={setSelectedSection}>
          <SelectTrigger id="migration-section">
            <SelectValue placeholder="Select a section" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="shopkite">Shopkite inventory migration</SelectItem>
            <SelectItem value="shopkiteSales">Shopkite sales records import</SelectItem>
            <SelectItem value="linkage">Products linkage</SelectItem>
            <SelectItem value="products">Products import</SelectItem>
            <SelectItem value="categories">Categories import</SelectItem>
            <SelectItem value="doYouKnow">Do You Know import</SelectItem>
            <SelectItem value="packs">Pack sales import</SelectItem>
            <SelectItem value="quality">Products missing image or price</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {selectedSection === "shopkite" && (
      <SectionCard
        title="Shopkite inventory migration"
        description="Import every Shopkite CSV row into the unified product and stock schema. Quantities, expiry, barcode, size, and minimum quantity are retained. The CSV selling price updates the product catalog price and stock retail price when price import is enabled."
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            type="file"
            accept=".csv,text/csv"
            aria-label="Shopkite exported products CSV"
            onChange={(event) => setShopkiteFile(event.target.files?.[0] || null)}
          />
          <Button type="button" disabled={!shopkiteFile || shopkiteBusy} onClick={importShopkite}>
            {shopkiteBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Import inventory
          </Button>
        </div>
        {shopkiteFile && <p className="text-sm text-muted-foreground">Selected: {shopkiteFile.name}</p>}
        <label className="flex items-start gap-2 text-sm">
          <Checkbox checked={importPrices} onCheckedChange={(value) => setImportPrices(value === true)} />
          <span>Import selling and cost prices from this CSV (disabled by default).</span>
        </label>
        <p className="text-xs text-muted-foreground">
          Re-imported rows are skipped safely, while identical separate rows are retained as separate stock batches. Nameless products receive a row-specific placeholder name; rows without inventory details are preserved in the import log.
        </p>
        <p className="rounded-lg border border-accent/20 bg-accent/5 p-3 text-xs leading-relaxed text-muted-foreground">
          Imported products are assigned to the <strong>Shopkite Inventory</strong> category. The Products linkage section uses that category to find products missing images or descriptions and match them with the previous database.
        </p>
      </SectionCard>
      )}

      {selectedSection === "shopkiteSales" && (
      <SectionCard
        title="Shopkite sales records import"
        description="Import Shopkite sale records as paid in-store sales, grouped by receipt and sale time. Existing sales are deduplicated by receipt and timestamp, so uploading the same report again will not add them twice."
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Input
            type="file"
            accept=".csv,text/csv"
            aria-label="Shopkite exported sale records CSV"
            onChange={(event) => setShopkiteSalesFile(event.target.files?.[0] || null)}
          />
          <Button type="button" disabled={!shopkiteSalesFile || shopkiteSalesBusy} onClick={importShopkiteSales}>
            {shopkiteSalesBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Import sales
          </Button>
        </div>
        {shopkiteSalesFile && <p className="text-sm text-muted-foreground">Selected: {shopkiteSalesFile.name}</p>}
        <p className="text-xs text-muted-foreground">
          Sale totals, quantities, receipt numbers, customer names, categories, sale types, and timestamps are retained. Sale lines are linked only when a unique product name match exists; unmatched or ambiguous lines are still recorded by name and reported after import.
        </p>
        <p className="text-xs text-muted-foreground">
          The inventory CSV importer also skips previously imported rows using stable row fingerprints, so re-uploading either Shopkite document does not create duplicate inventory or sales records.
        </p>
      </SectionCard>
      )}

      {selectedSection === "linkage" && (
      <SectionCard
        title="Products linkage"
        description={`Match incomplete products in the Shopkite Inventory category to up to three useful legacy candidates with at least ${linkSimilarityThreshold}% name similarity. Results show 30 matched products per page and scan candidates in batches of 30 only as needed.`}
      >
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px]">
          <Input
            value={linkQuery}
            onChange={(event) => setLinkQuery(event.target.value)}
            placeholder="Search Shopkite product names..."
            aria-label="Search Shopkite products for linkage"
          />
          <label className="flex items-center gap-2 text-sm font-medium">
            <span className="shrink-0">Name similarity</span>
            <Input
              type="number"
              min={0}
              max={100}
              step={1}
              value={linkSimilarityThreshold}
              onChange={(event) => {
                const value = Number(event.target.value);
                if (Number.isInteger(value) && value >= 0 && value <= 100) {
                  setLinkSimilarityThreshold(value);
                }
              }}
              aria-label="Minimum name similarity percentage"
              className="w-20"
            />
            <span>%</span>
          </label>
        </div>
        <ProductTransferOptionsPanel
          options={productTransferOptions}
          onChange={setProductTransferOptions}
          showPrice
        />
        {linkage.loading && linkage.items.length === 0 ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            Searching eligible products in batches of 30...
          </div>
        ) : (
          <div className="space-y-4">
            {linkage.items.map(({ product, matches }) => (
              <TargetLinkCard
                key={product.id}
                product={product}
                matches={matches}
                selectedId={selectedLinkOptions[product.id]}
                onSelect={selectLinkOption}
              />
            ))}
            {!linkage.items.length && (
              <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
                No eligible Shopkite products with a legacy match were found.
              </p>
            )}
            {linkage.items.length > 0 && (
              <>
                <div className="flex items-center justify-between gap-3 border-t pt-3">
                  <p className="text-sm text-muted-foreground">
                    Page {linkage.page} · {linkage.items.length} matched product{linkage.items.length === 1 ? "" : "s"}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={linkage.page <= 1 || linkage.loading || bulkLinkBusy}
                      onClick={linkage.previousPage}
                    >
                      <ChevronLeft className="mr-1 h-4 w-4" /> Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={!linkage.hasNextPage || linkage.loading || bulkLinkBusy}
                      onClick={linkage.nextPage}
                    >
                      {linkage.loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null}
                      Next <ChevronRight className="ml-1 h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-3 rounded-xl border border-accent/20 bg-accent/5 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-muted-foreground">
                    {Object.keys(selectedLinkOptions).length} product match{Object.keys(selectedLinkOptions).length === 1 ? "" : "es"} selected across loaded pages.
                    {" "}Select one suggestion per product; nothing is selected by default.
                  </p>
                  <Button
                    type="button"
                    disabled={bulkLinkBusy || Object.keys(selectedLinkOptions).length === 0}
                    onClick={submitProductLinks}
                    className="shrink-0 gap-2"
                  >
                    {bulkLinkBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
                    Link selected products
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </SectionCard>
      )}

      {selectedSection === "products" && (
      <SectionCard
        title="Products import"
        description="Select products missing from the destination database. Their source category is created if needed; product prices are never copied."
      >
        <FilterRow
          query={productQuery}
          onQueryChange={(value) => { setProductQuery(value); setProductPage(1); }}
          categoryId={productCategory}
          onCategoryChange={(value) => { setProductCategory(value); setProductPage(1); }}
          categories={legacyCategories}
        />
        <ProductTransferOptionsPanel
          options={productTransferOptions}
          onChange={setProductTransferOptions}
          showPrice={false}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{productSelection.selected.length} selected</p>
          <Button
            type="button"
            disabled={busyAction || !productSelection.selected.length}
            onClick={() => runImport(
              "import-products",
              productSelection.selected,
              "sourceProductIds",
              productSelection.clear,
              products.refresh,
              { ...productTransferOptions }
            )}
          >
            {busyAction ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            Import selected products
          </Button>
        </div>
        {products.loading ? <p className="text-sm text-muted-foreground">Loading legacy products...</p> : (
          <div className="space-y-3">
            {products.items.map((product) => (
              <label key={product.id} className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
                <Checkbox checked={productSelection.selected.includes(product.id)} onCheckedChange={() => productSelection.toggle(product.id)} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{product.name}</p>
                  <p className="text-sm text-muted-foreground">{product.category?.name || "Uncategorized"}</p>
                  {product.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{product.description}</p>}
                </div>
              </label>
            ))}
            {!products.items.length && <p className="text-sm text-muted-foreground">No unimported products match these filters.</p>}
            <Pager page={productPage} total={products.total} onChange={setProductPage} />
          </div>
        )}
      </SectionCard>
      )}

      {selectedSection === "categories" && (
      <SectionCard
        title="Categories import"
        description="Import category records only. This does not create products; use Products import for explicit product migration, where each new product starts with a zero price."
      >
        <FilterRow
          query={categoryQuery}
          onQueryChange={(value) => { setCategoryQuery(value); setCategoryPage(1); }}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{categorySelection.selected.length} selected</p>
          <Button
            type="button"
            disabled={busyAction || !categorySelection.selected.length}
            onClick={() => runImport("import-categories", categorySelection.selected, "sourceCategoryIds", categorySelection.clear, importedCategories.refresh)}
          >
            <Upload className="mr-2 h-4 w-4" /> Import selected categories
          </Button>
        </div>
        {importedCategories.loading ? <p className="text-sm text-muted-foreground">Loading legacy categories...</p> : (
          <div className="space-y-3">
            {importedCategories.items.map((category) => (
              <label key={category.id} className="flex cursor-pointer items-center gap-3 rounded-md border p-3">
                <Checkbox checked={categorySelection.selected.includes(category.id)} onCheckedChange={() => categorySelection.toggle(category.id)} />
                <span className="font-medium">{category.name}</span>
                {category.description && <span className="truncate text-sm text-muted-foreground">{category.description}</span>}
              </label>
            ))}
            {!importedCategories.items.length && <p className="text-sm text-muted-foreground">No unimported categories match this search.</p>}
            <Pager page={categoryPage} total={importedCategories.total} onChange={setCategoryPage} />
          </div>
        )}
      </SectionCard>
      )}

      {selectedSection === "doYouKnow" && (
      <SectionCard
        title="Do You Know import"
        description="Import legacy pharmacy facts and advice. Existing destination facts with the same title are skipped, so repeating an import will not create duplicates."
      >
        <FilterRow
          query={doYouKnowQuery}
          onQueryChange={(value) => { setDoYouKnowQuery(value); setDoYouKnowPage(1); }}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{doYouKnowSelection.selected.length} selected</p>
          <Button
            type="button"
            disabled={busyAction || !doYouKnowSelection.selected.length}
            onClick={() => runImport(
              "import-do-you-knows",
              doYouKnowSelection.selected,
              "sourceDoYouKnowIds",
              doYouKnowSelection.clear,
              doYouKnows.refresh
            )}
          >
            <Upload className="mr-2 h-4 w-4" /> Import selected facts
          </Button>
        </div>
        {doYouKnows.loading ? <p className="text-sm text-muted-foreground">Loading legacy facts...</p> : (
          <div className="space-y-3">
            {doYouKnows.items.map((item) => (
              <label key={item.id} className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
                <Checkbox
                  checked={doYouKnowSelection.selected.includes(item.id)}
                  onCheckedChange={() => doYouKnowSelection.toggle(item.id)}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{item.title}</span>
                  {item.categoryTag && <span className="block text-xs text-muted-foreground">{item.categoryTag}</span>}
                  <span className="mt-1 block text-sm">{item.fact}</span>
                  {item.advice && <span className="mt-1 block text-xs text-muted-foreground">Advice: {item.advice}</span>}
                </span>
              </label>
            ))}
            {!doYouKnows.items.length && <p className="text-sm text-muted-foreground">No unimported facts match this search.</p>}
            <Pager page={doYouKnowPage} total={doYouKnows.total} onChange={setDoYouKnowPage} />
          </div>
        )}
      </SectionCard>
      )}

      {selectedSection === "packs" && (
      <SectionCard
        title="Pack sales import"
        description="Import legacy Health Packs. Any referenced legacy products not already mapped are imported with their categories and without prices."
      >
        <FilterRow
          query={packQuery}
          onQueryChange={(value) => { setPackQuery(value); setPackPage(1); }}
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">{packSelection.selected.length} selected</p>
          <Button
            type="button"
            disabled={busyAction || !packSelection.selected.length}
            onClick={() => runImport("import-packs", packSelection.selected, "sourcePackIds", packSelection.clear, packs.refresh)}
          >
            <Upload className="mr-2 h-4 w-4" /> Import selected packs
          </Button>
        </div>
        {packs.loading ? <p className="text-sm text-muted-foreground">Loading legacy packs...</p> : (
          <div className="space-y-3">
            {packs.items.map((pack) => (
              <label key={pack.id} className="flex cursor-pointer items-start gap-3 rounded-md border p-3">
                <Checkbox checked={packSelection.selected.includes(pack.id)} onCheckedChange={() => packSelection.toggle(pack.id)} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{pack.name}</span>
                  <span className="block text-sm text-muted-foreground">
                    {pack.productIds?.length || 0} referenced products · {pack.categoryTag || "Health Pack"}
                  </span>
                  {pack.description && <span className="mt-1 block line-clamp-2 text-xs text-muted-foreground">{pack.description}</span>}
                </span>
              </label>
            ))}
            {!packs.items.length && <p className="text-sm text-muted-foreground">No unimported packs match this search.</p>}
            <Pager page={packPage} total={packs.total} onChange={setPackPage} />
          </div>
        )}
      </SectionCard>
      )}

      {selectedSection === "quality" && (
      <SectionCard
        title="Products missing an image or price"
        description="Review destination products using their product cards, then fill missing images and prices inline. This list is paginated and searchable."
      >
        <FilterRow
          query={qualityQuery}
          onQueryChange={(value) => { setQualityQuery(value); setQualityPage(1); }}
          categoryId={qualityCategory}
          onCategoryChange={(value) => { setQualityCategory(value); setQualityPage(1); }}
          categories={categories}
        />
        {quality.loading ? <p className="text-sm text-muted-foreground">Loading products needing attention...</p> : (
          <div className="grid gap-4 lg:grid-cols-2">
            {quality.items.map((product) => (
              <QualityProductEditor key={product.id} product={product} onSaved={quality.refresh} />
            ))}
            {!quality.items.length && <p className="text-sm text-muted-foreground">No products need image or price updates.</p>}
            <div className="lg:col-span-2">
              <Pager page={qualityPage} total={quality.total} onChange={setQualityPage} />
            </div>
          </div>
        )}
      </SectionCard>
      )}
    </main>
  );
}

function QualityProductEditor({ product, onSaved }: { product: MigrationProduct; onSaved: () => void }) {
  const [imageUrl, setImageUrl] = useState(product.images?.[0] || "");
  const [price, setPrice] = useState(product.price && product.price > 0 ? String(product.price) : "");
  const [saving, setSaving] = useState(false);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      await postJson({
        action: "update-quality-product",
        productId: product.id,
        imageUrl,
        ...(price.trim() ? { price: Number(price) } : {}),
      });
      toast.success(`${product.name} updated.`);
      onSaved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update product.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardContent className="space-y-4 p-3">
        <ProductCard product={product} orientation="horizontal" variant="compact" />
        <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor={`quality-image-${product.id}`}>Image URL</Label>
            <div className="relative">
              <ImagePlus className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`quality-image-${product.id}`}
                value={imageUrl}
                onChange={(event) => setImageUrl(event.target.value)}
                maxLength={2000}
                placeholder="https://..."
                className="pl-9"
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`quality-price-${product.id}`}>Price</Label>
            <Input
              id={`quality-price-${product.id}`}
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
              placeholder="Leave blank to keep current price"
            />
          </div>
          {product.description && (
            <div className="sm:col-span-2">
              <Label htmlFor={`quality-description-${product.id}`}>Description</Label>
              <Textarea id={`quality-description-${product.id}`} value={product.description} readOnly className="mt-1 min-h-16" />
            </div>
          )}
          <Button type="submit" className="sm:col-span-2" disabled={saving}>
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
            Save inline changes
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
