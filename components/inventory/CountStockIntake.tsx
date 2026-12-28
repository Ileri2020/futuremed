"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StockProductImageDialog } from "@/components/myComponents/subs/StockProductImageDialog"
import { Check, Loader2, Plus, X } from "lucide-react"
import { toast } from "sonner"

type CountStockDraft = {
  productName: string
  isNewProduct: boolean
  carton: boolean
  cartonQty: string
  packsPerCarton: string
  pack: boolean
  packQty: string
  pcsCount: string
  pcsQty: string
  costPrice: string
  wholesale: boolean
  cartonSalesPrice: string
  packSalesPrice: string
  pcsSalesPrice: string
  expiry: string
}

type CountStockLine = CountStockDraft

type CatalogProduct = { name: string; images?: string[] }

const createDraft = (productName = "", isNewProduct = false): CountStockDraft => ({
  productName,
  isNewProduct,
  carton: false,
  cartonQty: "",
  packsPerCarton: "",
  pack: false,
  packQty: "",
  pcsCount: "",
  pcsQty: "",
  costPrice: "",
  wholesale: false,
  cartonSalesPrice: "",
  packSalesPrice: "",
  pcsSalesPrice: "",
  expiry: "",
})

const productKey = (name: string) => name.replace(/\s+/g, " ").trim().toLowerCase()
const stockPieces = (line: CountStockLine) =>
  (line.carton ? Number(line.cartonQty) * Number(line.packsPerCarton) * Number(line.pcsCount) : 0)
  + (line.pack ? Number(line.packQty) * Number(line.pcsCount) : 0)
  + Number(line.pcsQty || 0)

