// export const serveraddr ="http://localhost:8000"   
export const serveraddr ="https://servesucco.onrender.com"

// App Name & Branding
export const name = "Futuremed Pharmacy"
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
export const pharmacyWhatsappNumber = "2348169684400"
export const instagramUrl = "https://www.instagram.com/healthclique_specialties?utm_source=qr"
export const socials = [
  { icon: "linkedin", path: "https://www.linkedin.com/in/ololade-adepoju-0501b9284" },
  { icon: "facebook", path: "https://www.facebook.com/profile.php?id=100075397718948" },
  { icon: "whatsapp", path: "https://wa.link/24rg59" },
  { icon: "instagram", path: "https://www.instagram.com/adepoju1481?igsh=cTI4dGFzODgyd3Jy" },
  { icon: "email", path: `mailto:${supportEmail}` },
] as const;

export const SEO_CONFIG = {
  description: "Your one stop shop for health needs",
  fullName: name,
  name,
  slogan: "your health on click always",
}

export const SYSTEM_CONFIG = {
  redirectAfterSignIn: "/dashboard/uploads",
  redirectAfterSignUp: "/dashboard/uploads",
}
