"use client"
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import Link from "next/link"
import { CiMenuFries } from "react-icons/ci"
import Links from "../../data/links";
import { ModeToggle } from '@/components/ui/mode-toggle'
import { usePathname } from 'next/navigation';
import { useEffect, useState } from "react"
import axios from "axios"
import { Activity, Archive, ChevronRight, ClipboardCheck, ClipboardList, DollarSign, HeartPulse, LayoutGrid, Package, Stethoscope, ShoppingCart, MessageSquare, Camera, LogOut, UserPlus } from "lucide-react"
import { Cart } from "../myComponents/subs/cart"
import { Button } from "../ui/button";
import { SnapPrescription } from "../myComponents/subs/SnapPrescription";
import { useAppContext } from "@/hooks/useAppContext";
import { signOut, useSession } from "next-auth/react";
import { Login, Signup } from "../myComponents/subs";
import { appLogoUrl, name } from "@/data/env";

const inventoryLinks = [
    { path: "/stock", name: "Stock", title: "Stock", icon: Package },
    { path: "/sales", name: "Sales", title: "Sales", icon: ShoppingCart },
    { path: "/count", name: "Stock count", title: "Stock count", icon: ClipboardCheck },
    { path: "/stock/products", name: "Products", title: "Products", icon: LayoutGrid },
    { path: "/expenses", name: "Expenses", title: "Expenses", icon: DollarSign },
    { path: "/vitals", name: "Vitals", title: "Blood pressure tracker", icon: HeartPulse },
    { path: "/staff/orders", name: "Orders", title: "Active orders", icon: ShoppingCart },
    { path: "/staff/performance", name: "Staff performance", title: "Staff sales and activity", icon: Activity },
    { path: "/staff", name: "Staff signup", title: "Register a customer", icon: UserPlus },
    { path: "/sales/all", name: "All sales", title: "All sales", icon: ClipboardList },
    { path: "/inventory/analytics", name: "Analytics", title: "Analytics", icon: LayoutGrid },
    { path: "/stock/all", name: "All stock", title: "All stock", icon: Archive },
];
const staffWorkspaceLinks = [
    { path: "/staff/orders", name: "Orders", title: "Active orders", icon: ShoppingCart },
    { path: "/staff/performance", name: "Staff performance", title: "Staff sales and activity", icon: Activity },
];

const adminDashboardLink = { path: "/admin/analytics", name: "Analytics dashboard", title: "Analytics dashboard", icon: LayoutGrid };
const adminDatabaseMigrationLink = { path: "/admin/database-migration", name: "Database migration", title: "Database migration", icon: LayoutGrid };
const adminPageLink = { path: "/admin", name: "Admin", title: "Admin dashboard", icon: LayoutGrid };
const adminAnalyticsLinks = [
    { path: "/inventory/analytics", name: "Inventory analytics", title: "Inventory analytics", icon: LayoutGrid },
    adminDashboardLink,
    adminDatabaseMigrationLink,
];

