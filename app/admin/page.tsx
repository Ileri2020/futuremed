"use client";

import { motion } from "framer-motion";
import { useState, useMemo, useEffect, useCallback } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { DataTableDemo } from "@/components/myComponents/subs/datatable";
import { TableSkeleton } from "@/components/skeletons";

import UserForm from "@/prisma/forms/UserForm";
import ProductForm from "@/prisma/forms/ProductForm";
import CategoryForm from "@/prisma/forms/CategoryForm";
import StockForm from "@/prisma/forms/StockForm";
import FeaturedProductForm from "@/prisma/forms/FeaturedProductForm";
import ReviewForm from "@/prisma/forms/ReviewForm";
import NotificationForm from "@/prisma/forms/NotificationForm";
import PaymentForm from "@/prisma/forms/PaymentForm";
import RefundForm from "@/prisma/forms/RefundForm";
import CartForm from "@/prisma/forms/CartForm";
import CouponForm from "@/prisma/forms/CouponForm";
import ShippingAddressForm from "@/prisma/forms/ShippingAddressForm";
import PostForm from "@/prisma/forms/PostForm";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ShoppingCart } from "lucide-react";
import { AdminAccountsTable } from "@/components/myComponents/subs/AdminAccountsTable";
import { useAppContext } from "@/hooks/useAppContext";
import { CartDetailsDialog } from "@/components/myComponents/subs/CartDetailsDialog";
import { formatPrice } from "@/lib/stock-pricing";
import { toast } from "sonner";
import { name } from "@/data/env";

function getWeekNumber(d: Date) {
  d = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
  var yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  var weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return weekNo;
}

function getFirstDayOfWeek(d: Date) {
  const date = new Date(d);
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); 
  return new Date(date.setDate(diff));
}

const forms = [
  { name: "User", component: UserForm },
  { name: "Product", component: ProductForm },
  { name: "Category", component: CategoryForm },
  { name: "Stock", component: StockForm },
  { name: "FeaturedProduct", component: FeaturedProductForm },
  { name: "Review", component: ReviewForm },
  { name: "Notification", component: NotificationForm },
  { name: "Payment", component: PaymentForm },
  { name: "Refund", component: RefundForm },
  { name: "Cart", component: CartForm },
  { name: "Coupon", component: CouponForm },
  { name: "ShippingAddress", component: ShippingAddressForm },
  { name: "Post", component: PostForm },
];

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

