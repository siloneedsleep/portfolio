"use client";

import Image from "next/image";
import NextLink from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { profile } from "@/data/profile";

export function Hero() {
  const t = useTranslations("hero");

  const indexCells = [
    {
      label: t("index.flagshipLabel"),
      value: t("index.flagshipValue"),
      href: "/moonys",
      external: false,
    },
    {
      label: t("index.focusLabel"),
      value: t("index.focusValue"),
    },
    {
      label: t("index.locationLabel"),
      value: t("index.locationValue"),
    },
    {
      label: t("index.linksLabel"),
      value: t("index.linksValue"),
      href: profile.bioUrl,
      external: true,
    },
  ] as const;

  return (
    <section id="hero" className="relative scroll-mt-20 pt-24 sm:pt-28">
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-10 sm:px-6 sm:pb-20 sm:pt-14">
        <div className="grid items-start gap-12 lg:grid-cols-[1fr_268px] lg:gap-16">
          <div className="max-w-3xl">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              {t("kicker")}
            </p>

            <h1 className="text-display mt-6 text-foreground">
              {t("headlineLead")}{" "}
              <em className="italic text-[var(--accent-ink)]">
                {t("headlineEmphasis")}
              </em>{" "}
              {t("headlineTail")}
            </h1>

            <p className="mt-7 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-[17px]">
              {t("summary")}
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href="#work"
                className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>{t("ctaWork")}</span>
                <ArrowDownRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </a>
              <a
                href={profile.bioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-2 rounded-sm border border-border bg-card px-5 py-2.5 font-mono text-xs uppercase tracking-[0.08em] text-foreground transition-colors hover:border-foreground/40"
              >
                <span>{t("ctaBio")}</span>
                <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              </a>
              <a
                href="#contact"
                className="inline-flex min-h-11 items-center px-3 py-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
              >
                {t("ctaContact")}
              </a>
            </div>

            <blockquote className="mt-10 border-l border-border pl-4">
              <p lang="zh-Hans" className="font-serif-display text-lg italic text-foreground/85">
                {t("tagline")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("taglineSub")}
              </p>
            </blockquote>
          </div>

          <figure className="mx-auto w-full max-w-[268px] lg:mx-0">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm border border-border bg-card">
              <Image
                src={profile.avatar}
                alt={t("avatarAlt")}
                fill
                priority
                sizes="(max-width: 1024px) 268px, 268px"
                className="object-cover"
              />
            </div>
            <figcaption className="mt-3 flex items-center justify-between border-t border-border pt-2.5 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              <span>{t("portraitCaption")}</span>
              <span>{profile.timezone}</span>
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Architectural 1px Index Strip */}
      <div className="border-y border-border">
        <div className="mx-auto grid max-w-6xl grid-cols-1 divide-y divide-border px-4 sm:grid-cols-2 sm:divide-y-0 sm:px-6 lg:grid-cols-4 lg:divide-x">
          {indexCells.map((cell) => (
            <div
              key={cell.label}
              className="flex flex-col justify-between gap-1.5 py-5 sm:px-5 sm:first:pl-0 sm:last:pr-0"
            >
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                {cell.label}
              </span>
              {"href" in cell && cell.href ? (
                cell.external ? (
                  <a
                    href={cell.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-[var(--accent-ink)]"
                  >
                    <span>{cell.value}</span>
                    <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </a>
                ) : (
                  <NextLink
                    href={cell.href}
                    className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-foreground transition-colors hover:text-[var(--accent-ink)]"
                  >
                    <span>{cell.value}</span>
                    <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
                  </NextLink>
                )
              ) : (
                <span className="text-sm font-medium text-foreground">
                  {cell.value}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
