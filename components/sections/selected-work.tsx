"use client";

import NextLink from "next/link";
import { useState } from "react";
import { ArrowUpRight, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  isValidProject,
  projects,
  type ProjectStatus,
} from "@/data/projects";
import { ProjectCard, type ProjectCardItem } from "@/components/ui/project-card";
import { DiscontinuedProjectDialog } from "@/components/ui/discontinued-project-dialog";

const MOONYS_STACK = [
  "Python",
  "discord.py",
  "Next.js",
  "TypeScript",
  "MongoDB",
  "Gemini AI",
] as const;

export function SelectedWork() {
  const t = useTranslations("work");
  const content = useTranslations("content");
  const [selectedDiscontinued, setSelectedDiscontinued] =
    useState<ProjectCardItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const validProjects = projects.filter(isValidProject);
  const activeProjects = validProjects.filter(
    (p) => !("discontinued" in p && Boolean(p.discontinued)),
  );
  const archivedProjects = validProjects.filter(
    (p) => "discontinued" in p && Boolean(p.discontinued),
  );

  const getProjectDescription = (id: string, defaultDesc: string) => {
    const keyMap: Record<string, string> = {
      velunamusic: "velunamusicDescription",
      auratype: "auratypeDescription",
      "antigravity-mod": "antigravityModDescription",
      orbis: "orbisDescription",
      nimbora: "nimboraDescription",
    };
    const key = keyMap[id];
    if (!key) return defaultDesc;
    try {
      return content(key);
    } catch {
      return defaultDesc;
    }
  };

  const getStatusLabel = (status: ProjectStatus) => {
    const map: Record<ProjectStatus, string> = {
      production: t("statusProduction"),
      beta: t("statusBeta"),
      "in-development": t("statusInDevelopment"),
      archived: t("statusArchived"),
    };
    return map[status];
  };

  const handleSelectDiscontinued = (project: ProjectCardItem) => {
    setSelectedDiscontinued(project);
    setDialogOpen(true);
  };

  return (
    <section
      id="work"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-28"
    >
      <div className="max-w-2xl">
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[var(--accent-ink)]">
          {t("index")}
        </p>
        <h2 className="text-display-h2 mt-3 text-foreground">{t("title")}</h2>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground">
          {t("subtitle")}
        </p>
      </div>

      {/* Flagship Ecosystem Editorial Band */}
      <article className="mt-12 rounded-sm border border-border bg-card p-6 sm:p-10">
        <div className="grid items-start gap-8 lg:grid-cols-[1.25fr_0.75fr] lg:gap-12">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--accent-ink)]">
              {t("flagship.tag")}
            </p>
            <h3 className="font-serif-display mt-3 text-4xl text-foreground sm:text-5xl">
              {t("flagship.title")}
            </h3>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t("flagship.description")}
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <NextLink
                href="/moonys"
                className="inline-flex min-h-10 items-center gap-2 rounded-sm bg-primary px-4 py-2 text-xs font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                <span>{t("flagship.openHub")}</span>
                <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              </NextLink>
              <a
                href="https://github.com/siloneedsleep/moonys-bot"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center gap-2 rounded-sm border border-border bg-background px-4 py-2 font-mono text-xs text-foreground transition-colors hover:border-foreground/40"
              >
                <span>{t("flagship.openRepo")}</span>
                <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="flex flex-col divide-y divide-border border-t border-border pt-2 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
            <div className="py-3.5 first:pt-0">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                MODULES
              </span>
              <p className="mt-1 text-sm font-medium text-foreground">
                50+ Cogs · Anti-Nuke · MoonCoin · Voice AI
              </p>
            </div>
            <div className="py-3.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                ARCHITECTURE
              </span>
              <p className="mt-1 text-sm font-medium text-foreground">
                Bot + Next.js Hub + Multi-tenant Worker
              </p>
            </div>
            <div className="py-3.5 last:pb-0">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                STACK
              </span>
              <p className="mt-1 font-mono text-xs leading-relaxed text-muted-foreground">
                {MOONYS_STACK.join(" · ")}
              </p>
            </div>
          </div>
        </div>
      </article>

      {/* Active Products Grid */}
      {activeProjects.length > 0 && (
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {activeProjects.map((project, index) => {
            const altKey = project.images[0]?.altKey;
            let imageAlt: string = project.title;
            if (altKey) {
              try {
                imageAlt = content(altKey);
              } catch {
                imageAlt = project.title;
              }
            }

            return (
              <ProjectCard
                key={project.id}
                index={index + 1}
                project={{
                  id: project.id,
                  slug: project.slug,
                  title: project.title,
                  description: getProjectDescription(
                    project.id,
                    project.description,
                  ),
                  stack: project.stack,
                  image: project.images[0].src,
                  imageAlt,
                  demoUrl: "demoUrl" in project ? project.demoUrl : undefined,
                  repositoryUrl:
                    "repositoryUrl" in project ? project.repositoryUrl : undefined,
                  status: project.status,
                  discontinued: false,
                  hasCaseStudy: project.hasCaseStudy,
                }}
                statusLabel={getStatusLabel(project.status)}
                caseStudyLabel={t("caseStudy")}
                liveDemoLabel={t("liveDemo")}
                repositoryLabel={t("viewRepository")}
                discontinuedBadge={t("discontinuedBadge")}
                discontinuedAction={t("discontinuedAction")}
                onSelectDiscontinued={handleSelectDiscontinued}
              />
            );
          })}
        </div>
      )}

      {/* Compact Archive Ledger for Discontinued Projects */}
      {archivedProjects.length > 0 && (
        <div className="mt-16 border-t border-border pt-10">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-muted-foreground">
              {t("archiveTitle")}
            </h3>
            <p className="text-xs text-muted-foreground">{t("archiveSubtitle")}</p>
          </div>

          <ul className="mt-5 divide-y divide-border border-y border-border">
            {archivedProjects.map((project) => {
              const desc = getProjectDescription(project.id, project.description);
              const item: ProjectCardItem = {
                id: project.id,
                slug: project.slug,
                title: project.title,
                description: desc,
                stack: project.stack,
                image: project.images[0].src,
                imageAlt: project.title,
                status: project.status,
                discontinued: true,
                hasCaseStudy: false,
              };
              return (
                <li key={project.id}>
                  <button
                    type="button"
                    onClick={() => handleSelectDiscontinued(item)}
                    className="group flex w-full cursor-pointer flex-col gap-2 py-4 text-left transition-colors hover:bg-card/60 sm:flex-row sm:items-center sm:justify-between sm:px-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-3">
                        <span className="font-serif-display text-2xl text-foreground/85 group-hover:text-foreground">
                          {project.title}
                        </span>
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
                          {t("discontinuedBadge")}
                        </span>
                      </div>
                      <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
                        {desc}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-4">
                      <span className="hidden font-mono text-[11px] text-muted-foreground md:inline">
                        {project.stack.slice(0, 4).join(" · ")}
                      </span>
                      <Lock
                        className="size-3.5 text-muted-foreground transition-colors group-hover:text-foreground"
                        strokeWidth={1.5}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <DiscontinuedProjectDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        projectTitle={selectedDiscontinued?.title ?? ""}
        badgeLabel={t("discontinuedBadge")}
        title={t("discontinuedModalTitle")}
        description={t("discontinuedModalDescription", {
          project: selectedDiscontinued?.title ?? "",
        })}
        closeLabel={t("discontinuedModalClose")}
      />
    </section>
  );
}
