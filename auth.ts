
import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt, { compare } from "bcryptjs";
import { PrismaClient } from '@prisma/client';
import { normalizeAccountIdentifier } from "@/lib/account-identity";

const prisma = new PrismaClient();

export const { handlers, signIn, signOut, auth } = NextAuth({
  trustHost: true,
  providers: [
    Google({
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET,
    }),

    Credentials({
      name: "Credentials",
      credentials: {
        identifier: { label: "Email or phone", type: "text" },
        password: { label: "Password", type: "password" },
      },

      authorize: async (credentials) => {
        const identifier = typeof credentials.identifier === "string" ? credentials.identifier : "";
        const password = credentials.password as string;
        const identity = normalizeAccountIdentifier(identifier);

        if (!identity || !password) {
          throw new CredentialsSignin("Please provide a valid email or phone number and password");
        }

        const user = await prisma.user.findFirst({
          where: identity.email ? { email: identity.email } : { phone: identity.phone },
          include: { addresses: true },
        });

        if (!user) {
          throw new Error("Invalid email or phone number or password");
        }

        if (!user.password) {
          throw new Error("This account was created with Google. Please sign in with Google.");
        }

        const isMatched = await compare(password, user.password);

        if (!isMatched) {
          throw new Error("Password did not match");
        }

        const userData = {
          id: user.id,
          name: user.name,
          email: user.email ?? "",
          phone: user.phone,
          contact: user.contact,
          role: user.role,
          avatarUrl: user.avatarUrl || undefined,
          professionalType: user.professionalType ?? undefined,
          verificationStatus: user.verificationStatus,
          addresses: user.addresses,
          acceptedTerms: user.acceptedTerms,
          acceptedPrivacy: user.acceptedPrivacy,
          acceptedReturns: user.acceptedReturns,
        };

        return userData;
      },
    }),
  ],

  callbacks: {
    async session({ session, token }) {
      if (token?.id) {
        session.user.id = token.id as string;
      }
      if (token?.role) {
        session.user.role = token.role as string;
      }
      if (token?.phone) {
        session.user.phone = token.phone as string;
      }
      if (token?.avatarUrl) {
        session.user.avatarUrl = token.avatarUrl as string;
      }
      if (token?.professionalType) {
        session.user.professionalType = token.professionalType as string;
      }
      if (token?.verificationStatus) {
        session.user.verificationStatus = token.verificationStatus as string;
      }
      if (Array.isArray(token?.addresses)) {
        session.user.addresses = token.addresses;
      }
      if (typeof token?.acceptedTerms === "boolean") {
        session.user.acceptedTerms = token.acceptedTerms;
      }
      if (typeof token?.acceptedPrivacy === "boolean") {
        session.user.acceptedPrivacy = token.acceptedPrivacy;
      }
      if (typeof token?.acceptedReturns === "boolean") {
        session.user.acceptedReturns = token.acceptedReturns;
      }
      if (token?.isAffiliate !== undefined) {
        session.user.isAffiliate = token.isAffiliate as boolean;
      }
      if (token?.affiliate) {
        session.user.affiliate = token.affiliate as any;
      }
      return session;
    },

    async jwt({ token, user, account }) {
      // When signing in for the first time
      if (account?.provider === "google") {
        if (user?.email) {
          const dbUser = await prisma.user.findUnique({
            where: { email: user.email },
          });

          if (dbUser) {
            token.id = dbUser.id;
            token.role = dbUser.role ?? "customer";
            token.phone = dbUser.phone ?? undefined;
            token.avatarUrl = dbUser.avatarUrl;
            token.professionalType = dbUser.professionalType ?? undefined;
            token.verificationStatus = dbUser.verificationStatus;
            token.addresses = await prisma.shippingAddress.findMany({ where: { userId: dbUser.id } });
            token.acceptedTerms = dbUser.acceptedTerms;
            token.acceptedPrivacy = dbUser.acceptedPrivacy;
            token.acceptedReturns = dbUser.acceptedReturns;
            
            // Add affiliate status
            const affiliate = await prisma.affiliate.findUnique({
              where: { userId: dbUser.id },
              select: { id: true, affiliateId: true, name: true, earnings: true }
            });
            token.isAffiliate = !!affiliate;
            token.affiliate = affiliate;
          }
        }
      }

      // When signing in with credentials
      if (account?.provider === "credentials" && user) {
        const u = user as any;
        token.id = u.id;
        token.role = u.role;
        token.phone = u.phone;
        token.avatarUrl = u.avatarUrl;
        token.professionalType = u.professionalType;
        token.verificationStatus = u.verificationStatus;
        token.addresses = u.addresses;
        token.acceptedTerms = u.acceptedTerms;
        token.acceptedPrivacy = u.acceptedPrivacy;
        token.acceptedReturns = u.acceptedReturns;
        
        // Add affiliate status
        const affiliate = await prisma.affiliate.findUnique({
          where: { userId: u.id },
          select: { id: true, affiliateId: true, name: true, earnings: true }
        });
        token.isAffiliate = !!affiliate;
        token.affiliate = affiliate;
      }

      return token;
    },

    signIn: async ({ user, account }) => {
      if (account?.provider === "google") {
        try {
          const { email, name, image, id } = user;

          if (!email || !id) {
            throw new Error("Email and ID are required for Google sign in");
          }

          // Create high-quality Google avatar URL
          const googleAvatar =
            image?.replace(/=s\d+(-c)?$/, "=s500-c") ?? image;

          const defaultAvatar =
            "https://res.cloudinary.com/dc5khnuiu/image/upload/v1752627019/uxokaq0djttd7gsslwj9.png";

          const hashedId = await bcrypt.hash(
            id,
            parseInt(process.env.SALT_ROUNDS || "10")
          );

          const existingUser = await prisma.user.findUnique({
            where: { email },
          });

          // 1️⃣ USER DOES NOT EXIST → CREATE (no password required for OAuth)
          if (!existingUser) {
            await prisma.user.create({
              data: {
                email,
                name,
                avatarUrl: googleAvatar ?? defaultAvatar,
                providerid: hashedId,
                // password is intentionally omitted — it's optional for OAuth users
              },
            });

            return true;
          }

          // 2️⃣ USER EXISTS → UPDATE avatarUrl if needed
          const shouldUpdateAvatar =
            !existingUser.avatarUrl ||
            existingUser.avatarUrl.trim() === "" ||
            existingUser.avatarUrl === defaultAvatar;

          if (shouldUpdateAvatar && googleAvatar) {
            await prisma.user.update({
              where: { email },
              data: { avatarUrl: googleAvatar },
            });
          }

          return true;
        } catch (error) {
          console.error("Google SignIn Error:", error);
          throw new Error("Error while creating/updating user");
        }
      }

      // Credentials provider
      if (account?.provider === "credentials") {
        return true;
      }

      return false;
    },
  },

  session: {
    strategy: "jwt",
    maxAge: 10 * 60 * 60, // 10 hours
  },

  jwt: {
    maxAge: 10 * 60 * 60, // 10 hours
  },

  debug: false,
});