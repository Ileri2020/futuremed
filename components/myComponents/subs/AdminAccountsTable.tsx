"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Loader2, Plus, Trash2, Users } from "lucide-react"
import { toast } from "sonner"
import { STAFF_PERMISSION_KEYS, type StaffPermission } from "@/lib/staff-permissions"

type Account = {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  avatarUrl: string | null
  role: string
  staffPermissions: string[]
  createdAt: string
}

const permissionLabels: Record<StaffPermission, string> = {
  editSales: "Edit sales",
  inputStock: "Input stock",
  editStock: "Edit stock",
  enterExpenses: "Enter expenses",
  editExpenses: "Edit expenses",
}

const universalPermissions = [
  { key: "enterSales", label: "Enter sales" },
  { key: "stockCount", label: "Stock count" },
] as const

const emptyDraft = {
  name: "",
  email: "",
  phone: "",
  password: "",
  role: "staff",
}

export function AdminAccountsTable() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [selected, setSelected] = useState<Account | null>(null)
  const [role, setRole] = useState("customer")
  const [permissions, setPermissions] = useState<StaffPermission[]>([])
  const [nameFilter, setNameFilter] = useState("")
  const [roleFilter, setRoleFilter] = useState("all")
  const [createdFrom, setCreatedFrom] = useState("")
  const [createdTo, setCreatedTo] = useState("")
  const [createOpen, setCreateOpen] = useState(false)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState(emptyDraft)
  const [createPermissions, setCreatePermissions] = useState<StaffPermission[]>([])

  const loadAccounts = useCallback(async () => {
    setLoading(true)
    try {
      const response = await fetch("/api/admin/accounts", { cache: "no-store" })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || "Unable to load accounts")
      setAccounts(data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to load accounts")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadAccounts()
  }, [loadAccounts])

  const openRoleDialog = (account: Account) => {
    setSelected(account)
    setRole(account.role === "professional" ? "customer" : account.role)
    setPermissions(account.staffPermissions.filter((permission): permission is StaffPermission =>
      STAFF_PERMISSION_KEYS.includes(permission as StaffPermission)
    ))
  }

  const saveChanges = async () => {
    if (!selected) return
    setSaving(true)
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: selected.id, role, staffPermissions: permissions }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to update account")
      setAccounts((current) => current.map((account) => account.id === result.id ? result : account))
      setSelected(null)
      toast.success("Account role and permissions updated")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to update account")
    } finally {
      setSaving(false)
    }
  }

  const deleteAccount = async (account: Account) => {
    const confirmed = window.confirm(
      `Delete ${account.name || account.email || account.phone || "this account"}? Their profile and personal account data will be removed. Existing sales orders will be retained without identifying customer details.`
    )
    if (!confirmed) return
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: account.id }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to delete account")
      setAccounts((current) => current.filter((entry) => entry.id !== account.id))
      toast.success("Account deleted")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to delete account")
    }
  }

  const togglePermission = (permission: StaffPermission, checked: boolean) => {
    setPermissions((current) => checked
      ? [...new Set([...current, permission])]
      : current.filter((value) => value !== permission))
  }

  const toggleCreatePermission = (permission: StaffPermission, checked: boolean) => {
    setCreatePermissions((current) => checked
      ? [...new Set([...current, permission])]
      : current.filter((value) => value !== permission))
  }

  const createAccount = async () => {
    if (draft.name.trim().length < 2 || (!draft.email.trim() && !draft.phone.trim()) || draft.password.length < 8) {
      toast.error("Enter a name, an email or phone number, and a password of at least 8 characters.")
      return
    }

    setCreating(true)
    try {
      const response = await fetch("/api/admin/accounts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...draft,
          staffPermissions: draft.role === "staff" ? createPermissions : [],
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || "Unable to create account")
      setAccounts((current) => [result, ...current])
      setCreateOpen(false)
      setDraft(emptyDraft)
      setCreatePermissions([])
      toast.success(`${result.role} account created`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Unable to create account")
    } finally {
      setCreating(false)
    }
  }

  const filteredAccounts = useMemo(() => accounts.filter((account) => {
    const nameMatches = (account.name || "").toLowerCase().includes(nameFilter.trim().toLowerCase())
    const accountRole = account.role === "professional" ? "customer" : account.role
    const roleMatches = roleFilter === "all" || accountRole === roleFilter
    const created = new Date(account.createdAt)
    const createdDate = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, "0")}-${String(created.getDate()).padStart(2, "0")}`
    return nameMatches && roleMatches && (!createdFrom || createdDate >= createdFrom) && (!createdTo || createdDate <= createdTo)
  }), [accounts, nameFilter, roleFilter, createdFrom, createdTo])

  const clearFilters = () => {
    setNameFilter("")
    setRoleFilter("all")
    setCreatedFrom("")
    setCreatedTo("")
  }

  return (
    <section className="mt-8 rounded-2xl border border-accent/30 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-6 text-card-foreground shadow-md shadow-accent/35">
      <div className="mb-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Users className="h-6 w-6 text-primary" />
          <div>
            <h3 className="text-2xl font-black tracking-tight">Accounts</h3>
            <p className="text-sm text-muted-foreground">Manage accounts, credentials, roles, and staff permissions</p>
          </div>
        </div>
        <Button type="button" className="shrink-0 gap-2" onClick={() => { setDraft(emptyDraft); setCreatePermissions([]); setCreateOpen(true) }}>
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Create account</span>
        </Button>
      </div>

      <div className="mb-4 grid gap-3 rounded-xl border border-accent/20 bg-background/50 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_160px_170px_170px_auto]">
        <Input aria-label="Filter accounts by name" placeholder="Filter by name..." value={nameFilter} onChange={(event) => setNameFilter(event.target.value)} />
        <select aria-label="Filter accounts by role" className="h-10 rounded-md border bg-background px-3 text-sm" value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
          <option value="all">All roles</option>
          <option value="customer">Customer</option>
          <option value="wholesaler">Wholesaler</option>
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="shrink-0">Created from</span>
          <Input aria-label="Created from date" type="date" value={createdFrom} max={createdTo || undefined} onChange={(event) => setCreatedFrom(event.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="shrink-0">Created to</span>
          <Input aria-label="Created to date" type="date" value={createdTo} min={createdFrom || undefined} onChange={(event) => setCreatedTo(event.target.value)} />
        </label>
        <Button type="button" variant="outline" onClick={clearFilters}>Clear filters</Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[780px] text-sm">
          <thead>
            <tr className="border-b text-left text-muted-foreground">
              <th className="p-3 font-semibold">Account</th>
              <th className="p-3 font-semibold">Email / phone</th>
              <th className="p-3 font-semibold">Role</th>
              <th className="p-3 font-semibold">Created</th>
              <th className="p-3 text-right font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></td></tr>
            ) : filteredAccounts.length ? filteredAccounts.map((account) => (
              <tr key={account.id} className="border-b last:border-0">
                <td className="p-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage src={account.avatarUrl || undefined} alt="" />
                      <AvatarFallback>{(account.name || account.email || account.phone || "?").slice(0, 1).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <span className="font-medium">{account.name || "—"}</span>
                  </div>
                </td>
                <td className="p-3">
                  <div className="flex flex-col">
                    <span>{account.email || "—"}</span>
                    {account.phone && <span className="text-xs text-muted-foreground">{account.phone}</span>}
                  </div>
                </td>
                <td className="p-3">
                  <Button variant="ghost" className="h-auto p-0" onClick={() => openRoleDialog(account)} aria-label={`Change role for ${account.name || account.email || account.phone || "account"}`}>
                    <Badge variant={account.role === "admin" ? "destructive" : account.role === "staff" ? "default" : "secondary"} className="capitalize">
                      {account.role === "professional" ? "customer" : account.role || "customer"}
                    </Badge>
                  </Button>
                </td>
                <td className="p-3 text-muted-foreground">{new Date(account.createdAt).toLocaleDateString()}</td>
                <td className="p-3 text-right">
                  <Button variant="ghost" size="icon" className="text-destructive hover:text-destructive" onClick={() => void deleteAccount(account)} aria-label={`Delete ${account.name || account.email || account.phone || "account"}`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </td>
              </tr>
            )) : (
              <tr><td colSpan={5} className="p-8 text-center text-muted-foreground">No accounts match these filters.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <Dialog open={createOpen} onOpenChange={(open) => { if (!creating) setCreateOpen(open) }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Create account</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input autoComplete="name" placeholder="Full name" value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} />
            <Input autoComplete="email" placeholder="Email address (optional)" type="email" value={draft.email} onChange={(event) => setDraft((current) => ({ ...current, email: event.target.value }))} />
            <Input autoComplete="tel" placeholder="Phone number (optional)" type="tel" value={draft.phone} onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))} />
            <Input autoComplete="new-password" placeholder="Set password (at least 8 characters)" type="password" value={draft.password} onChange={(event) => setDraft((current) => ({ ...current, password: event.target.value }))} />
            <select aria-label="New account role" className="h-10 w-full rounded-md border bg-background px-3 text-sm" value={draft.role} onChange={(event) => setDraft((current) => ({ ...current, role: event.target.value }))}>
              <option value="customer">Customer</option>
              <option value="wholesaler">Wholesaler</option>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
            {draft.role === "staff" && (
              <div className="space-y-3 rounded-xl border p-4">
                <div>
                  <p className="font-semibold">Staff permissions</p>
                  <p className="text-xs text-muted-foreground">Sales entry and stock counts are available to all staff.</p>
                </div>
                {universalPermissions.map(({ key, label }) => (
                  <label key={key} className="flex items-center gap-3 text-sm text-muted-foreground">
                    <Checkbox checked disabled aria-label={`${label} available to all staff`} />
                    <span>{label} <span className="text-xs">(all staff)</span></span>
                  </label>
                ))}
                {STAFF_PERMISSION_KEYS.map((permission) => (
                  <label key={permission} className="flex cursor-pointer items-center gap-3 text-sm">
                    <Checkbox checked={createPermissions.includes(permission)} onCheckedChange={(checked) => toggleCreatePermission(permission, checked === true)} />
                    <span>{permissionLabels[permission]}</span>
                  </label>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={creating} onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="button" disabled={creating} onClick={() => void createAccount()}>
              {creating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create account
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open && !saving) setSelected(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Account role and permissions</DialogTitle>
          </DialogHeader>
          {selected && (
            <div className="space-y-5">
              <p className="text-sm text-muted-foreground">{selected.name || "—"} · {selected.email || selected.phone || "No contact"}</p>
              <label className="block space-y-2 text-sm font-medium">
                <span>Role</span>
                <select className="w-full rounded-md border bg-background p-2" value={role} onChange={(event) => setRole(event.target.value)}>
                  <option value="customer">Customer</option>
                  <option value="wholesaler">Wholesaler</option>
                  <option value="staff">Staff</option>
                  <option value="admin">Admin</option>
                </select>
              </label>

              {role === "staff" && (
                <div className="space-y-3 rounded-xl border p-4">
                  <div>
                    <p className="font-semibold">Staff permissions</p>
                    <p className="text-xs text-muted-foreground">Entering sales and stock counts are available to all staff.</p>
                  </div>
                  {universalPermissions.map(({ key, label }) => (
                    <label key={key} className="flex items-center gap-3 text-sm text-muted-foreground">
                      <Checkbox checked disabled aria-label={`${label} available to all staff`} />
                      <span>{label} <span className="text-xs">(all staff)</span></span>
                    </label>
                  ))}
                  {STAFF_PERMISSION_KEYS.map((permission) => (
                    <label key={permission} className="flex cursor-pointer items-center gap-3 text-sm">
                      <Checkbox checked={permissions.includes(permission)} onCheckedChange={(checked) => togglePermission(permission, checked === true)} />
                      <span>{permissionLabels[permission]}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setSelected(null)}>Cancel</Button>
            <Button disabled={saving} onClick={() => void saveChanges()}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  )
}
