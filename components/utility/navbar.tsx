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
import { NotificationBell } from "../myComponents/subs/NotificationUI";
import { useSession } from "next-auth/react";
import { useAppContext } from "@/hooks/useAppContext";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { initializeAffiliateTracking } from "@/lib/affiliate-tracking";
import { name } from "@/data/env";

const Navbar = (): JSX.Element => {
  const { setUser, user } = useAppContext();
  const { data: session, status, update } = useSession();
  const pathname = usePathname();
  const inventoryMode = pathname.startsWith("/stock") || pathname.startsWith("/sales") || pathname.startsWith("/count") || pathname.startsWith("/expenses");
  const brandWord = name.split(" ")[0] || name;
  const hasMedSuffix = brandWord.toLowerCase().endsWith("med") && brandWord.length > 3;
  const brandLead = hasMedSuffix ? brandWord.slice(0, -3) : brandWord;
  const brandTail = hasMedSuffix ? brandWord.slice(-3) : "";

  useEffect(() => {
    if (status === "authenticated" && session?.user && user.email === "nil") {
      setUser({
        ...session.user,
        avatarUrl: session.user.image,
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

          {!inventoryMode && <div className="flex items-center gap-2 lg:hidden">
            <Dialog>
              <DialogTrigger asChild>
                <Button
                  variant={"outline"}
                  className="relative flex justify-center items-center rounded-full w-[35px] h-[35px] overflow-clip text-accent text-xl"
                >
                  <AiOutlineSearch />
                </Button>
              </DialogTrigger>
              <DialogContent className="p-0 border-none bg-transparent shadow-none w-11/12 overflow-visible translate-y-[-30vh]">
                <DialogTitle className="sr-only">Search</DialogTitle>
                <GlobalSearch placeholder="Search medications..." className="w-full" />
              </DialogContent>
            </Dialog>
            <Cart />
            <NotificationBell />
          </div>}

          {!inventoryMode && <div className="hidden lg:block flex-1 max-w-md mx-4">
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
            <Cart />
            <NotificationBell />
            <ModeToggle />
          </div>
        </div>

      </header>
    </div>
  );
};

export default Navbar;
