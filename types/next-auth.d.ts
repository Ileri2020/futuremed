import NextAuth, { DefaultSession } from "next-auth"

declare module "next-auth" {
  /**
   * Returned by `useSession`, `getSession` and received as a prop on the `SessionProvider` React Context
   */
  interface Session {
    user: {
      id?: string
      role?: string
      phone?: string
      avatarUrl?: string
      professionalType?: string
      verificationStatus?: string
      addresses?: any[]
      acceptedTerms?: boolean
      acceptedPrivacy?: boolean
      acceptedReturns?: boolean
      isAffiliate?: boolean
      affiliate?: {
        id: string
        affiliateId: string
        name: string
        earnings?: number
      } | null
    } & DefaultSession["user"]
  }

  interface User {
    id?: string
    role?: string
    phone?: string
    avatarUrl?: string
    professionalType?: string
    verificationStatus?: string
    addresses?: any[]
    acceptedTerms?: boolean
    acceptedPrivacy?: boolean
    acceptedReturns?: boolean
    isAffiliate?: boolean
    affiliate?: {
      id: string
      affiliateId: string
      name: string
      earnings?: number
    } | null
  }
}

declare module "next-auth/jwt" {
  /** Returned by the `jwt` callback and `getToken`, when using JWT sessions */
  interface JWT {
    /** OpenID ID Token */
    id?: string
    role?: string
    phone?: string
    avatarUrl?: string
    professionalType?: string
    verificationStatus?: string
    addresses?: any[]
    acceptedTerms?: boolean
    acceptedPrivacy?: boolean
    acceptedReturns?: boolean
    isAffiliate?: boolean
    affiliate?: {
      id: string
      affiliateId: string
      name: string
      earnings?: number
    } | null
  }
}
