import { auth } from "@/auth"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { localHostnames } from "@/data/env"

const isLocalhost = (host: string | null) => {
  if (!host) return false
  try {
    const hostname = new URL(`http://${host}`).hostname.toLowerCase()
    return localHostnames.includes(hostname)
  } catch {
    return false
  }
}

export async function requireInventoryPageAccess(adminOnly = false) {
  if (isLocalhost((await headers()).get("host"))) return

  const session = await auth()
  const role = session?.user?.role?.trim().toLowerCase()
  if (adminOnly ? role !== "admin" : role !== "admin" && role !== "staff") redirect("/home")
}