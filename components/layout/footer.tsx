"use client";

import NextLink from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { profile } from "@/data/profile";

export function Footer() {
  const t = useTranslations("nav");
  const footer = useTranslations("footer");
  const pathname = usePathname();
  const isHome = pathname === "/";

  const navLinks = [
    ["work", t("work")],
    ["skills", t("skills")],
    ["contact", t("contact")],
  ] as const;

  const externalLinks = [
    { label: "silo.name.vn", href: profile.bioUrl },
    { label: "Moonys Hub", href: "/moonys", internal: true },
    { label: "GitHub", href: profile.githubUrl },
    { label: "Discord", href: profile.discordUrl },
    { label: "Facebook", href: profile.facebookUrl },
    { label: profile.email, href: `mailto:${profile.email}` },
  ] as const;

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_0.8fr_1fr]">
        <div>
          <Link
            href="/"
            className="inline-flex items-baseline gap-2.5 text-foreground transition-opacity hover:opacity-80"
          >
            <span className="font-serif-display text-3xl italic tracking-tight">
              silo
            </span>
            <span className="font-mono text-xs text-muted-foreground">
              {profile.handle}
            </span>
          </Link>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
            {footer("builtWith")}
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-col gap-2.5 text-sm">
          {navLinks.map(([id, label]) =>
            isHome ? (
              <a
                key={id}
                href={`#${id}`}
                className="w-fit text-muted-foreground transition-colors hover:text-foreground"
              >
                {label}
              </a>
            ) : (
              <Link
                key={id}
                href={`/#${id}`}
                className="w-fit text-muted-foreground transition-colors hover:text-foreground"
              >
                {label}
              </Link>
            ),
          )}
        </nav>

        <div className="flex flex-col gap-2.5 text-sm">
          {externalLinks.map((item) =>
            "internal" in item && item.internal ? (
              <NextLink
                key={item.label}
                href={item.href}
                className="inline-flex w-fit items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                <span>{item.label}</span>
                <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              </NextLink>
            ) : (
              <a
                key={item.label}
                href={item.href}
                target={item.href.startsWith("mailto:") ? undefined : "_blank"}
                rel={item.href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                className="inline-flex w-fit items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
              >
                <span className={item.href.startsWith("mailto:") ? "font-mono text-xs" : undefined}>
                  {item.label}
                </span>
                {!item.href.startsWith("mailto:") && (
                  <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                )}
              </a>
            ),
          )}
        </div>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-6 text-xs text-muted-foreground sm:px-6">
          <span className="font-mono">{footer("rights")}</span>
          <nav aria-label={footer("legal")} className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/terms" className="transition-colors hover:text-foreground">
              {footer("terms")}
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-foreground">
              {footer("privacy")}
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
