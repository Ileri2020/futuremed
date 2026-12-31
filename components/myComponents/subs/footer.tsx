"use client";
import React from "react";
import { Facebook, Instagram, Linkedin, Twitter, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button";
import { AffiliateDialog } from "./AffiliateDialog";
import { appNameLower, instagramUrl, SEO_CONFIG, supportEmail } from "@/data/env";
import { isSupermarketCategory } from "@/lib/supermarket";
import Image from "next/image";

export function Footer({ className }: { className?: string }) {
  const [categories, setCategories] = React.useState<{ id: string, name: string }[]>([]);

  React.useEffect(() => {
    const fetchCategories = async () => {
      try {
        const res = await fetch("/api/dbhandler?model=category");
        const data = await res.json();
        const availableCategories = Array.isArray(data)
          ? data.filter((category: { name?: unknown }) => !isSupermarketCategory(category.name))
          : [];
        setCategories(availableCategories.slice(0, 5));
      } catch (err) {
        console.error("Footer: Failed to fetch categories", err);
      }
    };
    fetchCategories();
  }, []);

  const socialMediaLinks = [
    { href: "#", icon: <Facebook className="h-4 w-4" />, label: "Facebook" },
    { href: "#", icon: <Twitter className="h-4 w-4" />, label: "Twitter" },
    { href: "#", icon: <Instagram className="h-4 w-4" />, label: "Instagram" },
    { href: "#", icon: <Linkedin className="h-4 w-4" />, label: "LinkedIn" },
  ];
  
  const pageLinks = [
    { href: "/about", label: "About Us" },
    { href: "/store", label: "Store" },
    { href: "/account", label: "User Account" },
  ];
  
  const categoryLinks = categories.length > 0 
    ? categories.map(c => ({ href: `/store?category=${encodeURIComponent(c.name)}`, label: c.name }))
    : [
        { href: "/store", label: "All Categories" },
      ];
  
  const supportLinks = [
    { href: "/help", label: "Help Center" },
    { href: "/contact", label: "Contact Us" },
    { href: "/privacy", label: "Privacy Policy" },  
    { href: "/terms", label: "Terms of Service" },
  ];

  const advertLinks = [
    { href: "/contact", label: "Advertise with Us" },
    { href: "/contact", label: "Health Consult" },
    { href: "/contact", label: "Corporate Partnership" },
  ];
  
  const footerLinks = [
    { href: "/privacy", label: "Privacy" },
    { href: "/terms", label: "Terms" },
    { href: "/cookies", label: "Cookies" },
  ];

  const columns = [
    {
      label : 'Pages',
      links : pageLinks,
    },
    {
      label : 'Categories',
      links : categoryLinks,
    },
    {
      label : 'Support',
      links : supportLinks,
    },
    {
      label : 'Advert',
      links : advertLinks,
    },
  ];
  
  
  return (
    <footer className={cn("border-t bg-background text-foreground font-sans", className)}>
      <div
        className={`container mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 `}
      >
        <div className="space-y-4 mb-10">
          <Link className="flex items-center gap-0" href="/">
            <span
              className={`
                text-left text-2xl font-black text-primary tracking-tighter
              `}
            >
              {appNameLower}
            </span>
          </Link>
          <p className="text-sm text-muted-foreground max-w-sm font-medium">
            Professional pharmaceuticals and healthcare specialties delivered with excellence.
          </p>

          <div className="flex space-x-4">
             <Button
                className="h-9 w-9 rounded-xl bg-secondary hover:bg-secondary/80 text-secondary-foreground"
                size="icon"
                variant="ghost"
                asChild
              >
                <Link href={instagramUrl} target="_blank" aria-label="Instagram">
                  <Image src="/contact-icons/instagram.webp" alt="" width={20} height={20} className="h-5 w-5 rounded-full object-contain" />
                </Link>
              </Button>
              <Button
                className="h-9 max-w-full justify-start gap-2 rounded-xl bg-secondary px-3 text-secondary-foreground hover:bg-secondary/80"
                variant="ghost"
                asChild
              >
                <Link href={`mailto:${supportEmail}`} aria-label={`Email ${supportEmail}`} className="min-w-0">
                  <Image src="/contact-icons/gmail.png" alt="" width={20} height={20} className="h-5 w-5 object-contain" />
                  <span className="truncate text-xs">{supportEmail}</span>
                </Link>
              </Button>
          </div>

          <div className="pt-4">
            <AffiliateDialog
              trigger={
                <Button variant="outline" size="sm" className="gap-2 bg-primary/10 hover:bg-primary/20 border-primary/20">
                  <Users className="h-4 w-4" />
                  Become an Affiliate
                </Button>
              }
            />
          </div>
        </div>

        <div className={`grid grid-cols-2 gap-8 md:grid-cols-4`}>
          {columns.map((column, index) => (
            <div key={index}>
              <h3 className="mb-4 text-sm font-semibold">{column.label}</h3>
              <ul className="space-y-2 text-sm">
                {column.links.map((link, index) => (
                  <li key={index}>
                    <Link
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      href={link.href}
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-12 border-t pt-8">
          <div
            className={`
              flex flex-col items-center justify-between gap-4
              md:flex-row
            `}
          >
            <p className="text-sm text-muted-foreground">
              &copy; {new Date().getFullYear()} {SEO_CONFIG.name}. All rights
              reserved.
            </p>
            <div
              className={
                "flex items-center gap-4 text-sm text-muted-foreground"
              }
            >
              {
                footerLinks.map((link, index)=>(
                  <Link key={index} className="hover:text-foreground" href={link.href}>
                    {link.label}
                  </Link>
                ))
              }
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
