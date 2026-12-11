"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useSession } from "next-auth/react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Activity, BadgeCheck, Banknote, CalendarCheck2, Loader2, LockKeyhole, ShoppingBag } from "lucide-react"
import { Input } from "@/components/ui/input"
import { formatPrice } from "@/lib/stock-pricing"
import { toast } from "sonner"

type StaffOption = {
  id: string
  name: string | null
  email: string
  role: string
}

type DailySales = {
  date: string
  revenue: number
  salesCount: number
  posSales: number
  approvedOrders: number
}

type Performance = {
  staff: { id: string; name: string | null; email: string; role: string }
  summary: { revenue: number; salesCount: number; posSales: number; approvedOrders: number; activeDays: number }
  daily: DailySales[]
}

const dateInput = (date: Date) => {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

const monthStart = () => {
  const now = new Date()
  return dateInput(new Date(now.getFullYear(), now.getMonth(), 1))
}

const monthEnd = () => dateInput(new Date())

const money = (value: number) => `₦${formatPrice(value)}`

export default function StaffPerformancePage() {
  const { data: session, status } = useSession()
  const isAdmin = session?.user?.role === "admin"
  const isStaff = session?.user?.role === "staff"
  const [staffOptions, setStaffOptions] = useState<StaffOption[]>([])
  const [selectedStaffId, setSelectedStaffId] = useState("")
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(monthEnd)
  const [performance, setPerformance] = useState<Performance | null>(null)
  const [loadingStaff, setLoadingStaff] = useState(false)
  const [loadingPerformance, setLoadingPerformance] = useState(false)
  const [error, setError] = useState("")

  const loadStaffOptions = useCallback(async () => {
    if (!isAdmin) return
    setLoadingStaff(true)
    try {
      const response = await fetch("/api/admin/accounts", { cache: "no-store" })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to load staff accounts")
      const staff = (Array.isArray(result) ? result : []).filter((account: StaffOption) =>
        account.role === "staff" || account.role === "admin"
      )
      setStaffOptions(staff)
      setSelectedStaffId((current) => current && staff.some((entry: StaffOption) => entry.id === current)
        ? current
        : staff.find((entry: StaffOption) => entry.id === session?.user?.id)?.id || staff[0]?.id || "")
    } catch (loadError) {
      toast.error(loadError instanceof Error ? loadError.message : "Unable to load staff accounts")
    } finally {
      setLoadingStaff(false)
    }
  }, [isAdmin, session?.user?.id])

  useEffect(() => {
    if (status !== "authenticated") return
    if (isAdmin) {
      void loadStaffOptions()
    } else if (isStaff && session?.user?.id) {
      setSelectedStaffId(session.user.id)
    }
  }, [status, isAdmin, isStaff, session?.user?.id, loadStaffOptions])

  const loadPerformance = useCallback(async (signal: AbortSignal) => {
    if (!selectedStaffId || !from || !to || from > to) {
      setPerformance(null)
      setError(from && to && from > to ? "The start date must be on or before the end date." : "")
      return
    }
    setLoadingPerformance(true)
    setError("")
    try {
      const params = new URLSearchParams({ staffId: selectedStaffId, from, to })
      const response = await fetch(`/api/staff/performance?${params}`, { cache: "no-store", signal })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to load staff performance")
      setPerformance(result)
    } catch (loadError) {
      if (!signal.aborted) {
        setPerformance(null)
        const message = loadError instanceof Error ? loadError.message : "Unable to load staff performance"
        setError(message)
        toast.error(message)
      }
    } finally {
      if (!signal.aborted) setLoadingPerformance(false)
    }
  }, [selectedStaffId, from, to])

  useEffect(() => {
    if (!selectedStaffId || (!isAdmin && !isStaff)) return
    const controller = new AbortController()
    void loadPerformance(controller.signal)
    return () => controller.abort()
  }, [selectedStaffId, isAdmin, isStaff, loadPerformance])

  const selectedStaff = useMemo(
    () => staffOptions.find((staff) => staff.id === selectedStaffId),
    [staffOptions, selectedStaffId]
  )

  if (status === "loading") {
    return <main className="mx-auto max-w-7xl p-6 text-muted-foreground">Checking staff access…</main>
  }
  if (!isAdmin && !isStaff) {
    return (
      <main className="mx-auto max-w-3xl p-6">
        <section className="rounded-3xl border bg-card p-8 text-center">
          <LockKeyhole className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
          <h1 className="text-2xl font-bold">Staff access required</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sign in with a staff or administrator account to view performance data.</p>
        </section>
      </main>
    )
  }

  const summary = performance?.summary
  const activePeriod = `${new Date(`${from}T00:00:00`).toLocaleDateString()} – ${new Date(`${to}T00:00:00`).toLocaleDateString()}`

  return (
    <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      <header className="relative overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-6 shadow-md shadow-accent/35 sm:p-8">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-14 h-44 w-44 rounded-full bg-accent-secondary/30 blur-3xl" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-accent/25 bg-background/60 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary">
              <Activity className="h-3.5 w-3.5" /> Staff activity
            </div>
            <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Staff performance</h1>
            <p className="mt-2 text-sm text-muted-foreground">Sales handled, customer orders approved, and active sales days.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {isAdmin ? (
              <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground sm:col-span-1">
                Staff or administrator
                <select
                  aria-label="Select staff account"
                  className="h-10 min-w-56 rounded-md border bg-background px-3 text-sm font-normal text-foreground"
                  value={selectedStaffId}
                  onChange={(event) => setSelectedStaffId(event.target.value)}
                  disabled={loadingStaff || staffOptions.length === 0}
                >
                  {staffOptions.length ? staffOptions.map((staff) => (
                    <option key={staff.id} value={staff.id}>{staff.name || staff.email} · {staff.role}</option>
                  )) : <option value="">{loadingStaff ? "Loading staff…" : "No staff accounts"}</option>}
                </select>
              </label>
            ) : (
              <div className="grid gap-1.5 text-xs font-semibold text-muted-foreground sm:col-span-1">
                Signed-in staff
                <div className="flex h-10 min-w-56 items-center rounded-md border bg-background/80 px-3 text-sm font-medium text-foreground">
                  {session?.user?.name || session?.user?.email}
                </div>
              </div>
            )}
            <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground">
              From
              <Input aria-label="Performance start date" type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="bg-background" />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-muted-foreground">
              To
              <Input aria-label="Performance end date" type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} className="bg-background" />
            </label>
          </div>
        </div>
      </header>

      {error ? <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">{error}</div> : null}
      {isAdmin && selectedStaff ? (
        <p className="text-sm text-muted-foreground">Showing {selectedStaff.name || selectedStaff.email} · {activePeriod}</p>
      ) : isStaff ? (
        <p className="text-sm text-muted-foreground">Showing your activity · {activePeriod}</p>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {[
          { label: "Sales revenue", value: summary ? money(summary.revenue) : "—", icon: Banknote, tone: "accent" },
          { label: "Sales handled", value: summary ? String(summary.salesCount) : "—", icon: ShoppingBag, tone: "primary" },
          { label: "POS sales", value: summary ? String(summary.posSales) : "—", icon: ShoppingBag, tone: "emerald" },
          { label: "Orders approved", value: summary ? String(summary.approvedOrders) : "—", icon: BadgeCheck, tone: "blue" },
          { label: "Active days", value: summary ? `${summary.activeDays} days` : "—", icon: CalendarCheck2, tone: "rose" },
        ].map((metric) => {
          const Icon = metric.icon
          const toneClasses = metric.tone === "emerald"
            ? "border-emerald-500/25 from-background/5 via-emerald-500/10 to-emerald-500/20 shadow-emerald-500/15"
            : metric.tone === "blue"
              ? "border-sky-500/25 from-background/5 via-sky-500/10 to-sky-500/20 shadow-sky-500/15"
              : metric.tone === "rose"
                ? "border-rose-500/25 from-background/5 via-rose-500/10 to-rose-500/20 shadow-rose-500/15"
                : "border-accent/30 from-background/5 via-accent/15 to-accent/30 shadow-accent/25"
          return (
            <article key={metric.label} className={`rounded-2xl border bg-gradient-to-br p-5 shadow-md ${toneClasses}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">{metric.label}</p>
                <Icon className="h-4 w-4 text-primary" />
              </div>
              <p className="mt-3 text-2xl font-black">{loadingPerformance ? <Loader2 className="h-6 w-6 animate-spin" /> : metric.value}</p>
            </article>
          )
        })}
      </section>

      <section className="rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-5 shadow-md shadow-accent/30 sm:p-6">
        <div className="mb-5">
          <h2 className="text-xl font-bold">Sales by day</h2>
          <p className="text-sm text-muted-foreground">Recorded revenue and transaction activity for the selected period.</p>
        </div>
        <div className="h-[320px] w-full">
          {loadingPerformance ? (
            <div className="grid h-full place-items-center text-muted-foreground"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : performance?.daily.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={performance.daily} margin={{ top: 8, right: 12, left: 8, bottom: 8 }}>
                <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} minTickGap={22} />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }} tickFormatter={(value) => value >= 1000 ? `₦${Math.round(value / 1000)}k` : `₦${value}`} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 12 }}
                  formatter={(value) => [money(Number(value)), "Revenue"]}
                  labelFormatter={(label) => {
                    const day = performance.daily.find((entry) => entry.date === label)
                    return `${label} · ${day?.salesCount || 0} sales`
                  }}
                />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[5, 5, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="grid h-full place-items-center rounded-xl border border-dashed text-sm text-muted-foreground">
              No sales recorded for this staff member in the selected period.
            </div>
          )}
        </div>
        {performance ? (
          <div className="mt-5 grid gap-3 border-t border-accent/20 pt-4 text-sm sm:grid-cols-3">
            <p><span className="font-semibold">{summary?.posSales ?? 0}</span> physical shop POS sale(s)</p>
            <p><span className="font-semibold">{summary?.approvedOrders ?? 0}</span> online order(s) attributed</p>
            <p><span className="font-semibold">{summary?.activeDays ?? 0}</span> active sales day(s) in period</p>
          </div>
        ) : null}
      </section>
    </main>
  )
}
