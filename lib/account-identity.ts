const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeAccountEmail(value: string): string | null {
  const email = value.trim().toLowerCase()
  return email.length <= 254 && EMAIL_PATTERN.test(email) ? email : null
}

export function normalizeAccountPhone(value: string): string | null {
  const trimmed = value.trim()
  const digits = trimmed.replace(/\D/g, "")
  if (!/^\d{7,15}$/.test(digits)) return null

  if (digits.length === 14 && digits.startsWith("2340")) return `+234${digits.slice(4)}`
  if (trimmed.startsWith("+")) return `+${digits}`
  if (digits.length === 11 && digits.startsWith("0")) return `+234${digits.slice(1)}`
  if (digits.length === 13 && digits.startsWith("234")) return `+${digits}`
  if (digits.length === 10) return `+234${digits}`
  return `+${digits}`
}

export function normalizeAccountIdentifier(value: string): { email?: string; phone?: string } | null {
  const trimmed = value.trim()
  if (!trimmed) return null

  if (trimmed.includes("@")) {
    const email = normalizeAccountEmail(trimmed)
    return email ? { email } : null
  }

  const phone = normalizeAccountPhone(trimmed)
  return phone ? { phone } : null
}
