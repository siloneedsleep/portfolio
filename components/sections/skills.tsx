"use client";

import { useTranslations } from "next-intl";
import { skills } from "@/data/skills";

export function Skills() {
  const t = useTranslations("skills");

  const pillars = [
    {
      num: "01",
      title: t("pillars.webTitle"),
      description: t("pillars.webDesc"),
    },
    {
      num: "02",
      title: t("pillars.realtimeTitle"),
      description: t("pillars.realtimeDesc"),
    },
    {
      num: "03",
      title: t("pillars.desktopTitle"),
      description: t("pillars.desktopDesc"),
    },
  ] as const;

  const stackRows = [
    { label: t("languages"), items: skills.languages.map((s) => s.name) },
    { label: t("frameworks"), items: skills.frameworks.map((s) => s.name) },
    { label: t("tools"), items: skills.tools.map((s) => s.name) },
  ] as const;

  return (
    <section
      id="skills"
      className="scroll-mt-20 border-y border-border bg-card/40"
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="max-w-2xl">
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-ink)]">
            {t("index")}
          </p>
          <h2 className="text-display-h2 mt-3 text-foreground">{t("title")}</h2>
          <p className="mt-4 text-base leading-relaxed text-muted-foreground">
            {t("subtitle")}
          </p>
        </div>

        {/* Three Editorial Practice Pillars */}
        <div className="mt-12 grid divide-y divide-border border-y border-border md:grid-cols-3 md:divide-x md:divide-y-0">
          {pillars.map((pillar) => (
            <div
              key={pillar.num}
              className="py-7 md:px-7 md:first:pl-0 md:last:pr-0"
            >
              <span className="font-mono text-xs text-[var(--accent-ink)]">
                {pillar.num}
              </span>
              <h3 className="font-serif-display mt-3 text-2xl text-foreground sm:text-[26px]">
                {pillar.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                {pillar.description}
              </p>
            </div>
          ))}
        </div>

        {/* Structured Monochrome Technology Index */}
        <div className="mt-14">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {t("stackHeading")}
          </p>
          <dl className="mt-4 divide-y divide-border border-y border-border">
            {stackRows.map((row) => (
              <div
                key={row.label}
                className="grid gap-2 py-4 sm:grid-cols-[200px_1fr] sm:items-baseline sm:gap-6"
              >
                <dt className="font-mono text-xs uppercase tracking-[0.1em] text-muted-foreground">
                  {row.label}
                </dt>
                <dd className="font-mono text-sm leading-relaxed text-foreground">
                  {row.items.join("  ·  ")}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}
