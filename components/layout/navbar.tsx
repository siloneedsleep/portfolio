"use client";

import NextLink from "next/link";
import { useEffect, useState } from "react";
import { ArrowUpRight, Menu, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { LanguageSwitcher } from "./language-switcher";
import { Button } from "@/components/ui/button";

const SECTION_IDS = ["hero", "work", "skills", "contact"] as const;
type SectionId = (typeof SECTION_IDS)[number];

export function Navbar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const isHome = pathname === "/";
  const isProjectPage = pathname.startsWith("/projects");

  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>(
    isProjectPage ? "work" : "hero",
  );

  useEffect(() => {
    if (!isHome) {
      setActiveSection(isProjectPage ? "work" : "hero");
      return;
    }

    const elements = SECTION_IDS.map((id) => document.getElementById(id)).filter(
      (el): el is HTMLElement => el !== null,
    );
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id as SectionId);
        }
      },
      { rootMargin: "-30% 0px -55% 0px", threshold: [0.1, 0.25, 0.5] },
    );

    for (const element of elements) {
      observer.observe(element);
    }

    return () => observer.disconnect();
  }, [isHome, isProjectPage]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const links: readonly { id: SectionId; label: string; href: string }[] = [
    { id: "work", label: t("work"), href: isHome ? "#work" : "/#work" },
    { id: "skills", label: t("skills"), href: isHome ? "#skills" : "/#skills" },
    { id: "contact", label: t("contact"), href: isHome ? "#contact" : "/#contact" },
  ];

  return (
    <header className="site-header fixed inset-x-0 top-0 z-50 border-b border-border bg-background/90 backdrop-blur-md transition-transform duration-300">
      <a href="#main-content" className="skip-link">
        {t("skipToContent")}
      </a>
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
      >
        <Link
          href="/"
          className="inline-flex min-h-10 items-baseline gap-2.5 text-foreground transition-opacity hover:opacity-80"
        >
          <span className="font-serif-display text-2xl italic tracking-tight">
            silo
          </span>
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground sm:inline">
            siloneedsleep.xyz
          </span>
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          {links.map((link) => {
            const isActive = activeSection === link.id;
            const className = cn(
              "text-sm transition-colors",
              isActive
                ? "font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            );
            return isHome ? (
              <a
                key={link.id}
                href={link.href}
                aria-current={isActive ? "location" : undefined}
                onClick={() => setActiveSection(link.id)}
                className={className}
              >
                {link.label}
              </a>
            ) : (
              <Link
                key={link.id}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={className}
              >
                {link.label}
              </Link>
            );
          })}
          <span aria-hidden="true" className="h-3.5 w-px bg-border" />
          <NextLink
            href="/moonys"
            className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground transition-colors hover:text-foreground"
          >
            <span>{t("moonysHub")}</span>
            <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
          </NextLink>
        </div>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LanguageSwitcher />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-10 min-w-10 px-2 md:hidden"
            aria-label={open ? t("closeMenu") : t("openMenu")}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((prev) => !prev)}
          >
            {open ? (
              <X className="size-5" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu className="size-5" strokeWidth={1.5} aria-hidden="true" />
            )}
          </Button>
        </div>
      </nav>

      {open && (
        <div
          id="mobile-nav"
          className="border-t border-border bg-background px-4 py-4 md:hidden sm:px-6"
        >
          <div className="flex flex-col divide-y divide-border">
            {links.map((link) => {
              const isActive = activeSection === link.id;
              const className = cn(
                "flex min-h-11 items-center py-2.5 text-sm transition-colors",
                isActive
                  ? "font-medium text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              );
              return isHome ? (
                <a
                  key={link.id}
                  href={link.href}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => {
                    setActiveSection(link.id);
                    setOpen(false);
                  }}
                  className={className}
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.id}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => setOpen(false)}
                  className={className}
                >
                  {link.label}
                </Link>
              );
            })}
            <NextLink
              href="/moonys"
              onClick={() => setOpen(false)}
              className="flex min-h-11 items-center justify-between py-2.5 font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground"
            >
              <span>{t("moonysHub")}</span>
              <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </NextLink>
          </div>
        </div>
      )}
    </header>
  );
}
