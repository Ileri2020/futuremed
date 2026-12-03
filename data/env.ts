// export const serveraddr ="http://localhost:8000"   
export const serveraddr ="https://servesucco.onrender.com"

// App Name & Branding
export const name = "HealthClique"
export const companyName = `${name} Limited`
export const appNameUpper = name.toUpperCase()
export const appNameLower = name.toLowerCase()
export const appSlug = appNameLower.replace(/[^a-z0-9]+/g, "")
export const appKebab = name
  .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-|-$/g, "")

// App Domains & URLs
export const appDomain = "healthcliquecare.com"
export const appOrigin = `https://${appDomain}`
export const appUrl = `${appOrigin}/`
export const appDisplayDomain = `www.${appDomain}`
export const localUrl = "http://localhost:3000"
export const localHttpsUrl = "https://localhost:3000"
export const localHostnames = ["localhost", "127.0.0.1", "::1", "[::1]"]

// Contact & Social
export const supportEmail = "healthcliquespecialties@gmail.com"
export const instagramUrl = "https://www.instagram.com/healthclique_specialties?utm_source=qr"

// Storage & Event Prefixes
export const localDataChangedEvent = `${appSlug}:local-data-changed`
export const localSalesChangedEvent = `${appSlug}:local-sales-changed`
export const localModeChangedEvent = `${appSlug}:local-operation-mode-changed`
