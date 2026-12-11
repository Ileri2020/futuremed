"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useSession } from "next-auth/react"
import { LockKeyhole, Loader2, Mail, ShoppingCart } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CartDetailsDialog } from "@/components/myComponents/subs/CartDetailsDialog"
import { formatPrice } from "@/lib/stock-pricing"
import { toast } from "sonner"

type Order = {
  id: string
  status: string
  total: number
  createdAt: string
  staffName?: string | null
  user?: { name?: string | null; email?: string | null } | null
  [key: string]: unknown
}

export default function StaffOrdersPage() {
  const { data: session, status } = useSession()
  const canAccess = session?.user?.role === "admin" || session?.user?.role === "staff"
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [approving, setApproving] = useState(false)
  const [search, setSearch] = useState("")
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)

  const loadOrders = useCallback(async () => {
    if (!canAccess) return
    setLoading(true)
    try {
      const response = await fetch(
        "/api/dbhandler?model=cart&status=pending,paid,unconfirmed,processing,accepted",
        { cache: "no-store" }
      )
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to load orders")
      setOrders(Array.isArray(result) ? result : [])
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load orders")
    } finally {
      setLoading(false)
    }
  }, [canAccess])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const visibleOrders = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return orders
    return orders.filter((order) =>
      [order.user?.name, order.user?.email, order.id, order.status]
        .some((value) => String(value || "").toLowerCase().includes(query))
    )
  }, [orders, search])

  const confirmPayment = async () => {
    if (!selectedOrder) return
    setApproving(true)
    try {
      const response = await fetch("/api/dbhandler?model=cart", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selectedOrder.id, status: "paid" }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to approve payment")
      toast.success("Payment approved and order accepted")
      setSelectedOrder(null)
      await loadOrders()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to approve payment")
    } finally {
      setApproving(false)
    }
  }

  if (status === "loading") {
    return <main className="mx-auto max-w-7xl p-6 text-muted-foreground">Checking staff access…</main>
  }
  if (!canAccess) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <section className="rounded-3xl border bg-card p-8 text-center">
          <LockKeyhole className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <h1 className="text-2xl font-bold">Staff access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in with an administrator or staff account to manage orders.</p>
          <Button className="mt-5" variant="outline" asChild><Link href="/">Return home</Link></Button>
        </section>
      </main>
    )
  }

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-6 shadow-md shadow-accent/35 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-accent-secondary/30 blur-3xl" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-background/60 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              <ShoppingCart className="h-3.5 w-3.5" /> Staff workspace
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Active orders</h1>
            <p className="mt-2 max-w-xl text-sm text-muted-foreground">Review orders, confirm payments, and send customer updates.</p>
          </div>
          <Button variant="outline" asChild><Link href="/staff">Register a customer</Link></Button>
        </div>
      </header>

      <section className="rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 shadow-md shadow-accent/30 sm:p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-xl font-bold">Order queue</h2>
            <p className="text-sm text-muted-foreground">{visibleOrders.length} active order{visibleOrders.length === 1 ? "" : "s"}</p>
          </div>
          <Input className="max-w-sm bg-background/80" placeholder="Search customer, email, order ID, or status" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>

        <div className="overflow-x-auto rounded-xl border border-accent/20 bg-background/60">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b bg-accent/10 text-left text-muted-foreground">
                <th className="p-3 font-semibold">Customer</th>
                <th className="p-3 font-semibold">Order</th>
                <th className="p-3 font-semibold">Total</th>
                <th className="p-3 font-semibold">Status</th>
                <th className="p-3 font-semibold">Handled by</th>
                <th className="p-3 font-semibold">Created</th>
                <th className="p-3 text-right font-semibold">Details</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="p-10 text-center text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
              ) : visibleOrders.length ? visibleOrders.map((order) => (
                <tr key={order.id} className="border-b transition-colors last:border-0 hover:bg-accent/5">
                  <td className="p-3">
                    <p className="font-medium">{order.user?.name || "Guest"}</p>
                    <p className="text-xs text-muted-foreground">{order.user?.email || "No email"}</p>
                  </td>
                  <td className="p-3 font-mono text-xs">#{order.id.slice(-8).toUpperCase()}</td>
                  <td className="p-3 font-semibold">₦{formatPrice(order.total || 0)}</td>
                  <td className="p-3"><Badge variant={order.status === "paid" ? "default" : "secondary"} className="uppercase">{order.status}</Badge></td>
                  <td className="p-3 text-muted-foreground">{order.staffName || "—"}</td>
                  <td className="p-3 text-muted-foreground">{new Date(order.createdAt).toLocaleString()}</td>
                  <td className="p-3 text-right">
                    <Button type="button" size="sm" variant="outline" onClick={() => setSelectedOrder(order)}>
                      <Mail className="mr-2 h-4 w-4" /> Open
                    </Button>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan={7} className="p-10 text-center text-muted-foreground">No active orders found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <CartDetailsDialog
        open={Boolean(selectedOrder)}
        onOpenChange={(open) => { if (!open && !approving) setSelectedOrder(null) }}
        cart={selectedOrder}
        onConfirmPayment={confirmPayment}
        loading={approving}
      />
    </main>
  )
}