export function CountStockIntake({
  date,
  enabled,
  onEnabledChange,
}: {
  date: string
  enabled: boolean
  onEnabledChange: (enabled: boolean) => void
}) {
  const [unstockedProductNames, setUnstockedProductNames] = useState<string[]>([])
  const [catalogProducts, setCatalogProducts] = useState<CatalogProduct[]>([])
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [search, setSearch] = useState("")
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [draft, setDraft] = useState<CountStockDraft>(createDraft())
  const [lines, setLines] = useState<CountStockLine[]>([])
  const [companyName, setCompanyName] = useState("")
  const [repName, setRepName] = useState("")
  const [amountPaid, setAmountPaid] = useState("")
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!enabled) return
    let active = true
    setLoadingProducts(true)
    Promise.all([
      fetch("/api/inventory/products/unstocked-for-count").then(async (response) => {
        const result = await response.json()
        if (!response.ok || !Array.isArray(result)) throw new Error(result?.error || "Unable to load unstocked products")
        return result.filter((name): name is string => typeof name === "string")
      }),
      fetch("/api/inventory/products?withImages=true").then(async (response) => {
        const result = await response.json()
        if (!response.ok || !Array.isArray(result)) throw new Error("Unable to load product images")
        return result.filter((product): product is CatalogProduct => typeof product?.name === "string")
      }),
    ]).then(([unstocked, catalog]) => {
      if (!active) return
      setUnstockedProductNames(unstocked)
      setCatalogProducts(catalog)
    }).catch((error: unknown) => {
      console.error("Unable to load Count stock intake products", error)
      if (active) toast.error(error instanceof Error ? error.message : "Unable to load stock products")
    }).finally(() => {
      if (active) setLoadingProducts(false)
    })
    return () => { active = false }
  }, [enabled])

  const suggestions = useMemo(() => {
    const query = productKey(search)
    if (query.length < 2) return []
    return unstockedProductNames.filter((name) => productKey(name).includes(query)).slice(0, 10)
  }, [search, unstockedProductNames])

  const canCreateProduct = search.trim().length >= 2
    && !catalogProducts.some((product) => productKey(product.name) === productKey(search))
  const imageUrl = catalogProducts.find((product) => productKey(product.name) === productKey(draft.productName))?.images?.[0]
  const total = lines.reduce((sum, line) => sum + (Number(line.costPrice) || 0), 0)

  const chooseProduct = (name: string, isNewProduct = false) => {
    setDraft(createDraft(name, isNewProduct))
    setSearch("")
    setDropdownOpen(false)
  }

  const addLine = () => {
    const quantity = stockPieces(draft)
    const cost = Number(draft.costPrice)
    const hasSelectedPackaging = draft.carton || draft.pack
    const hasCartonPrice = draft.carton && Number(draft.cartonSalesPrice) > 0
    const hasPackPrice = draft.pack && Number(draft.packSalesPrice) > 0
    const hasPcsPrice = Number(draft.pcsSalesPrice) > 0
    if (!draft.productName) return toast.error("Choose a product before adding it to the stock table")
    if (
      !Number.isSafeInteger(quantity) || quantity <= 0
      || (draft.carton && [draft.cartonQty, draft.packsPerCarton, draft.pcsCount].some((value) => !Number.isSafeInteger(Number(value)) || Number(value) <= 0))
      || (draft.pack && [draft.packQty, draft.pcsCount].some((value) => !Number.isSafeInteger(Number(value)) || Number(value) <= 0))
      || !Number.isSafeInteger(Number(draft.pcsQty || 0)) || Number(draft.pcsQty || 0) < 0
      || (!hasSelectedPackaging && Number(draft.pcsQty) <= 0)
    ) return toast.error("Enter a whole-number quantity greater than zero")
    if (draft.costPrice === "" || !Number.isFinite(cost) || cost < 0) return toast.error("Enter a valid purchase cost")
    if (!hasCartonPrice && !hasPackPrice && !hasPcsPrice) return toast.error("Enter at least one sales price for the selected units")
    if (lines.some((line) => productKey(line.productName) === productKey(draft.productName))) {
      return toast.error("This product is already in the stock table")
    }

    setLines((current) => [...current, draft])
    setDraft(createDraft())
  }

  const save = async () => {
    if (saving) return
    if (draft.productName) return toast.error("Add the selected product to the stock table before submitting")
    if (!lines.length) return toast.error("Add at least one product to the stock table")
    const paid = amountPaid === "" ? 0 : Number(amountPaid)
    if (!Number.isFinite(paid) || paid < 0) return toast.error("Amount paid must be a non-negative number")

    setSaving(true)
    try {
      const response = await fetch("/api/inventory/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "count",
          date: { date },
          companyName,
          repName,
          amountPaid: paid,
          rows: lines.map((line) => ({
            ...line,
            cartonQty: line.cartonQty ? Number(line.cartonQty) : "",
            packsPerCarton: line.packsPerCarton ? Number(line.packsPerCarton) : "",
            packQty: line.packQty ? Number(line.packQty) : "",
            pcsCount: line.pcsCount ? Number(line.pcsCount) : "",
            pcsQty: line.pcsQty ? Number(line.pcsQty) : "",
            costPrice: Number(line.costPrice),
            cartonSalesPrice: line.cartonSalesPrice ? Number(line.cartonSalesPrice) : "",
            packSalesPrice: line.packSalesPrice ? Number(line.packSalesPrice) : "",
            pcsSalesPrice: line.pcsSalesPrice ? Number(line.pcsSalesPrice) : "",
            expiry: line.expiry || undefined,
          })),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result?.error || "Unable to submit stock table")
      setLines([])
      setCompanyName("")
      setRepName("")
      setAmountPaid("")
      toast.success(result.approvalStatus === "pending"
        ? "Stock table submitted. It will be available after admin approval."
        : "Stock table saved and approved.")
    } catch (error) {
      console.error("Unable to submit Count stock table", error)
      toast.error(error instanceof Error ? error.message : "Unable to submit stock table")
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="space-y-4 rounded-lg border bg-card p-4">
      <label htmlFor="count-stock-source" className="flex cursor-pointer items-center gap-2 text-sm font-medium">
        <input
          id="count-stock-source"
          type="checkbox"
          className="h-4 w-4 accent-primary"
          checked={enabled}
          onChange={(event) => {
            onEnabledChange(event.target.checked)
            setSearch("")
            setDropdownOpen(false)
            if (!event.target.checked) setDraft(createDraft())
          }}
        />
        Receive unstocked imports or create a new product
      </label>

      {enabled ? (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="relative sm:col-span-2">
              <Label htmlFor="count-stock-search">Search unstocked import or create new</Label>
              <Input
                id="count-stock-search"
                value={search}
                placeholder="Search pending-price products (2+ letters)..."
                onFocus={() => { if (search.trim().length >= 2) setDropdownOpen(true) }}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setDropdownOpen(event.target.value.trim().length >= 2)
                }}
                onBlur={() => { window.setTimeout(() => setDropdownOpen(false), 150) }}
              />
              {dropdownOpen && (suggestions.length > 0 || canCreateProduct) ? (
                <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
                  {suggestions.map((name) => (
                    <button key={name} type="button" className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm hover:bg-accent" onMouseDown={(event) => { event.preventDefault(); chooseProduct(name) }}>
                      <span className="font-medium">{name}</span><span className="text-xs text-muted-foreground">Imported · pending price</span>
                    </button>
                  ))}
                  {canCreateProduct ? (
                    <button type="button" className="flex w-full items-center justify-between rounded px-2 py-2 text-left text-sm hover:bg-accent" onMouseDown={(event) => { event.preventDefault(); chooseProduct(search.trim().replace(/\s+/g, " "), true) }}>
                      <span className="font-medium">Create “{search.trim()}”</span><span className="text-xs text-muted-foreground">New catalog product</span>
                    </button>
                  ) : null}
                </div>
              ) : null}
              {loadingProducts ? <p className="mt-2 text-xs text-muted-foreground">Loading unstocked imports...</p> : null}
              {search.trim().length >= 2 && !loadingProducts && suggestions.length === 0 && !canCreateProduct ? (
                <p className="mt-2 text-xs text-muted-foreground">No pending-price unstocked import matches this name. Switch the checkbox off to choose an existing stocked product.</p>
              ) : null}
            </div>
            <div><Label htmlFor="count-stock-company">Supplier company</Label><Input id="count-stock-company" value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></div>
            <div><Label htmlFor="count-stock-rep">Supplier representative</Label><Input id="count-stock-rep" value={repName} onChange={(event) => setRepName(event.target.value)} /></div>
          </div>

          {draft.productName ? (
            <div className="space-y-4 rounded-xl border border-accent/30 bg-accent/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {draft.isNewProduct ? "New catalog product" : "Unstocked imported product"}
                  </p>
                  <h2 className="text-xl font-bold">{draft.productName}</h2>
                </div>
                <div className="flex items-center gap-2">
                  <StockProductImageDialog
                    productName={draft.productName}
                    imageUrl={imageUrl}
                    onImageSaved={(url) => {
                      setCatalogProducts((current) => {
                        const exists = current.some((product) => productKey(product.name) === productKey(draft.productName))
                        return exists
                          ? current.map((product) => productKey(product.name) === productKey(draft.productName) ? { ...product, images: [url, ...(product.images ?? []).filter((image) => image !== url)] } : product)
                          : [...current, { name: draft.productName, images: [url] }]
                      })
                    }}
                  />
                  <Button type="button" variant="ghost" onClick={() => setDraft(createDraft())}>Clear</Button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="flex items-center gap-2 rounded-lg border bg-background/70 p-3 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-primary" checked={draft.carton} onChange={(event) => setDraft((current) => ({ ...current, carton: event.target.checked }))} />Carton units</label>
                <label className="flex items-center gap-2 rounded-lg border bg-background/70 p-3 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-primary" checked={draft.pack} onChange={(event) => setDraft((current) => ({ ...current, pack: event.target.checked }))} />Pack units</label>
                <label className="flex items-center gap-2 rounded-lg border bg-background/70 p-3 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-primary" checked={draft.wholesale} onChange={(event) => setDraft((current) => ({ ...current, wholesale: event.target.checked }))} />Wholesale prices</label>
                {draft.carton ? <>
                  <div><Label htmlFor="count-stock-carton-qty">Carton quantity</Label><Input id="count-stock-carton-qty" type="number" min="1" value={draft.cartonQty} onChange={(event) => setDraft((current) => ({ ...current, cartonQty: event.target.value }))} /></div>
                  <div><Label htmlFor="count-stock-packs-per-carton">Packs per carton</Label><Input id="count-stock-packs-per-carton" type="number" min="1" value={draft.packsPerCarton} onChange={(event) => setDraft((current) => ({ ...current, packsPerCarton: event.target.value }))} /></div>
                </> : null}
                {draft.pack ? <div><Label htmlFor="count-stock-pack-qty">Pack quantity</Label><Input id="count-stock-pack-qty" type="number" min="1" value={draft.packQty} onChange={(event) => setDraft((current) => ({ ...current, packQty: event.target.value }))} /></div> : null}
                {draft.carton || draft.pack ? <div><Label htmlFor="count-stock-pcs-count">Pieces per pack</Label><Input id="count-stock-pcs-count" type="number" min="1" value={draft.pcsCount} onChange={(event) => setDraft((current) => ({ ...current, pcsCount: event.target.value }))} /></div> : null}
                <div><Label htmlFor="count-stock-pcs-qty">Loose pieces</Label><Input id="count-stock-pcs-qty" type="number" min="0" value={draft.pcsQty} onChange={(event) => setDraft((current) => ({ ...current, pcsQty: event.target.value }))} /></div>
                <div><Label htmlFor="count-stock-cost">Purchase cost</Label><Input id="count-stock-cost" type="number" min="0" step="0.01" value={draft.costPrice} onChange={(event) => setDraft((current) => ({ ...current, costPrice: event.target.value }))} /></div>
                {draft.carton ? <div><Label htmlFor="count-stock-carton-price">Carton sales price</Label><Input id="count-stock-carton-price" type="number" min="0" step="0.01" value={draft.cartonSalesPrice} onChange={(event) => setDraft((current) => ({ ...current, cartonSalesPrice: event.target.value }))} /></div> : null}
                {draft.pack ? <div><Label htmlFor="count-stock-pack-price">Pack sales price</Label><Input id="count-stock-pack-price" type="number" min="0" step="0.01" value={draft.packSalesPrice} onChange={(event) => setDraft((current) => ({ ...current, packSalesPrice: event.target.value }))} /></div> : null}
                <div><Label htmlFor="count-stock-pcs-price">Piece sales price</Label><Input id="count-stock-pcs-price" type="number" min="0" step="0.01" value={draft.pcsSalesPrice} onChange={(event) => setDraft((current) => ({ ...current, pcsSalesPrice: event.target.value }))} /></div>
                <div><Label htmlFor="count-stock-expiry">Expiry date</Label><Input id="count-stock-expiry" type="date" value={draft.expiry} onChange={(event) => setDraft((current) => ({ ...current, expiry: event.target.value }))} /></div>
              </div>
              <div className="flex justify-end"><Button type="button" onClick={addLine}><Plus className="mr-2 h-4 w-4" />Add to stock table</Button></div>
            </div>
          ) : null}

          {lines.length ? (
            <div className="space-y-3">
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead><tr className="border-b bg-muted/40 text-left"><th className="p-2">Product</th><th className="p-2">Quantity</th><th className="p-2">Purchase cost</th><th className="p-2">Expiry</th><th className="p-2">Remove</th></tr></thead>
                  <tbody>{lines.map((line) => <tr key={productKey(line.productName)} className="border-b last:border-0">
                    <td className="p-2 font-medium">{line.productName}</td>
                    <td className="p-2">{stockPieces(line).toLocaleString()} pcs</td>
                    <td className="p-2">₦{Number(line.costPrice || 0).toLocaleString()}</td>
                    <td className="p-2">{line.expiry || "—"}</td>
                    <td className="p-2"><Button type="button" variant="ghost" size="icon" aria-label={`Remove ${line.productName}`} onClick={() => setLines((current) => current.filter((entry) => productKey(entry.productName) !== productKey(line.productName)))}><X className="h-4 w-4" /></Button></td>
                  </tr>)}</tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-end justify-between gap-3">
                <p className="font-semibold">Total purchase cost: ₦{total.toLocaleString()}</p>
                <div><Label htmlFor="count-stock-paid">Amount paid</Label><Input id="count-stock-paid" type="number" min="0" step="0.01" value={amountPaid} onChange={(event) => setAmountPaid(event.target.value)} /></div>
              </div>
              <div className="flex justify-end">
                <Button type="button" onClick={() => void save()} disabled={saving}>
                  {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                  {saving ? "Submitting..." : "Submit stock table"}
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
