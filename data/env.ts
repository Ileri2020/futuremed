// export const serveraddr ="http://localhost:8000"   
export const serveraddr ="https://servesucco.onrender.com"

// App Name & Branding
export const name = "FutureMed Pharmacy"
export const companyName = "FutureMed Pharmacy LTD"
export const formerBusinessName = "Feature Stack Pharmacy"
export const preferredSocialHandle = "@futuremedpharmacy"
export const pharmacyTagline = "Your neighbourhood pharmacy"
export const supermarketEnabled = false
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
export const appLogoUrl = "/futuremed-icon.svg"
export const appSymbolLogoUrl = "/futuremed-pharmacy-symbol.svg"
export const localUrl = "http://localhost:3000"
export const localHttpsUrl = "https://localhost:3000"
export const localHostnames = ["localhost", "127.0.0.1", "::1", "[::1]"]

// Contact & Social
export const supportEmail = "futuremedpharmacy@gmail.com"
export const pharmacyAddress = "Shop 4 Nitel estate gate, beside KRD fuel station, along awolowo Rd ikorodu Lagos"
export const pharmacyMapUrl = `https://maps.google.com/?q=${encodeURIComponent(pharmacyAddress)}`
export const pharmacyMapEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(pharmacyAddress)}&output=embed`
export const productPriceMarkup = 1.3
export const deliveryPricePerKm = 70
export const pharmacyWhatsappNumber = "2348054685586"
export const pharmacyPhoneNumbers = [
  { display: "0805 468 5586", tel: "+2348054685586", whatsapp: pharmacyWhatsappNumber },
  { display: "0703 381 8380", tel: "+2347033818380", whatsapp: undefined },
  { display: "0806 834 1592", tel: "+2348068341592", whatsapp: undefined },
] as const satisfies readonly { display: string; tel: string; whatsapp?: string }[]
export const pharmacyOpeningHours = [
  { days: "Monday to Saturday", hours: "8am to 10pm" },
  { days: "Sunday", hours: "2pm to 9pm" },
] as const
export const pharmacyDeliveryCoverage =
  "Doorstep delivery across Lagos State (including Awoyaya, Lekki, Ajah, Victoria Island, Mainland & Island routes) with scheduled dispatch nationwide across Nigeria."
export const instagramUrl = "https://www.instagram.com/healthclique_specialties?utm_source=qr"
export const socials = [
  { icon: "linkedin", path: "https://www.linkedin.com/in/ololade-adepoju-0501b9284" },
  { icon: "facebook", path: "https://www.facebook.com/profile.php?id=100075397718948" },
  { icon: "whatsapp", path: `https://wa.me/${pharmacyWhatsappNumber}` },
  { icon: "instagram", path: "https://www.instagram.com/adepoju1481?igsh=cTI4dGFzODgyd3Jy" },
  { icon: "email", path: `mailto:${supportEmail}` },
] as const;

export const SEO_CONFIG = {
  description: "Professional care, honest advice, and genuine products at fair prices.",
  fullName: name,
  name,
  slogan: pharmacyTagline,
}

export const SYSTEM_CONFIG = {
  redirectAfterSignIn: "/dashboard/uploads",
  redirectAfterSignUp: "/dashboard/uploads",
}