const Sidenav = () => {
    const { user, setUser } = useAppContext();
    const { data: session } = useSession();
    const pathname = usePathname();
    const inventoryMode = pathname.startsWith("/inventory/") || pathname.startsWith("/stock/") || pathname.startsWith("/sales/") || pathname.startsWith("/multisales") || pathname.startsWith("/count") || pathname.startsWith("/expenses") || pathname === "/stock" || pathname === "/sales" || pathname.startsWith("/vitals") || pathname.startsWith("/staff");
    const isAdmin = session?.user?.role === "admin";
    const canAccessInventory = session?.user?.role === "admin" || session?.user?.role === "staff";
    const canManageUsers = session?.user?.role === "admin" || session?.user?.role === "staff";
    const navigationLinks = inventoryMode
        ? [...inventoryLinks.filter((link) => (!link.path.startsWith("/staff") || canManageUsers) && (link.path !== "/inventory/analytics" || canAccessInventory)), ...(isAdmin ? [adminDashboardLink, adminDatabaseMigrationLink, adminPageLink] : [])]
        : [...Links.Links, ...(canManageUsers ? staffWorkspaceLinks : []), ...(isAdmin ? [...adminAnalyticsLinks, adminPageLink] : [])];
    const [concerns, setConcerns] = useState<string[]>([]);
    const [open, setOpen] = useState(false);
    const [showAllConcerns, setShowAllConcerns] = useState(false);

    useEffect(() => {
        if (inventoryMode) return;
        const fetchData = async () => {
            try {
                const concernRes = await axios.get("/api/dbhandler?model=healthConcern");
                setConcerns(concernRes.data.map((c: any) => c.name));
            } catch (error) {
                console.error("Error fetching sidebar data:", error);
            }
        };
        fetchData();
    }, [inventoryMode]);

    const closeSheet = () => setOpen(false);

    const displayedConcerns = showAllConcerns ? concerns : concerns.slice(0, 10);

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="flex justify-center items-center text-[32px] text-accent p-2 hover:bg-accent/10 rounded-xl transition-all">
                <CiMenuFries />
            </SheetTrigger>
            <SheetContent side="left" className="flex min-h-0 flex-col w-[300px] sm:w-[400px] p-0 gap-0 border-r-0 bg-background shadow-2xl shadow-accent/30">
                <SheetHeader className="relative shrink-0 overflow-hidden p-3 border-b border-border/60 bg-gradient-to-r from-background/5 via-accent/10 to-accent/20">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                    />
                    <SheetTitle className="relative z-10 flex items-center gap-2.5 text-left text-2xl font-black text-primary tracking-tighter italic">
                        <img
                            src={appLogoUrl}
                            alt={name}
                            width={32}
                            height={32}
                            className="h-8 w-8 shrink-0 object-contain"
                        />
                        <span>{name}</span>
                    </SheetTitle>
                </SheetHeader>
                
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 md:px-4 py-3 space-y-3 scrollbar-hide">
                    {/* Cart & Talk Action */}
                    <div className="relative flex gap-2 overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-2 shadow-md shadow-accent/35">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -bottom-8 -right-8 z-0 h-28 w-28 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                        />
                        <Cart className="relative z-10 flex-1" />
                        <Link 
                            href="/contact" 
                            onClick={closeSheet}
                            className="relative z-10 flex-1 flex items-center justify-center gap-2 p-2 bg-accent text-accent-foreground rounded-xl text-sm font-bold hover:bg-accent/90 transition-all shadow-md shadow-accent/30"
                        >
                            <MessageSquare className="w-4 h-4" />
                            Chat
                        </Link>
                    </div>

                    {/* Navigation Links */}
                    <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-2 shadow-md shadow-accent/35">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -bottom-10 -right-10 z-0 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                        />
                        <h3 className="relative z-10 mb-2 px-2 text-xs font-black uppercase tracking-widest text-muted-foreground/70">Main Menu</h3>
                        <nav className="relative z-10 flex flex-col gap-1">
                            {navigationLinks.map((link, index) => (
                                (() => {
                                    const isActive = pathname === link.path || (link.path === "/stock" && pathname.startsWith("/stock/")) || (link.path === "/sales" && (pathname.startsWith("/sales/") || pathname.startsWith("/multisales"))) || (link.path === "/count" && pathname.startsWith("/count/")) || (link.path === "/expenses" && pathname.startsWith("/expenses")) || (link.path === "/vitals" && pathname.startsWith("/vitals")) || (link.path === "/staff" && pathname.startsWith("/staff"));
                                    return (
                                <Link 
                                    href={link.path} 
                                    key={index} 
                                    onClick={closeSheet}
                                    className={`${isActive ? "bg-primary text-primary-foreground shadow-lg shadow-primary/25" : "border border-transparent text-foreground hover:border-border/60 hover:bg-gradient-to-r hover:from-background/5 hover:via-accent/10 hover:to-accent/25"} flex items-center justify-between p-3.5 rounded-2xl transition-all group`}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={`p-2 rounded-xl border ${isActive ? "bg-white/20 border-white/30" : "bg-muted/70 border-border/60 group-hover:bg-primary/10"} transition-all`}>
                                            {"icon" in link && link.icon ? <link.icon className="h-5 w-5 shrink-0" aria-hidden="true" /> : link.name}
                                        </div>
                                        <span className="font-bold tracking-tight">{link.title}</span>
                                    </div>
                                    <ChevronRight className={`w-5 h-5 transition-all ${isActive ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0"}`} />
                                </Link>
                                    );
                                })()
                            ))}
                        </nav>
                    </div>

                    {/* Health Concerns Section */}
                    {!inventoryMode && concerns.length > 0 && (
                        <div className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-background/5 via-accent/15 to-accent/30 p-3 shadow-md shadow-accent/35">
                            <div
                                aria-hidden="true"
                                className="pointer-events-none absolute -bottom-10 -right-10 z-0 h-32 w-32 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                            />
                            <h3 className="relative z-10 mb-3 text-xs font-black uppercase tracking-widest text-muted-foreground/70 flex items-center gap-2 px-1">
                                <Stethoscope className="w-4 h-4" />
                                Health Concern
                            </h3>
                            <div className="relative z-10 flex flex-wrap gap-2 px-1 pb-1">
                                {displayedConcerns.map((concern) => (
                                    <Link 
                                        key={concern}
                                        href={`/store?concern=${concern}`}
                                        onClick={closeSheet}
                                        className="text-xs px-3 py-2 bg-background/50 hover:bg-primary hover:text-primary-foreground rounded-full border border-border/60 shadow-sm shadow-accent/10 transition-all font-bold"
                                    >
                                        {concern}
                                    </Link>
                                ))}
                            </div>
                            {concerns.length > 10 && (
                                <Button 
                                    variant="ghost" 
                                    size="sm" 
                                    onClick={() => setShowAllConcerns(!showAllConcerns)}
                                    className="w-full text-xs font-bold text-primary hover:bg-primary/5"
                                >
                                    {showAllConcerns ? "Show Less" : `Show More (${concerns.length - 10} more)`}
                                </Button>
                            )}
                        </div>
                    )}
                </div>

                <footer className="shrink-0 bg-background shadow-[0_-8px_20px_rgba(0,0,0,0.08)]">
                    <div className="relative overflow-hidden border-t border-border/60 bg-gradient-to-r from-background/5 via-accent/10 to-accent/20 p-2 shadow-sm shadow-accent/20">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-gradient-to-br from-transparent via-accent-secondary/25 dark:via-accent-secondary/75 to-accent-secondary/70 dark:to-accent-secondary blur-2xl"
                        />
                        <SnapPrescription>
                            <Button className="relative z-10 w-full flex items-center gap-3 h-12 rounded-2xl bg-accent hover:bg-accent/90 shadow-md shadow-accent/35 font-bold">
                                <Camera className="w-5 h-5" />
                                Snap or List Prescription
                            </Button>
                        </SnapPrescription>
                    </div>

                    <div className="relative overflow-hidden border-t border-border/60 bg-gradient-to-r from-background/5 via-accent/10 to-accent/20 p-2">
                        <div className="flex items-center justify-between gap-2">
                            {user.id !== "nil" ? (
                                <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-background p-2 shadow-sm shadow-accent/20 flex-1">
                                    <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-primary/20 bg-muted shrink-0">
                                        <img
                                            src={user.avatarUrl || user.image || "https://res.cloudinary.com/dc5khnuiu/image/upload/v1752627019/uxokaq0djttd7gsslwj9.png"}
                                            alt={user.name}
                                            className="w-full h-full object-cover"
                                        />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="truncate text-xs font-black text-foreground">{user.name}</p>
                                        <button
                                            onClick={() => {
                                                signOut({ callbackUrl: "/" });
                                                setUser({
                                                    name: "visitor",
                                                    id: "nil",
                                                    email: "nil",
                                                    avatarUrl: "https://res.cloudinary.com/dc5khnuiu/image/upload/v1752627019/uxokaq0djttd7gsslwj9.png",
                                                    role: "user",
                                                    contact: "xxxx",
                                                    walletBalance: 0,
                                                    walletCurrency: "₦"
                                                });
                                            }}
                                            className="flex items-center gap-1 text-[10px] font-black uppercase text-red-600 transition-colors hover:text-red-700"
                                        >
                                            <LogOut className="w-3 h-3" />
                                            Sign Out
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex items-center gap-2 flex-1">
                                    <Login />
                                    <Signup />
                                </div>
                            )}
                            <ModeToggle />
                        </div>
                    </div>
                </footer>
            </SheetContent>
        </Sheet>
    )
}

export default Sidenav
