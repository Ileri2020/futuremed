"use client"

import Link from "next/link"
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { format } from "date-fns"
import { Eye, EyeOff, Minus, Plus, Printer, RotateCcw, Save, ScanLine, Search, ShoppingCart, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatReceiptMoney, openSalesReceiptPrintWindow, type SalesReceipt } from "@/lib/sales-receipts"

type CatalogPricing = {
  costPrice?: number
  pcsCostPrice?: number
  cartonSalesPrice?: number
  packSalesPrice?: number
  pcsSalesPrice?: number
  wholesaleCartonSalesPrice?: number
  wholesalePackSalesPrice?: number
  wholesalePcsSalesPrice?: number
  packsPerCarton?: number
  pcsCount?: number
}

type AvailabilityItem = {
  productName: string
  expiry: string | null
  availablePieces: number
  cartons: number
  packs: number
  pieces: number
  packsPerCarton: number
  piecesPerPack: number
}

type OrderLineItem = {
  id: string
  productName: string
  wholesale: boolean
  quantity: number
  unitPrice: number
  costPrice?: number
  total: number
}

const SHOW_REMAINING_STORAGE_KEY = "futuremed-sales-show-remaining-stock"

const formatMoney = (value: number) =>
  `₦${Number(value || 0).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const parseNonNegativeNumber = (value: string) => {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? num : 0
}

export default function QuickSalesPage() {
  const router = useRouter()

  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date())
  const [dateRangeOpen, setDateRangeOpen] = useState(false)
  const [viewDate, setViewDate] = useState<Date>(() => new Date())
  const [viewRange, setViewRange] = useState<{ from?: Date; to?: Date }>({})

  const [productNames, setProductNames] = useState<string[]>([])
  const [barcodeProductMap, setBarcodeProductMap] = useState<Map<string, string[]>>(() => new Map())
  const [stockPricing, setStockPricing] = useState<Record<string, CatalogPricing>>({})
  const [catalogPrices, setCatalogPrices] = useState<Record<string, number>>({})
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, AvailabilityItem>>({})
  const [customerNames, setCustomerNames] = useState<string[]>([])
  const [catalogLoaded, setCatalogLoaded] = useState(false)

  const [searchQuery, setSearchQuery] = useState("")
  const [barcodeDialogOpen, setBarcodeDialogOpen] = useState(false)
  const [barcodeValue, setBarcodeValue] = useState("")
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(0)

  const [selectedProduct, setSelectedProduct] = useState<string | null>(null)
  const [isWholesale, setIsWholesale] = useState(false)
  const [quantityInput, setQuantityInput] = useState("1")
  const [showRemainingStock, setShowRemainingStock] = useState(true)

  const [orderItems, setOrderItems] = useState<OrderLineItem[]>([])
  const [customerName, setCustomerName] = useState("")
  const [customerDropdownOpen, setCustomerDropdownOpen] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "pos" | "cash&pos">("cash")
  const [cashPaid, setCashPaid] = useState("")
  const [posPayment, setPosPayment] = useState("")
  const [changeAmount, setChangeAmount] = useState("")

  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle")
  const [savedReceiptNumber, setSavedReceiptNumber] = useState<string | null>(null)
  const isSubmittingRef = useRef(false)
  const blurTimeoutRef = useRef<number | null>(null)
  const barcodeInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    try {
      const savedPref = window.localStorage.getItem(SHOW_REMAINING_STORAGE_KEY)
      if (savedPref === "false") {
        setShowRemainingStock(false)
      }
    } catch {
      // Ignore localStorage unavailability
    }
  }, [])

  useEffect(() => {
    if (!barcodeDialogOpen) return
    const focusTimer = window.setTimeout(() => barcodeInputRef.current?.focus(), 0)
    return () => window.clearTimeout(focusTimer)
  }, [barcodeDialogOpen])

  useEffect(() => {
    let active = true
    const loadData = async () => {
      try {
        const [catalogRes, productsRes, availabilityRes, customersRes] = await Promise.all([
          fetch("/api/inventory/sales/catalog"),
          fetch("/api/inventory/products?withPrices=true"),
          fetch("/api/inventory/products/availability"),
          fetch("/api/inventory/customers"),
        ])

        if (!active) return

        const catalogJson = catalogRes.ok ? await catalogRes.json() : null
        const productsJson = productsRes.ok ? await productsRes.json() : []
        const availabilityJson = availabilityRes.ok ? await availabilityRes.json() : []
        const customersJson = customersRes.ok ? await customersRes.json() : []

        const dbPriceMap: Record<string, number> = {}
        const dbNames: string[] = []
        const dbBarcodeMap = new Map<string, string[]>()
        if (Array.isArray(productsJson)) {
          productsJson.forEach((item: { name?: string; price?: number; barcode?: string | null }) => {
            const trimmed = String(item?.name || "").trim()
            if (trimmed) {
              dbNames.push(trimmed)
              dbPriceMap[trimmed] = Number(item?.price || 0)
              const barcode = String(item?.barcode || "").trim()
              if (barcode) {
                const matches = dbBarcodeMap.get(barcode) ?? []
                if (!matches.includes(trimmed)) dbBarcodeMap.set(barcode, [...matches, trimmed])
              }
            }
          })
        }

        const catalogProductList: string[] = Array.isArray(catalogJson?.productNames)
          ? catalogJson.productNames
          : []
        const mergedUniqueNames = Array.from(
          new Set([...dbNames, ...catalogProductList].map((name) => String(name || "").trim()).filter(Boolean))
        ).sort((a, b) => a.localeCompare(b))

        const availLookup: Record<string, AvailabilityItem> = {}
        if (Array.isArray(availabilityJson)) {
          availabilityJson.forEach((entry: AvailabilityItem) => {
            const key = String(entry?.productName || "").trim().toLowerCase()
            if (key) availLookup[key] = entry
          })
        }

        setCatalogPrices(dbPriceMap)
        setBarcodeProductMap(dbBarcodeMap)
        setStockPricing(catalogJson?.stockPricing && typeof catalogJson.stockPricing === "object" ? catalogJson.stockPricing : {})
        setProductNames(mergedUniqueNames)
        setAvailabilityMap(availLookup)
        setCustomerNames(Array.isArray(customersJson) ? customersJson : [])
      } catch (error) {
        console.error("Failed to load sales catalog", error)
        toast.error("Unable to load product catalog from database.")
      } finally {
        if (active) setCatalogLoaded(true)
      }
    }

    void loadData()
    return () => {
      active = false
    }
  }, [])

  const validProductMap = useMemo(() => {
    const map = new Map<string, string>()
    productNames.forEach((name) => {
      const trimmed = String(name || "").trim()
      if (trimmed) map.set(trimmed.toLowerCase(), trimmed)
    })
    return map
  }, [productNames])

  const getProductPrices = useCallback((name: string) => {
    const pricing = stockPricing[name.trim().toLowerCase()]
    const basePrice = catalogPrices[name] ?? 0
    const retailPrice =
      pricing?.pcsSalesPrice ??
      pricing?.packSalesPrice ??
      pricing?.cartonSalesPrice ??
      (pricing?.pcsCostPrice ? Number((pricing.pcsCostPrice * 1.3).toFixed(2)) : basePrice)
    const wholesalePrice =
      pricing?.wholesalePcsSalesPrice ??
      pricing?.wholesalePackSalesPrice ??
      pricing?.wholesaleCartonSalesPrice ??
      (pricing?.pcsCostPrice ? Number((pricing.pcsCostPrice * 1.1).toFixed(2)) : retailPrice)

    return {
      retailPrice: Number(retailPrice || 0),
      wholesalePrice: Number(wholesalePrice || 0),
      costPrice: pricing?.pcsCostPrice ?? pricing?.costPrice,
    }
  }, [catalogPrices, stockPricing])

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    const startsWith: string[] = []
    const includes: string[] = []
    productNames.forEach((name) => {
      const lower = name.toLowerCase()
      if (lower.startsWith(q)) startsWith.push(name)
      else if (lower.includes(q)) includes.push(name)
    })
    return [...startsWith, ...includes].slice(0, 40)
  }, [productNames, searchQuery])

  const filteredCustomers = useMemo(() => {
    const q = customerName.trim().toLowerCase()
    return customerNames
      .filter((entry) => !q || entry.toLowerCase().includes(q))
      .slice(0, 20)
  }, [customerName, customerNames])

  const selectedQuantity = useMemo(() => {
    const parsed = Math.floor(Number(quantityInput))
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 1
  }, [quantityInput])

  const selectedPricing = useMemo(() => {
    if (!selectedProduct) return { retailPrice: 0, wholesalePrice: 0, costPrice: undefined }
    return getProductPrices(selectedProduct)
  }, [getProductPrices, selectedProduct])

  const activeUnitPrice = isWholesale ? selectedPricing.wholesalePrice : selectedPricing.retailPrice
  const selectedTotalPrice = selectedQuantity * activeUnitPrice

  const selectedAvailablePieces = useMemo(() => {
    if (!selectedProduct) return 0
    return availabilityMap[selectedProduct.toLowerCase()]?.availablePieces ?? 0
  }, [selectedProduct, availabilityMap])

  const alreadyInOrderQty = useMemo(() => {
    if (!selectedProduct) return 0
    return orderItems
      .filter((item) => item.productName.toLowerCase() === selectedProduct.toLowerCase())
      .reduce((sum, item) => sum + item.quantity, 0)
  }, [orderItems, selectedProduct])

  const remainingQtyAfterOrder = selectedAvailablePieces - alreadyInOrderQty - selectedQuantity
  const remainingAmountAfterOrder = remainingQtyAfterOrder * activeUnitPrice

  const orderGrandTotal = useMemo(
    () => orderItems.reduce((sum, item) => sum + item.total, 0),
    [orderItems]
  )

  useEffect(() => {
    if (orderItems.length === 0) {
      setChangeAmount("")
      return
    }
    const cashVal = cashPaid.trim() === "" ? 0 : parseNonNegativeNumber(cashPaid)
    const posVal = posPayment.trim() === "" ? 0 : parseNonNegativeNumber(posPayment)
    const paidTotal =
      paymentMethod === "cash"
        ? cashVal
        : paymentMethod === "pos"
          ? posVal
          : cashVal + posVal
    if (cashPaid.trim() === "" && posPayment.trim() === "") {
      setChangeAmount("")
      return
    }
    setChangeAmount(String(Number((paidTotal - orderGrandTotal).toFixed(2))))
  }, [cashPaid, posPayment, paymentMethod, orderGrandTotal, orderItems.length])

  const handleToggleShowRemaining = () => {
    const next = !showRemainingStock
    setShowRemainingStock(next)
    try {
      window.localStorage.setItem(SHOW_REMAINING_STORAGE_KEY, String(next))
    } catch {
      // Ignore storage error
    }
  }

  const handleSelectProduct = (productName: string) => {
    const canonical = validProductMap.get(productName.trim().toLowerCase())
    if (!canonical) {
      toast.error("Only products currently in the database can be selected.")
      return
    }
    if (blurTimeoutRef.current) {
      window.clearTimeout(blurTimeoutRef.current)
    }
    setSelectedProduct(canonical)
    setSearchQuery(canonical)
    setDropdownOpen(false)
    setIsWholesale(false)
    setQuantityInput("1")
    setHighlightedIndex(0)
  }

  const handleBarcodeSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const barcode = barcodeValue.trim()
    if (!barcode) {
      toast.error("Scan or enter a product barcode first.")
      return
    }

    const matches = barcodeProductMap.get(barcode) ?? []
    if (matches.length === 0) {
      toast.error("No product in the database matches this barcode.")
      return
    }
    if (matches.length > 1) {
      toast.error("This barcode belongs to multiple products. Search by product name instead.")
      return
    }

    const productName = validProductMap.get(matches[0].toLowerCase())
    if (!productName) {
      toast.error("The scanned product is not available in the loaded database catalog.")
      return
    }

    handleSelectProduct(productName)
    setBarcodeValue("")
    setBarcodeDialogOpen(false)
  }

  const adjustQuantity = (delta: number) => {
    const next = Math.max(1, selectedQuantity + delta)
    setQuantityInput(String(next))
  }

  const handleAddToSalesList = () => {
    if (saveState === "saved" || saveState === "saving") {
      toast.error("This customer order is being saved or has already been saved.")
      return
    }
    if (!selectedProduct || !validProductMap.has(selectedProduct.toLowerCase())) {
      toast.error("Select a valid product from the database dropdown first.")
      return
    }
    if (selectedQuantity < 1) {
      toast.error("Quantity must be at least 1.")
      return
    }

    const canonicalName = validProductMap.get(selectedProduct.toLowerCase())!
    const pricing = getProductPrices(canonicalName)
    const unitPrice = isWholesale ? pricing.wholesalePrice : pricing.retailPrice

    setOrderItems((prev) => {
      const existingIndex = prev.findIndex(
        (item) => item.productName.toLowerCase() === canonicalName.toLowerCase() && item.wholesale === isWholesale
      )
      if (existingIndex >= 0) {
        return prev.map((item, idx) => {
          if (idx !== existingIndex) return item
          const nextQty = item.quantity + selectedQuantity
          return {
            ...item,
            quantity: nextQty,
            unitPrice,
            total: Number((nextQty * unitPrice).toFixed(2)),
          }
        })
      }
      return [
        ...prev,
        {
          id: `${canonicalName}-${isWholesale ? "W" : "R"}-${Date.now()}`,
          productName: canonicalName,
          wholesale: isWholesale,
          quantity: selectedQuantity,
          unitPrice,
          costPrice: pricing.costPrice,
          total: Number((selectedQuantity * unitPrice).toFixed(2)),
        },
      ]
    })

    setQuantityInput("1")
    setSaveState("idle")
    toast.success(`Added ${selectedQuantity} × ${canonicalName} (${isWholesale ? "Wholesale" : "Retail"})`)
  }

  const handleRemoveOrderItem = (id: string) => {
    if (saveState === "saved" || saveState === "saving") return
    setOrderItems((prev) => prev.filter((item) => item.id !== id))
  }

  const handleStartNewOrder = () => {
    isSubmittingRef.current = false
    setOrderItems([])
    setCustomerName("")
    setPaymentMethod("cash")
    setCashPaid("")
    setPosPayment("")
    setChangeAmount("")
    setSaveState("idle")
    setSavedReceiptNumber(null)
    setSelectedProduct(null)
    setSearchQuery("")
    setDropdownOpen(false)
    setCustomerDropdownOpen(false)
    setQuantityInput("1")
    setIsWholesale(false)
  }

  const buildReceiptObject = (receiptNo?: string): SalesReceipt => {
    const parsedCash = cashPaid.trim() === "" ? 0 : parseNonNegativeNumber(cashPaid)
    const parsedPos = posPayment.trim() === "" ? 0 : parseNonNegativeNumber(posPayment)
    const parsedChange = changeAmount.trim() === "" ? 0 : Number(changeAmount) || 0
    return {
      receiptNumber: receiptNo || savedReceiptNumber || `FM-${Date.now()}`,
      customerName: customerName.trim() || "Walk-in Customer",
      date: format(selectedDate, "PPP"),
      paymentMethod,
      cashPaid: parsedCash,
      posPayment: parsedPos,
      change: parsedChange,
      total: orderGrandTotal,
      rows: orderItems.map((item) => ({
        productName: item.productName,
        quantity: `${item.quantity} pc${item.quantity === 1 ? "" : "s"} (${item.wholesale ? "Wholesale" : "Retail"})`,
        unitPrice: item.unitPrice,
        total: item.total,
      })),
    }
  }

  const handleSaveOrder = async () => {
    if (isSubmittingRef.current || saveState === "saving" || saveState === "saved") {
      return
    }
    if (orderItems.length === 0) {
      toast.error("Add at least one product before saving.")
      return
    }
    if (validProductMap.size === 0) {
      toast.error("Product catalog is still loading. Please wait.")
      return
    }

    const unknownItems = orderItems.filter(
      (item) => !validProductMap.has(item.productName.trim().toLowerCase())
    )
    if (unknownItems.length > 0) {
      toast.error(
        `Cannot sell product not in database: ${unknownItems.map((item) => item.productName).join(", ")}`
      )
      return
    }

    isSubmittingRef.current = true
    setSaveState("saving")

    const payload = {
      date: { date: format(selectedDate, "yyyy-MM-dd") },
      customerName: customerName.trim() || undefined,
      paymentMethod,
      cashPaid: cashPaid.trim() === "" ? undefined : parseNonNegativeNumber(cashPaid),
      posPayment: posPayment.trim() === "" ? undefined : parseNonNegativeNumber(posPayment),
      change: changeAmount.trim() === "" ? undefined : Number(changeAmount),
      rows: orderItems.map((item, idx) => ({
        sn: idx + 1,
        productName: validProductMap.get(item.productName.toLowerCase()) || item.productName,
        pcsQty: item.quantity,
        totalPcs: item.quantity,
        wholesale: item.wholesale,
        salesPrice: item.unitPrice,
        price: item.unitPrice,
        costPrice: item.costPrice,
        total: item.total,
      })),
    }

    try {
      const response = await fetch("/api/inventory/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const data = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(data?.error || "Failed to save sale")
      }

      const generatedReceipt = `FM-${Date.now()}`
      setSavedReceiptNumber(generatedReceipt)
      setSaveState("saved")

      // Reflect deducted stock locally immediately so remaining counter updates accurately
      setAvailabilityMap((prev) => {
        const next = { ...prev }
        orderItems.forEach((item) => {
          const key = item.productName.toLowerCase()
          if (next[key]) {
            next[key] = {
              ...next[key],
              availablePieces: next[key].availablePieces - item.quantity,
            }
          }
        })
        return next
      })

      toast.success("Sale saved successfully.")
    } catch (error) {
      isSubmittingRef.current = false
      setSaveState("error")
      toast.error(error instanceof Error ? error.message : "Failed to save sale")
    }
  }

  const handlePrintReceipt = () => {
    if (orderItems.length === 0) {
      toast.error("Add items to the sales list before printing.")
      return
    }
    const receipt = buildReceiptObject()
    const opened = openSalesReceiptPrintWindow([receipt])
    if (!opened) {
      toast.error("Popup blocked. Allow popups to print the receipt.")
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 overflow-x-hidden p-4 sm:p-6">
      {/* Header bar */}
      <div className="relative isolate flex flex-col justify-between gap-4 overflow-hidden rounded-3xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/35 p-5 shadow-lg shadow-accent/25 sm:flex-row sm:items-center sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/30 to-accent/35 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-16 -left-12 h-36 w-36 rounded-full bg-gradient-to-br from-accent/10 via-accent/25 to-accent-secondary/30 blur-3xl" />
        <div className="relative z-10">
          <p className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-primary">FutureMed · Point of sale</p>
          <h1 className="text-3xl font-black tracking-tight text-foreground">Quick sales</h1>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Choose a catalog product, set a price and quantity, then save a customer receipt.
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-2">
          <Button variant="outline" asChild>
            <Link href="/multisales" className="border-accent/30 bg-background/70 hover:bg-accent/10">Multisales</Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push(`/sales/${format(selectedDate, "yyyy-MM-dd")}`)}
            className="border-accent/30 bg-background/70 hover:bg-accent/10"
          >
            Today&apos;s sales
          </Button>
          <Dialog open={dateRangeOpen} onOpenChange={setDateRangeOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" className="border-accent/30 bg-background/70 hover:bg-accent/10">View sales</Button>
            </DialogTrigger>
            <DialogContent className="max-w-md">
              <DialogHeader>
                <DialogTitle>View saved sales</DialogTitle>
                <DialogDescription>Select a date or date range to view saved sales entries.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div>
                  <Label htmlFor="single-date">Single date</Label>
                  <input
                    id="single-date"
                    type="date"
                    className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                    value={format(viewDate, "yyyy-MM-dd")}
                    onChange={(event) => {
                      if (!event.target.value) return
                      setViewDate(new Date(`${event.target.value}T00:00:00`))
                      setViewRange({ from: undefined, to: undefined })
                    }}
                  />
                </div>
                <div>
                  <Label htmlFor="range-from">Range from</Label>
                  <input
                    id="range-from"
                    type="date"
                    className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                    value={viewRange.from ? format(viewRange.from, "yyyy-MM-dd") : ""}
                    onChange={(event) =>
                      setViewRange((prev) => ({
                        ...prev,
                        from: event.target.value ? new Date(`${event.target.value}T00:00:00`) : undefined,
                      }))
                    }
                  />
                </div>
                <div>
                  <Label htmlFor="range-to">Range to</Label>
                  <input
                    id="range-to"
                    type="date"
                    className="mt-2 w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                    value={viewRange.to ? format(viewRange.to, "yyyy-MM-dd") : ""}
                    onChange={(event) =>
                      setViewRange((prev) => ({
                        ...prev,
                        to: event.target.value ? new Date(`${event.target.value}T00:00:00`) : undefined,
                      }))
                    }
                  />
                </div>
              </div>
              <DialogFooter>
                <Button
                  variant="outline"
                  onClick={() => {
                    router.push("/sales/all")
                    setDateRangeOpen(false)
                  }}
                >
                  All
                </Button>
                <Button
                  onClick={() => {
                    const from = viewRange.from ? format(viewRange.from, "yyyy-MM-dd") : ""
                    const to = viewRange.to ? format(viewRange.to, "yyyy-MM-dd") : ""
                    router.push(from && to ? `/sales/${from}_to_${to}` : `/sales/${format(viewDate, "yyyy-MM-dd")}`)
                    setDateRangeOpen(false)
                  }}
                >
                  OK
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Product Search Input with Multisales-style DB-only dropdown */}
      <Card className="relative isolate overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 shadow-md shadow-accent/25">
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl" />
        <CardContent className="relative z-10 pt-5">
          <div>
            <Label htmlFor="quick-sales-search" className="mb-2 block text-sm font-medium text-foreground">
              Select product to sell
            </Label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
              <div className="relative min-w-0 flex-1">
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="quick-sales-search"
                    type="text"
                    role="combobox"
                    aria-expanded={dropdownOpen}
                    aria-autocomplete="list"
                    autoComplete="off"
                    placeholder={catalogLoaded ? "Type letters of a product in database..." : "Loading product catalog..."}
                    className="h-11 pl-9 pr-9 text-sm"
                    value={searchQuery}
                    onFocus={() => {
                      if (searchQuery.trim().length > 0 && searchQuery !== selectedProduct) {
                        setDropdownOpen(true)
                      }
                    }}
                    onBlur={() => {
                      blurTimeoutRef.current = window.setTimeout(() => {
                        setDropdownOpen(false)
                      }, 150)
                    }}
                    onChange={(event) => {
                      const nextValue = event.target.value
                      setSearchQuery(nextValue)
                      setHighlightedIndex(0)
                      setDropdownOpen(nextValue.trim().length > 0)
                      if (selectedProduct && nextValue.trim().toLowerCase() !== selectedProduct.toLowerCase()) {
                        setSelectedProduct(null)
                      }
                    }}
                    onKeyDown={(event) => {
                      if (!dropdownOpen || filteredProducts.length === 0) return
                      if (event.key === "ArrowDown") {
                        event.preventDefault()
                        setHighlightedIndex((prev) => (prev + 1) % filteredProducts.length)
                      } else if (event.key === "ArrowUp") {
                        event.preventDefault()
                        setHighlightedIndex((prev) => (prev - 1 + filteredProducts.length) % filteredProducts.length)
                      } else if (event.key === "Enter") {
                        event.preventDefault()
                        const target = filteredProducts[highlightedIndex]
                        if (target) handleSelectProduct(target)
                      } else if (event.key === "Escape") {
                        setDropdownOpen(false)
                      }
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      className="absolute right-2.5 rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                      onClick={() => {
                        setSearchQuery("")
                        setSelectedProduct(null)
                        setDropdownOpen(false)
                      }}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                {dropdownOpen && searchQuery.trim().length > 0 && (
                  <div className="absolute left-0 right-0 z-50 mt-1.5 max-h-72 overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-lg">
                    {filteredProducts.length > 0 ? (
                      filteredProducts.map((productName, idx) => {
                        const { retailPrice, wholesalePrice } = getProductPrices(productName)
                        const avail = availabilityMap[productName.toLowerCase()]?.availablePieces ?? 0
                        const isHighlighted = idx === highlightedIndex
                        return (
                          <button
                            key={productName}
                            type="button"
                            onMouseDown={(event) => {
                              event.preventDefault()
                              handleSelectProduct(productName)
                            }}
                            className={`flex w-full items-center justify-between gap-3 rounded-sm px-3 py-2 text-left text-sm transition-colors ${
                              isHighlighted
                                ? "bg-accent text-accent-foreground"
                                : "text-popover-foreground hover:bg-accent hover:text-accent-foreground"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-medium">{productName}</div>
                              <div className="text-xs text-muted-foreground">
                                (Retail {formatMoney(retailPrice)} · Wholesale {formatMoney(wholesalePrice)})
                              </div>
                            </div>
                            <span className="shrink-0 rounded bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                              {avail} pcs
                            </span>
                          </button>
                        )
                      })
                    ) : (
                      <div className="px-3 py-3 text-sm text-muted-foreground">
                        No matching product in database. Only existing catalog products can be sold.
                      </div>
                    )}
                  </div>
                )}
              </div>
              <Button
                type="button"
                variant="outline"
                className="h-11 shrink-0 border-accent/40 sm:w-auto"
                disabled={!catalogLoaded}
                onClick={() => setBarcodeDialogOpen(true)}
              >
                <ScanLine className="mr-2 h-4 w-4" />
                Scan barcode
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={barcodeDialogOpen}
        onOpenChange={(open) => {
          setBarcodeDialogOpen(open)
          if (!open) setBarcodeValue("")
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Scan product barcode</DialogTitle>
            <DialogDescription>
              Connect a USB or Bluetooth scanner in keyboard mode, then scan while this field is focused. Most scanners enter the code and press Enter.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleBarcodeSubmit} className="space-y-4">
            <Label htmlFor="barcode-scan-input">Barcode</Label>
            <Input
              ref={barcodeInputRef}
              id="barcode-scan-input"
              type="text"
              autoComplete="off"
              autoFocus
              value={barcodeValue}
              onChange={(event) => setBarcodeValue(event.target.value)}
              placeholder="Scan or enter barcode"
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setBarcodeDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">
                <Search className="mr-2 h-4 w-4" />
                Find product
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Selected Product Card */}
      {selectedProduct && !dropdownOpen && (
        <Card className="relative isolate overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 shadow-md shadow-accent/30">
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl" />
          <CardHeader className="relative z-10 pb-3">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Selected Product
                </p>
                <CardTitle className="mt-1 text-xl font-bold text-foreground">{selectedProduct}</CardTitle>
              </div>
              <div className="flex flex-col items-start sm:items-end">
                <span className="text-xs text-muted-foreground">
                  {isWholesale ? "Wholesale Unit Price" : "Retail Unit Price"}
                </span>
                <span className="text-xl font-bold text-primary">{formatMoney(activeUnitPrice)}</span>
              </div>
            </div>
          </CardHeader>

          <CardContent className="relative z-10 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-center">
              {/* Small slider toggle UI for Retail / Wholesale */}
              <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 p-3">
                <span className="text-xs font-medium text-muted-foreground">Pricing Mode</span>
                <div className="flex items-center justify-between gap-2">
                  <span className={`text-sm font-medium ${!isWholesale ? "text-primary" : "text-muted-foreground"}`}>
                    Retail
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isWholesale}
                    aria-label="Toggle Wholesale or Retail pricing"
                    onClick={() => setIsWholesale((prev) => !prev)}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                      isWholesale ? "bg-primary" : "bg-muted-foreground/40"
                    }`}
                  >
                    <span
                      className={`pointer-events-none block h-5 w-5 rounded-full bg-background shadow-sm transition-transform ${
                        isWholesale ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                  <span className={`text-sm font-medium ${isWholesale ? "text-primary" : "text-muted-foreground"}`}>
                    Wholesale
                  </span>
                </div>
              </div>

              {/* Quantity input with - on left and + in front */}
              <div className="flex flex-col gap-1.5 rounded-lg border border-border bg-muted/30 p-3">
                <Label htmlFor="selected-product-qty" className="text-xs font-medium text-muted-foreground">
                  Quantity
                </Label>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Decrease quantity"
                    className="h-9 w-9 shrink-0"
                    onClick={() => adjustQuantity(-1)}
                    disabled={selectedQuantity <= 1}
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input
                    id="selected-product-qty"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    className="h-9 text-center font-semibold"
                    value={quantityInput}
                    onChange={(event) => {
                      const raw = event.target.value
                      if (raw === "") {
                        setQuantityInput("")
                        return
                      }
                      const num = Math.floor(Number(raw))
                      if (Number.isFinite(num) && num >= 1) {
                        setQuantityInput(String(num))
                      }
                    }}
                    onBlur={() => {
                      if (!quantityInput || Number(quantityInput) < 1) {
                        setQuantityInput("1")
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Increase quantity"
                    className="h-9 w-9 shrink-0"
                    onClick={() => adjustQuantity(1)}
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Selected product total price */}
              <div className="flex flex-col justify-between gap-1 rounded-lg border border-primary/20 bg-primary/5 p-3">
                <span className="text-xs font-medium text-muted-foreground">Total Price</span>
                <span className="text-2xl font-bold text-foreground">{formatMoney(selectedTotalPrice)}</span>
              </div>
            </div>

            {/* Remaining stock qty & amount after deducting customer order + Eye localStorage toggle */}
            <div className="flex flex-col justify-between gap-3 rounded-lg border border-border bg-background/60 p-3 sm:flex-row sm:items-center">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={showRemainingStock ? "Hide remaining stock details" : "Show remaining stock details"}
                  onClick={handleToggleShowRemaining}
                  className="h-8 w-8 shrink-0 text-muted-foreground hover:text-foreground"
                >
                  {showRemainingStock ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                </Button>
                <span className="text-xs font-medium text-muted-foreground">
                  Remaining stock after customer order:
                </span>
              </div>

              {showRemainingStock ? (
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <span
                    className={`font-semibold ${
                      remainingQtyAfterOrder < 0 ? "text-destructive" : "text-foreground"
                    }`}
                  >
                    Qty Left: {remainingQtyAfterOrder} pc{Math.abs(remainingQtyAfterOrder) === 1 ? "" : "s"}
                  </span>
                  <span
                    className={`font-semibold ${
                      remainingAmountAfterOrder < 0 ? "text-destructive" : "text-primary"
                    }`}
                  >
                    Amount Left: {formatMoney(remainingAmountAfterOrder)}
                  </span>
                </div>
              ) : (
                <span className="text-xs italic text-muted-foreground">Hidden (saved in browser)</span>
              )}
            </div>
          </CardContent>

          <CardFooter className="relative z-10 flex justify-end border-t border-border/70 pt-4">
            <Button
              type="button"
              onClick={handleAddToSalesList}
              disabled={saveState === "saving" || saveState === "saved"}
              className="w-full gap-2 sm:w-auto"
            >
              <ShoppingCart className="h-4 w-4" />
              Add to sales list
            </Button>
          </CardFooter>
        </Card>
      )}

      {/* Customer's Order Receipt Table */}
      {orderItems.length > 0 && (
        <Card className="relative isolate overflow-hidden rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/10 to-accent/25 shadow-md shadow-accent/25">
          <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl" />
          <CardHeader className="border-b border-border pb-4">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="text-lg font-bold text-foreground">Customer Order Receipt</CardTitle>
                <p className="text-xs text-muted-foreground">
                  {savedReceiptNumber ? `Receipt #${savedReceiptNumber} · Saved` : "Review items, save once, and print receipt."}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Label htmlFor="pos-sale-date" className="text-xs text-muted-foreground">
                  Date
                </Label>
                <input
                  id="pos-sale-date"
                  type="date"
                  disabled={saveState === "saving" || saveState === "saved"}
                  className="rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-foreground disabled:opacity-60"
                  value={format(selectedDate, "yyyy-MM-dd")}
                  onChange={(event) => {
                    if (!event.target.value) return
                    setSelectedDate(new Date(`${event.target.value}T00:00:00`))
                  }}
                />
              </div>
            </div>

            {/* Customer and payment metadata */}
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Label htmlFor="pos-customer-name" className="text-xs text-muted-foreground">
                  Customer name (optional)
                </Label>
                <Input
                  id="pos-customer-name"
                  type="text"
                  autoComplete="off"
                  disabled={saveState === "saving" || saveState === "saved"}
                  placeholder="Walk-in Customer"
                  className="mt-1 h-9 text-sm"
                  value={customerName}
                  onFocus={() => setCustomerDropdownOpen(true)}
                  onBlur={() => window.setTimeout(() => setCustomerDropdownOpen(false), 120)}
                  onChange={(event) => {
                    setCustomerName(event.target.value)
                    setCustomerDropdownOpen(true)
                  }}
                />
                {customerDropdownOpen && saveState !== "saved" && filteredCustomers.length > 0 && (
                  <div className="absolute left-0 right-0 z-40 mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-popover p-1 shadow-md">
                    {filteredCustomers.map((name) => (
                      <button
                        key={name}
                        type="button"
                        className="block w-full rounded-sm px-2.5 py-1.5 text-left text-xs text-popover-foreground hover:bg-accent hover:text-accent-foreground"
                        onMouseDown={(event) => {
                          event.preventDefault()
                          setCustomerName(name)
                          setCustomerDropdownOpen(false)
                        }}
                      >
                        {name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <Label htmlFor="pos-payment-method" className="text-xs text-muted-foreground">
                  Payment method
                </Label>
                <select
                  id="pos-payment-method"
                  disabled={saveState === "saving" || saveState === "saved"}
                  className="mt-1 h-9 w-full rounded-md border border-border bg-background px-2.5 text-sm text-foreground disabled:opacity-60"
                  value={paymentMethod}
                  onChange={(event) => setPaymentMethod(event.target.value as "cash" | "pos" | "cash&pos")}
                >
                  <option value="cash">Cash</option>
                  <option value="pos">POS</option>
                  <option value="cash&pos">Cash &amp; POS</option>
                </select>
              </div>

              {paymentMethod !== "pos" && (
                <div>
                  <Label htmlFor="pos-cash-paid" className="text-xs text-muted-foreground">
                    Cash paid
                  </Label>
                  <Input
                    id="pos-cash-paid"
                    type="number"
                    min={0}
                    disabled={saveState === "saving" || saveState === "saved"}
                    placeholder="0.00"
                    className="mt-1 h-9 text-sm"
                    value={cashPaid}
                    onChange={(event) => setCashPaid(event.target.value)}
                  />
                </div>
              )}

              {paymentMethod !== "cash" && (
                <div>
                  <Label htmlFor="pos-pos-paid" className="text-xs text-muted-foreground">
                    POS payment
                  </Label>
                  <Input
                    id="pos-pos-paid"
                    type="number"
                    min={0}
                    disabled={saveState === "saving" || saveState === "saved"}
                    placeholder="0.00"
                    className="mt-1 h-9 text-sm"
                    value={posPayment}
                    onChange={(event) => setPosPayment(event.target.value)}
                  />
                </div>
              )}

              <div>
                <Label htmlFor="pos-change" className="text-xs text-muted-foreground">
                  Change
                </Label>
                <Input
                  id="pos-change"
                  readOnly
                  className="mt-1 h-9 bg-muted/40 text-sm font-medium"
                  value={changeAmount === "" ? "" : formatReceiptMoney(Number(changeAmount))}
                  placeholder="0.00"
                />
              </div>
            </div>
          </CardHeader>

          <CardContent className="relative z-10 p-0">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">S/N</TableHead>
                    <TableHead>Product</TableHead>
                    <TableHead>Mode</TableHead>
                    <TableHead className="text-right">Qty</TableHead>
                    <TableHead className="text-right">Unit Price</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="w-14 text-right">Remove</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {orderItems.map((item, idx) => (
                    <TableRow key={item.id}>
                      <TableCell className="text-muted-foreground">{idx + 1}</TableCell>
                      <TableCell className="font-medium text-foreground">{item.productName}</TableCell>
                      <TableCell>
                        <span
                          className={`inline-flex rounded px-2 py-0.5 text-xs font-medium ${
                            item.wholesale
                              ? "bg-primary/15 text-primary"
                              : "bg-muted text-muted-foreground"
                          }`}
                        >
                          {item.wholesale ? "Wholesale" : "Retail"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right font-medium">{item.quantity}</TableCell>
                      <TableCell className="text-right">{formatMoney(item.unitPrice)}</TableCell>
                      <TableCell className="text-right font-semibold">{formatMoney(item.total)}</TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label={`Remove ${item.productName}`}
                          disabled={saveState === "saved" || saveState === "saving"}
                          onClick={() => handleRemoveOrderItem(item.id)}
                          className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-muted/30 font-bold">
                    <TableCell colSpan={5} className="text-right text-base">
                      Grand Total
                    </TableCell>
                    <TableCell className="text-right text-base text-primary">
                      {formatMoney(orderGrandTotal)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </CardContent>

          <CardFooter className="relative z-10 flex flex-col justify-between gap-3 border-t border-border/70 pt-4 sm:flex-row sm:items-center">
            <div className="text-sm text-muted-foreground">
              {orderItems.length} item{orderItems.length === 1 ? "" : "s"} in receipt
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {saveState === "saved" && (
                <Button type="button" variant="outline" onClick={handleStartNewOrder} className="gap-1.5">
                  <RotateCcw className="h-4 w-4" />
                  New order
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                onClick={handlePrintReceipt}
                className="gap-1.5"
              >
                <Printer className="h-4 w-4" />
                Print
              </Button>
              <Button
                type="button"
                onClick={handleSaveOrder}
                disabled={saveState === "saving" || saveState === "saved"}
                className="gap-1.5"
              >
                <Save className="h-4 w-4" />
                {saveState === "saving" ? "Saving..." : saveState === "saved" ? "Saved" : "Save"}
              </Button>
            </div>
          </CardFooter>
        </Card>
      )}
    </div>
  )
}
