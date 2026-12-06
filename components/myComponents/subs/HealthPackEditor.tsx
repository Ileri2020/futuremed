"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Check, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface ProductOption {
  id: string;
  name: string;
}

interface EditableHealthPack {
  id: string;
  name: string;
  description: string;
  image?: string | null;
  customImage?: string | null;
  discount: number;
  categoryTag: string;
  products: ProductOption[];
}

interface HealthPackEditorProps {
  pack: EditableHealthPack | null;
  onSaved: () => void | Promise<void>;
}

export function HealthPackEditor({ pack, onSaved }: HealthPackEditorProps) {
  const [formData, setFormData] = useState({
    name: pack?.name || "",
    description: pack?.description || "",
    image: pack?.customImage || "",
    discount: String(pack?.discount ?? 10),
    categoryTag: pack?.categoryTag || "Health Pack",
  });
  const [selectedProducts, setSelectedProducts] = useState<ProductOption[]>(pack?.products || []);
  const [productQuery, setProductQuery] = useState("");
  const [productResults, setProductResults] = useState<ProductOption[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const query = productQuery.trim();
    if (query.length < 2) {
      setProductResults([]);
      return;
    }

    let cancelled = false;
    const timeout = setTimeout(async () => {
      setLoadingProducts(true);
      try {
        const response = await axios.get<ProductOption[]>("/api/dbhandler", {
          params: { model: "product", query, picker: "true", limit: 30 },
        });
        if (!cancelled) {
          setProductResults(Array.isArray(response.data) ? response.data : []);
        }
      } catch (error) {
        console.error("Failed to search products for health pack:", error);
        if (!cancelled) toast.error("Could not search products.");
      } finally {
        if (!cancelled) setLoadingProducts(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timeout);
    };
  }, [productQuery]);

  const toggleProduct = (product: ProductOption) => {
    setSelectedProducts((current) =>
      current.some((selected) => selected.id === product.id)
        ? current.filter((selected) => selected.id !== product.id)
        : [...current, product]
    );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (selectedProducts.length === 0) {
      toast.error("Add at least one product to this pack.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        discount: Number(formData.discount),
        productIds: selectedProducts.map((product) => product.id),
      };
      if (pack) {
        await axios.put(`/api/dbhandler?model=healthPack&id=${pack.id}`, payload);
      } else {
        await axios.post("/api/dbhandler?model=healthPack", payload);
      }
      toast.success(pack ? "Health pack updated." : "Health pack created.");
      await onSaved();
    } catch (error) {
      console.error("Failed to save health pack:", error);
      const message = axios.isAxiosError(error)
        ? error.response?.data?.error || "Could not save this health pack."
        : "Could not save this health pack.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="health-pack-name">Pack name</Label>
        <Input
          id="health-pack-name"
          value={formData.name}
          maxLength={120}
          onChange={(event) => setFormData({ ...formData, name: event.target.value })}
          required
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="health-pack-description">Description</Label>
        <Textarea
          id="health-pack-description"
          value={formData.description}
          maxLength={1000}
          onChange={(event) => setFormData({ ...formData, description: event.target.value })}
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="health-pack-category">Category label</Label>
          <Input
            id="health-pack-category"
            value={formData.categoryTag}
            maxLength={80}
            onChange={(event) => setFormData({ ...formData, categoryTag: event.target.value })}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="health-pack-discount">Discount (%)</Label>
          <Input
            id="health-pack-discount"
            type="number"
            min={0}
            max={100}
            step="0.1"
            value={formData.discount}
            onChange={(event) => setFormData({ ...formData, discount: event.target.value })}
            required
          />
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="health-pack-image">Pack image URL (optional)</Label>
        <Input
          id="health-pack-image"
          type="text"
          maxLength={2000}
          placeholder="Uses the first product image when blank"
          value={formData.image}
          onChange={(event) => setFormData({ ...formData, image: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="health-pack-product-search">Products in pack</Label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="health-pack-product-search"
            value={productQuery}
            onChange={(event) => setProductQuery(event.target.value)}
            placeholder="Search products to add..."
            className="pl-9"
          />
        </div>
        {selectedProducts.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {selectedProducts.map((product) => (
              <span
                key={product.id}
                className="inline-flex max-w-full items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs text-primary"
              >
                <span className="max-w-52 truncate">{product.name}</span>
                <button
                  type="button"
                  aria-label={`Remove ${product.name}`}
                  onClick={() => toggleProduct(product)}
                  className="rounded-full hover:bg-primary/10"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
        <div className="max-h-44 overflow-y-auto rounded-lg border">
          {loadingProducts ? (
            <p className="p-3 text-sm text-muted-foreground">Searching products...</p>
          ) : productQuery.trim().length < 2 ? (
            <p className="p-3 text-sm text-muted-foreground">Type at least two characters to find products.</p>
          ) : productResults.length === 0 ? (
            <p className="p-3 text-sm text-muted-foreground">No matching products.</p>
          ) : (
            productResults.map((product) => {
              const isSelected = selectedProducts.some((selected) => selected.id === product.id);
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => toggleProduct(product)}
                  className="flex w-full items-center justify-between gap-3 border-b p-3 text-left text-sm last:border-b-0 hover:bg-muted"
                >
                  <span className="truncate">{product.name}</span>
                  {isSelected ? <Check className="h-4 w-4 shrink-0 text-primary" /> : <Plus className="h-4 w-4 shrink-0" />}
                </button>
              );
            })
          )}
        </div>
        <p className="text-xs text-muted-foreground">{selectedProducts.length} selected</p>
      </div>
      <Button type="submit" className="w-full" disabled={saving}>
        {saving ? "Saving..." : pack ? "Save Health Pack" : "Create Health Pack"}
      </Button>
    </form>
  );
}
