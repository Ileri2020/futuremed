"use client";
import Link from "next/link";
import Nav from "./nav";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogTrigger, DialogTitle } from "@/components/ui/dialog";
import Sidenav from "./sidenav";
import { ModeToggle } from "@/components/ui/mode-toggle";
import { Suspense } from "react";
import {
  AiOutlineSearch,
  AiOutlineHome,
  AiOutlineShop,
  AiOutlineMan,
  AiOutlineContacts,
} from "react-icons/ai";
import { Advert } from "@/components/myComponents/subs";
import Image from "next/image";
import { Cart } from "../myComponents/subs/cart";
import { GlobalSearch } from "../myComponents/subs/GlobalSearch";
import { NotificationBadge, NotificationBell } from "../myComponents/subs/NotificationUI";
import { useSession } from "next-auth/react";
import { useAppContext } from "@/hooks/useAppContext";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { initializeAffiliateTracking } from "@/lib/affiliate-tracking";
import { name } from "@/data/env";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

const Navbar = (): JSX.Element => {
  const { setUser, user } = useAppContext();
  const { data: session, status, update } = useSession();
  const pathname = usePathname();
  const inventoryMode = pathname.startsWith("/stock") || pathname.startsWith("/sales") || pathname.startsWith("/multisales") || pathname.startsWith("/count") || pathname.startsWith("/expenses");
  const showSearch = pathname === "/" || pathname === "/store" || pathname.startsWith("/store/") || pathname === "/supermarket" || pathname.startsWith("/supermarket/");
  const accountImage = session?.user?.avatarUrl || session?.user?.image || user?.avatarUrl || user?.image;
  const showAccountAvatar = status === "authenticated" && user?.id !== "nil" && typeof accountImage === "string" && accountImage.trim().length > 0;
  const brandWord = name.split(" ")[0] || name;
  const hasMedSuffix = brandWord.toLowerCase().endsWith("med") && brandWord.length > 3;
  const brandLead = hasMedSuffix ? brandWord.slice(0, -3) : brandWord;
  const brandTail = hasMedSuffix ? brandWord.slice(-3) : "";

  useEffect(() => {
    if (status === "authenticated" && session?.user && user.email === "nil") {
      setUser({
        ...session.user,
        avatarUrl: session.user.avatarUrl || session.user.image,
      });
    }
    initializeAffiliateTracking();
  }, [status, session, user.email, setUser]);

  return (
    <div className="sticky top-0 z-30 w-[100vw] max-w-full overflow-x-clip flex flex-col m-0 py-2">
      <header className="w-[100%] py-4 bg-background sticky top-0 z-10 shadow-md shadow-accent/60">
        <div className="container mx-auto flex justify-between items-center h-[35px] overflow-visible">
          <div className="lg:hidden">
            <Sidenav />
          </div>
          <Link
            href={"/"}
            className="flex flex-1 md:flex-none max-h-[43px] md:max-h-[50px] overflow-clip justify-center items-center py-2 gap-1.5 sm:gap-2"
          >
            <Image
              src="/futuremed-icon.svg"
              alt={name}
              width={40}
              height={40}
              className="h-9 w-9 shrink-0 object-contain"
            />
            <span className="font-roboto_mono text-lg sm:text-xl md:text-2xl font-black tracking-tighter italic whitespace-nowrap">
              <span className="text-accent-green">{brandLead}</span>
              {brandTail && <span className="text-accent-yellow">{brandTail}</span>}
            </span>
          </Link>

          {(!inventoryMode || showAccountAvatar) && <div className="flex items-center gap-2 lg:hidden">
            {!inventoryMode && showSearch && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button
                    variant={"outline"}
                    className="relative flex h-[35px] w-[35px] items-center justify-center overflow-clip rounded-full text-xl text-accent"
                    aria-label="Open product search"
                  >
                    <AiOutlineSearch />
                  </Button>
                </DialogTrigger>
                <DialogContent className="w-11/12 translate-y-[-30vh] overflow-visible border-none bg-transparent p-0 shadow-none">
                  <DialogTitle className="sr-only">Search</DialogTitle>
                  <GlobalSearch placeholder="Search medications..." className="w-full" />
                </DialogContent>
              </Dialog>
            )}
            {!inventoryMode && <><Cart />{!showAccountAvatar && <NotificationBell />}</>}
            {showAccountAvatar && (
              <Link
                href="/account"
                aria-label="Go to your account"
                className="relative rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Avatar className="h-9 w-9 border border-accent/30">
                  <AvatarImage src={accountImage} alt={session?.user?.name || user?.name || "Your account"} />
                  <AvatarFallback>{(session?.user?.name || user?.name || "U").slice(0, 1)}</AvatarFallback>
                </Avatar>
                {!inventoryMode && <NotificationBadge />}
              </Link>
            )}
          </div>}

          {!inventoryMode && showSearch && <div className="hidden lg:block flex-1 max-w-md mx-4">
            <GlobalSearch
              placeholder="Search medications..."
              className="h-10"
            />
          </div>}

          <div className="hidden lg:flex items-center gap-8">
            <Nav />
            {/*
                <Link to="/contact">
                  <Button className="">Hire me</Button>
                </Link>
              */}
            {!inventoryMode && <><Cart />{!showAccountAvatar && <NotificationBell />}</>}
            <ModeToggle />
            {showAccountAvatar && (
              <Link
                href="/account"
                aria-label="Go to your account"
                className="relative rounded-full ring-offset-2 transition-shadow hover:ring-2 hover:ring-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Avatar className="h-9 w-9 border border-accent/30">
                  <AvatarImage src={accountImage} alt={session?.user?.name || user?.name || "Your account"} />
                  <AvatarFallback>{(session?.user?.name || user?.name || "U").slice(0, 1)}</AvatarFallback>
                </Avatar>
                {!inventoryMode && <NotificationBadge />}
              </Link>
            )}
          </div>
        </div>

      </header>
    </div>
  );
};

export default Navbar;
