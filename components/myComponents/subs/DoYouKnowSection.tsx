"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import Autoplay from "embla-carousel-autoplay";
import axios from "axios";
import { ArrowRight, Edit3, Lightbulb, MessageCircle, Plus, ShieldAlert, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppContext } from "@/hooks/useAppContext";

interface DoYouKnowItem {
  id: string;
  title: string;
  fact: string;
  advice?: string;
  categoryTag: string;
  order?: number;
}

export function DoYouKnowSection() {
  const { user } = useAppContext();
  const canManage = user?.role === "admin" || user?.role === "staff";
  const [items, setItems] = useState<DoYouKnowItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<DoYouKnowItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    fact: "",
    advice: "",
    categoryTag: "Pharmacy Tip",
    order: 0,
  });
  const autoplay = useRef(Autoplay({ delay: 4500, stopOnInteraction: false }));

  const fetchFacts = useCallback(async () => {
    try {
      const res = await fetch("/api/dbhandler?model=doYouKnow&limit=12");
      if (!res.ok) throw new Error("Failed to load Do You Know items.");
      const data = await res.json();
      if (Array.isArray(data)) setItems(data);
    } catch (err) {
      console.error("Failed to fetch Do You Know items:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFacts();
  }, [fetchFacts]);

  const openCreateDialog = () => {
    setEditingItem(null);
    setFormData({
      title: "",
      fact: "",
      advice: "",
      categoryTag: "Pharmacy Tip",
      order: items.length,
    });
    setDialogOpen(true);
  };

  const openEditDialog = (item: DoYouKnowItem) => {
    setEditingItem(item);
    setFormData({
      title: item.title,
      fact: item.fact,
      advice: item.advice || "",
      categoryTag: item.categoryTag || "Pharmacy Tip",
      order: item.order || 0,
    });
    setDialogOpen(true);
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...formData, id: editingItem?.id };
      if (editingItem) {
        await axios.put("/api/dbhandler?model=doYouKnow", payload);
      } else {
        await axios.post("/api/dbhandler?model=doYouKnow", payload);
      }
      toast.success(editingItem ? "Pharmacy fact updated." : "Pharmacy fact added.");
      setDialogOpen(false);
      await fetchFacts();
    } catch (error) {
      console.error("Failed to save Do You Know item:", error);
      toast.error("Could not save this pharmacy fact.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: DoYouKnowItem) => {
    if (!confirm(`Delete the pharmacy fact "${item.title}"?`)) return;
    try {
      await axios.delete(`/api/dbhandler?model=doYouKnow&id=${item.id}`);
      toast.success("Pharmacy fact deleted.");
      await fetchFacts();
    } catch (error) {
      console.error("Failed to delete Do You Know item:", error);
      toast.error("Could not delete this pharmacy fact.");
    }
  };

  return (
    <>
      <section
        aria-label="Do You Know pharmacy health facts"
        className="relative overflow-hidden bg-background py-10 md:py-14"
      >
        <div className="container mx-auto max-w-7xl px-4">
        <div className="mb-8 flex flex-col items-center gap-2 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-mint-border bg-mint px-3 py-1 text-xs font-semibold text-mint-foreground shadow-sm">
            <Lightbulb className="h-3.5 w-3.5 text-primary" />
            <span>Pharmacist Insights</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-accent-yellow animate-pulse md:text-3xl">
            Do You Know?
          </h2>
          <p className="max-w-xl text-sm text-muted-foreground md:text-base">
            Essential pharmacist tips to help you use medicines safely and get better results
          </p>
          {canManage && (
            <Button type="button" onClick={openCreateDialog} className="mt-2 gap-2">
              <Plus className="h-4 w-4" />
              Add Pharmacy Fact
            </Button>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <Skeleton key={i} className="h-72 w-full rounded-2xl" />
            ))}
          </div>
        ) : items.length > 0 ? (
          <Carousel
            opts={{ align: "start", loop: true }}
            plugins={[autoplay.current]}
            className="relative w-full"
          >
            <CarouselContent className="-ml-4 py-2">
              {items.map((item) => (
                <CarouselItem
                  key={item.id}
                  className="basis-full pl-4 sm:basis-1/2 lg:basis-1/3"
                >
                  <Card className="relative flex h-full flex-col overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/35 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-accent/50">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-10 -right-10 z-0 h-36 w-36 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-3xl"
                    />

                    <CardHeader className="relative z-10 p-5 pb-2">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-accent-yellow px-2.5 py-0.5 text-xs font-bold text-foreground shadow-sm">
                          {item.categoryTag}
                        </span>
                        <div className="flex items-center gap-2">
                          {canManage && (
                            <>
                              <Button
                                type="button"
                                size="icon"
                                variant="secondary"
                                className="h-8 w-8 rounded-full bg-background/90"
                                aria-label={`Edit ${item.title}`}
                                onClick={() => openEditDialog(item)}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                              <Button
                                type="button"
                                size="icon"
                                variant="destructive"
                                className="h-8 w-8 rounded-full"
                                aria-label={`Delete ${item.title}`}
                                onClick={() => handleDelete(item)}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            </>
                          )}
                          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-accent/20 bg-background/80 text-primary">
                          <Lightbulb className="h-6 w-6 font-semibold text-accent-yellow bg-accent-yellow/30 bg-blend-color-burn rounded-full animate-pulse" />
                          </div>
                        </div>
                      </div>
                      <CardTitle className="text-2xl font-bold leading-snug text-foreground md:text-lg">
                        {item.title}
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="relative z-10 flex flex-1 flex-col gap-3 px-5 py-2">
                      <p className=" leading-relaxed text-foreground/80 sm:text-sm">
                        {item.fact}
                      </p>

                      {item.advice && (
                        <div className="mt-auto rounded-xl border border-mint-border bg-mint/85 p-3 text-xs leading-relaxed text-mint-foreground">
                          <div className="mb-1 flex items-center gap-1.5 font-semibold text-primary">
                            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                            <span>Pharmacist Advice</span>
                          </div>
                          <p>{item.advice}</p>
                        </div>
                      )}
                    </CardContent>

                    <CardFooter className="relative z-10 border-t border-accent/15 px-5 py-3">
                      <Link
                        href="/pharmacist"
                        className="inline-flex w-full items-center justify-between text-xs font-semibold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>Ask a Pharmacist</span>
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </CardFooter>
                  </Card>
                </CarouselItem>
              ))}
            </CarouselContent>
            <div className="hidden md:block">
              <CarouselPrevious className="-left-4 bg-background/80 backdrop-blur-sm" />
              <CarouselNext className="-right-4 bg-background/80 backdrop-blur-sm" />
            </div>
          </Carousel>
        ) : canManage ? (
          <div className="rounded-2xl border border-dashed border-accent/30 p-8 text-center text-sm text-muted-foreground">
            No pharmacy facts yet. Add one to show it on the home page.
          </div>
        ) : null}
        </div>
      </section>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Pharmacy Fact" : "Add Pharmacy Fact"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="dyk-title">Title</Label>
              <Input
                id="dyk-title"
                value={formData.title}
                onChange={(event) => setFormData({ ...formData, title: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dyk-fact">Fact</Label>
              <Textarea
                id="dyk-fact"
                value={formData.fact}
                onChange={(event) => setFormData({ ...formData, fact: event.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dyk-advice">Pharmacist advice (optional)</Label>
              <Textarea
                id="dyk-advice"
                value={formData.advice}
                onChange={(event) => setFormData({ ...formData, advice: event.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="dyk-category">Category label</Label>
                <Input
                  id="dyk-category"
                  value={formData.categoryTag}
                  onChange={(event) => setFormData({ ...formData, categoryTag: event.target.value })}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="dyk-order">Display order</Label>
                <Input
                  id="dyk-order"
                  type="number"
                  min={0}
                  value={formData.order}
                  onChange={(event) => setFormData({ ...formData, order: Number(event.target.value) })}
                  required
                />
              </div>
            </div>
            <Button type="submit" className="w-full" disabled={saving}>
              {saving ? "Saving..." : editingItem ? "Save Changes" : "Add Fact"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default DoYouKnowSection;
