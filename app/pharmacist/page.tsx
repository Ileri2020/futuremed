"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { ArrowRight, Loader2, MessageCircle } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { name, pharmacyWhatsappNumber } from "@/data/env";
import { Button } from "@/components/ui/button";
import Login from "@/components/myComponents/subs/login";
import { ChatInterface } from "@/components/myComponents/subs/ChatInterface";
import { useAppContext } from "@/hooks/useAppContext";

function PharmacistWhatsAppButton() {
  return (
    <a
      href={`https://wa.me/${pharmacyWhatsappNumber}?text=${encodeURIComponent(
        `Hello ${name}, I would like to speak with a pharmacist.`
      )}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${name} on WhatsApp`}
      className="fixed bottom-20 right-4 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-primary-foreground/20 bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:bottom-6 sm:right-6 sm:w-auto sm:px-4"
    >
      <FaWhatsapp className="h-5 w-5 shrink-0" />
      <span className="hidden text-xs font-semibold sm:inline">WhatsApp</span>
    </a>
  );
}

export default function PharmacistPage() {
  const { data: session, status } = useSession();
  const { user, setUser } = useAppContext();
  const [loginOpen, setLoginOpen] = useState(false);

  const isLoggedIn = status === "authenticated" && Boolean(session?.user?.id);

  useEffect(() => {
    if (status === "unauthenticated") {
      setLoginOpen(true);
    } else if (status === "authenticated") {
      setLoginOpen(false);
    }
  }, [status]);

  useEffect(() => {
    if (isLoggedIn && session?.user && user?.id === "nil") {
      setUser({
        ...session.user,
        avatarUrl: session.user.avatarUrl || session.user.image,
      });
    }
  }, [isLoggedIn, session, setUser, user?.id]);

  if (status === "loading" || (isLoggedIn && user?.id === "nil")) {
    return (
      <main className="relative isolate min-h-[65vh] overflow-hidden bg-gradient-to-br from-background via-accent/5 to-accent-secondary/10 px-4 py-10 md:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 to-accent/30 blur-3xl"
        />
        <div className="relative z-10 container mx-auto max-w-7xl">
          <div className="relative flex min-h-48 items-center justify-center overflow-hidden rounded-2xl border border-accent/20 bg-gradient-to-br from-background/70 via-accent/10 to-accent-secondary/20 shadow-md shadow-accent/35">
            <Loader2 className="h-7 w-7 animate-spin text-accent-green" aria-label="Loading pharmacist chat" />
          </div>
        </div>
        <PharmacistWhatsAppButton />
      </main>
    );
  }

  if (!isLoggedIn) {
    return (
      <main className="relative isolate min-h-[65vh] overflow-hidden bg-gradient-to-br from-background via-accent/5 to-accent-secondary/10 px-4 py-10 md:py-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-gradient-to-br from-transparent via-accent/20 to-accent-secondary/30 blur-3xl"
        />
        <div className="relative z-10 container mx-auto max-w-7xl">
          <section className="relative mx-auto flex max-w-2xl flex-col items-center overflow-hidden rounded-3xl border border-accent/20 bg-gradient-to-br from-background/75 via-accent/10 to-accent-secondary/20 px-6 py-10 text-center shadow-lg shadow-accent/30">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -right-10 h-40 w-40 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/35 to-accent/40 blur-3xl"
            />
            <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-accent/15 bg-background/50 text-accent-green shadow-sm shadow-accent/20">
              <MessageCircle className="h-7 w-7" />
            </div>
            <h2 className="relative z-10 mt-4 text-xl font-bold text-foreground">Sign in to start chatting</h2>
            <p className="relative z-10 mt-2 max-w-md text-sm text-muted-foreground">
              Please log in to send messages to our pharmacist. Your conversation will be available here after you sign in.
            </p>
            <Button
              className="relative z-10 mt-5 gap-2 rounded-xl bg-accent text-accent-foreground shadow-md shadow-accent/35 hover:bg-accent/90"
              onClick={() => setLoginOpen(true)}
            >
              Open login
              <ArrowRight className="h-4 w-4" />
            </Button>
          </section>
          <Login open={loginOpen} onOpenChange={setLoginOpen} hideTrigger />
        </div>
        <PharmacistWhatsAppButton />
      </main>
    );
  }

  return (
    <main className="relative isolate min-h-[80vh] w-full overflow-hidden bg-gradient-to-br from-background via-accent/5 to-accent-secondary/10 md:px-4 md:py-8">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-20 h-80 w-80 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/30 to-accent/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-gradient-to-br from-accent/5 via-accent/20 to-accent-secondary/25 blur-3xl"
      />
      <div className="relative z-10 w-full md:mx-auto md:max-w-7xl">
        <section className="relative w-full overflow-hidden border-y border-accent/20 bg-gradient-to-br from-background/70 via-accent/10 to-accent-secondary/15 p-0 shadow-md shadow-accent/20 md:rounded-3xl md:border md:p-4 md:shadow-accent/35">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/35 to-accent/35 blur-3xl"
          />
          <div className="relative z-10">
            <ChatInterface />
          </div>
        </section>
      </div>
      <PharmacistWhatsAppButton />
    </main>
  );
}