const Admin = () => {
    const { data: session, status } = useSession();
    const router = useRouter();
    const isAdmin = session?.user?.role === "admin";
    const isStaff = session?.user?.role === "staff";

    useEffect(() => {
      if (status !== "loading") {
        if (!session || session.user?.role !== "admin") {
          router.push("/");
        }
      }
    }, [status, session, router]);

    const [selectedForms, setSelectedForms] = useState<string[]>([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [showAllForms, setShowAllForms] = useState(false);

    // Order Management State
    const [cartData, setCartData] = useState<any[]>([]);
    const [cartSearch, setCartSearch] = useState("");
    const [selectedCart, setSelectedCart] = useState<any | null>(null);
    const [cartDialogOpen, setCartDialogOpen] = useState(false);
    const [loadingCart, setLoadingCart] = useState(false);
    const [isConfirming, setIsConfirming] = useState(false);
    const [showAllStatus, setShowAllStatus] = useState(false);
    const [salesSummary, setSalesSummary] = useState<{ revenue: number; grossProfit: number; totalCost: number } | null>(null);
    const [loadingSummary, setLoadingSummary] = useState(true);

  const toggleForm = useCallback((name: string) => {
    setSelectedForms((prev) =>
      prev.includes(name) ? prev.filter((f) => f !== name) : [...prev, name]
    );
  }, []);

  const filteredForms = useMemo(
    () =>
      forms.filter((f) =>
        f.name.toLowerCase().includes(searchQuery.toLowerCase())
      ),
    [searchQuery]
  );

  const toggleAll = useCallback(() => {
    if (selectedForms.length === filteredForms.length) {
      setSelectedForms([]);
    } else {
      setSelectedForms(filteredForms.map((f) => f.name));
    }
  }, [selectedForms.length, filteredForms]);

  const allSelected = selectedForms.length === filteredForms.length && filteredForms.length > 0;
  const partiallySelected = selectedForms.length > 0 && selectedForms.length < filteredForms.length;

  const columns = useMemo(
    () => [
      {
        accessorKey: "name",
        header: ({ table }: any) => (
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Checkbox
                checked={allSelected}
                onCheckedChange={toggleAll}
                className={partiallySelected ? "bg-gray-400" : ""}
              />
              <span>Form Name</span>
            </div>
            <Input
              placeholder="Search forms..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="mt-1"
            />
          </div>
        ),
      },
      {
        accessorKey: "select",
        header: "Select",
        cell: ({ row }: any) => (
          <Checkbox
            checked={selectedForms.includes(row.original.name)}
            onCheckedChange={() => toggleForm(row.original.name)}
          />
        ),
      },
    ],
    [selectedForms, searchQuery, allSelected, toggleAll, partiallySelected, toggleForm]
  );

  const cartColumns = useMemo(
    () => [
      { accessorKey: "userName", header: "Customer/Week" },
      { accessorKey: "staffName", header: "Handled By" },
      { 
        accessorKey: "total", 
        header: "Total",
        cell: ({ row }: any) => {
            if (row.original.status === 'separator') return null;
            return <span className="font-bold">₦{formatPrice(row.original.total || 0)}</span>;
        }
      },
      { 
        accessorKey: "status", 
        header: "Status",
        cell: ({ row }: any) => {
            if (row.original.status === 'separator') return <Badge className="bg-primary/20 text-primary border-none font-black">{row.original.userName}</Badge>;
            return (
                <Badge variant={row.original.status === 'paid' ? "default" : "secondary"} className="uppercase font-black">
                    {row.original.status}
                </Badge>
            );
        }
      },
      { accessorKey: "createdAt", header: "Created At" },
    ],
    []
  );

  /* ================= DATA FETCH (CARTS) ================= */
  useEffect(() => {
    if (!isAdmin && !isStaff) return;

    const fetchCarts = async () => {
        try {
            const statusFilter = "paid,unconfirmed";
            const res = await fetch(`/api/dbhandler?model=cart&status=${statusFilter}&search=${cartSearch}`);
            let carts = await res.json();
            if (!Array.isArray(carts)) carts = [];

            // Sort by most recent first
            carts.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

            // Weekly grouping
            const finalCarts: any[] = [];
            let currentWeek: number | null = null;

            carts.forEach((c: any) => {
                const deliveryDate = new Date(c.createdAt); 
                const weekNum = getWeekNumber(deliveryDate);
                
                if (currentWeek !== weekNum) {
                    currentWeek = weekNum;
                    const firstDay = getFirstDayOfWeek(new Date(deliveryDate));
                    finalCarts.push({
                        id: `week-${weekNum}`,
                        userName: `WEEK ${weekNum} - Starts ${firstDay.toLocaleDateString()}`,
                        total: 0,
                        status: "separator",
                        createdAt: "",
                        fullData: null
                    });
                }

                finalCarts.push({
                    id: c.id,
                    userName: c.user?.name || "Guest",
                    staffName: c.staffName || "—",
                    total: c.total,
                    status: c.status,
                    createdAt: new Date(c.createdAt).toLocaleString(),
                    fullData: c
                });
            });

            setCartData(finalCarts);
        } catch (err) {
            console.error("Cart fetch failed", err);
        }
    };

    const debounce = setTimeout(fetchCarts, 500);
    return () => clearTimeout(debounce);
  }, [isAdmin, isStaff, cartSearch]);

  useEffect(() => {
    if (!isAdmin) return;
    const now = new Date();
    const dateString = (date: Date) => {
      const month = String(date.getMonth() + 1).padStart(2, "0");
      const day = String(date.getDate()).padStart(2, "0");
      return `${date.getFullYear()}-${month}-${day}`;
    };
    const from = dateString(new Date(now.getFullYear(), now.getMonth(), 1));
    const to = dateString(now);
    const controller = new AbortController();

    const fetchSummary = async () => {
      setLoadingSummary(true);
      try {
        const response = await fetch(`/api/inventory/analytics?from=${from}&to=${to}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Unable to load sales summary");
        setSalesSummary({
          revenue: Number(data.summary?.revenue) || 0,
          grossProfit: Number(data.summary?.grossProfit) || 0,
          totalCost: Number(data.summary?.totalCost) || 0,
        });
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error("Admin sales summary failed", error);
          toast.error(error instanceof Error ? error.message : "Unable to load sales summary");
        }
      } finally {
        if (!controller.signal.aborted) setLoadingSummary(false);
      }
    };

    void fetchSummary();
    return () => controller.abort();
  }, [isAdmin]);

  const handleCartRowClick = (row: any) => {
    if (row.status === 'separator') return;
    setSelectedCart(row.fullData);
    setCartDialogOpen(true);
  };

  const handleConfirmOrder = async () => {
    if (!selectedCart) return;
    setIsConfirming(true);
    try {
        const res = await fetch("/api/dbhandler?model=cart", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                id: selectedCart.id,
                status: "paid"
            })
        });

        if (res.ok) {
            toast.success("Order payment confirmed successfully");
            setCartDialogOpen(false);
            // Refresh data
            setCartSearch(prev => prev + " "); // Trigger re-fetch briefly
            setTimeout(() => setCartSearch(prev => prev.trim()), 100);
        } else {
            throw new Error("Failed to confirm");
        }
    } catch (err) {
        console.error(err);
        toast.error("Could not confirm order status");
    } finally {
        setIsConfirming(false);
    }
  };

  if (status === "loading" || !isAdmin) {
    return null;
  }

  return (
    <motion.section
      initial={{ opacity: 0 }}
      animate={{
        opacity: 1,
        transition: { delay: 0.5, duration: 0.6, ease: "easeIn" },
      }}
      className="relative isolate mx-auto w-full max-w-[1600px] overflow-hidden bg-gradient-to-br from-background via-accent/5 to-accent-secondary/10 p-4 sm:p-6"
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-accent-secondary/20 blur-3xl" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-20 h-72 w-72 rounded-full bg-accent/15 blur-3xl" />
      <div className="relative z-10">
      <header className="mb-8 flex flex-col gap-2 rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-6 shadow-md shadow-accent/35 sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{name} · Operations</p>
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Admin Dashboard</h1>
        <p className="text-sm text-muted-foreground">Manage orders, accounts, and pharmacy operations.</p>
      </header>

      {/* Render selected forms */}
      <div className="relative flex flex-col md:grid md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-5">
        <div className="mb-6 max-w-md">
          <Button
            type="button"
            variant="outline"
            aria-expanded={showAllForms}
            onClick={() => setShowAllForms((current) => !current)}
          >
            {showAllForms ? "Hide all forms" : "Show all forms"}
          </Button>
          {showAllForms && (
            <div className="mt-3">
              <DataTableDemo columns={columns} data={filteredForms} />
            </div>
          )}
        </div>

        {selectedForms.map((name) => {
          const FormComponent = forms.find((f) => f.name === name)?.component;
          return FormComponent ? <FormComponent key={name} /> : null;
        })}
      </div>

      {/* ORDER MANAGEMENT SECTION */}
      <div className="relative mt-8 rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 shadow-md shadow-accent/35 col-span-full sm:p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h3 className="text-2xl font-black tracking-tight flex items-center gap-2">
                <ShoppingCart className="h-6 w-6 text-primary" /> Active Orders
            </h3>
            <p className="text-sm text-muted-foreground mt-1">Manage processing, paid, and unconfirmed customer carts</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
             <Input 
                placeholder="Search customer orders..." 
                value={cartSearch}
                onChange={(e) => setCartSearch(e.target.value)}
                className="max-w-xs h-10 rounded-lg shadow-sm"
             />
          </div>
        </div>
        
        {loadingCart ? (
          <TableSkeleton rows={8} columns={4} />
        ) : (
          <DataTableDemo
            columns={cartColumns}
            data={cartData}
            onRowClick={handleCartRowClick}
          />
        )}
      </div>

      <AdminAccountsTable />

      <CartDetailsDialog 
        open={cartDialogOpen}
        onOpenChange={setCartDialogOpen}
        cart={selectedCart}
        onConfirmPayment={handleConfirmOrder}
        loading={isConfirming}
      />

      <Separator className="my-10" />

      <div className="grid grid-cols-1 gap-4 pb-10 md:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 shadow-md shadow-accent/25">
            <p className="text-xs font-black uppercase text-muted-foreground">Sales Revenue · This Month</p>
            <p className="text-2xl font-black mt-1">{loadingSummary ? "—" : salesSummary ? `₦${formatPrice(salesSummary.revenue)}` : "Unavailable"}</p>
        </div>
        <div className="rounded-2xl border border-emerald-500/25 bg-gradient-to-br from-background/5 via-emerald-500/10 to-emerald-500/20 p-5 shadow-md shadow-emerald-500/15">
            <p className="text-xs font-black uppercase text-muted-foreground">Estimated Profit · This Month</p>
            <p className="text-2xl font-black mt-1 text-emerald-600">{loadingSummary ? "—" : salesSummary ? `₦${formatPrice(salesSummary.grossProfit)}` : "Unavailable"}</p>
        </div>
        <div className="rounded-2xl border border-rose-500/25 bg-gradient-to-br from-background/5 via-rose-500/10 to-rose-500/20 p-5 shadow-md shadow-rose-500/15">
            <p className="text-xs font-black uppercase text-muted-foreground">Total Cost · This Month</p>
            <p className="text-2xl font-black mt-1 text-red-600">{loadingSummary ? "—" : salesSummary ? `₦${formatPrice(salesSummary.totalCost)}` : "Unavailable"}</p>
        </div>
        <div className="rounded-2xl border border-accent-secondary/30 bg-gradient-to-br from-background/5 via-accent-secondary/15 to-accent-secondary/30 p-5 shadow-md shadow-accent-secondary/25">
            <p className="text-xs font-black uppercase text-muted-foreground">Active Carts</p>
            <p className="text-2xl font-black mt-1">{cartData.filter((cart) => cart.status !== "separator").length}</p>
        </div>
      </div>
      </div>
    </motion.section>
  );
};

export default Admin;
