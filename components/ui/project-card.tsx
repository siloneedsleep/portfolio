"use client";

import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { useState } from "react";
import { Link } from "@/i18n/navigation";
import { isValidHttpUrl, type ProjectStatus } from "@/data/projects";
import { Skeleton } from "./skeleton";

export interface ProjectCardItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  stack: readonly string[];
  image: string;
  imageAlt: string;
  demoUrl?: string;
  repositoryUrl?: string;
  status: ProjectStatus;
  discontinued?: boolean;
  hasCaseStudy?: boolean;
}

interface ProjectCardProps {
  project: ProjectCardItem;
  index?: number;
  statusLabel: string;
  caseStudyLabel: string;
  liveDemoLabel: string;
  repositoryLabel: string;
  discontinuedBadge: string;
  discontinuedAction: string;
  onSelectDiscontinued?: (project: ProjectCardItem) => void;
}

export function ProjectCard({
  project,
  index = 0,
  statusLabel,
  caseStudyLabel,
  liveDemoLabel,
  repositoryLabel,
}: ProjectCardProps) {
  const [loaded, setLoaded] = useState(false);

  const hasDemo = isValidHttpUrl(project.demoUrl);
  const hasRepo = isValidHttpUrl(project.repositoryUrl);
  const num = String(index + 1).padStart(2, "0");

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-sm border border-border bg-card transition-colors duration-200 hover:border-foreground/30">
      <div
        data-project-image={project.hasCaseStudy ? project.slug : undefined}
        className="relative aspect-[16/10] overflow-hidden border-b border-border bg-muted"
      >
        {!loaded && <Skeleton className="absolute inset-0 rounded-none" />}
        <Image
          src={project.image}
          alt={project.imageAlt}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition-transform duration-500 ease-[var(--ease-silo)] group-hover:scale-[1.025]"
          onLoad={() => setLoaded(true)}
        />
      </div>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
          <span>{num}</span>
          <span>{statusLabel}</span>
        </div>

        <h3 className="font-serif-display mt-3 text-3xl text-foreground">
          {project.title}
        </h3>

        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
          {project.description}
        </p>

        <p className="mt-5 font-mono text-[11px] leading-relaxed text-muted-foreground/90">
          {project.stack.join(" · ")}
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-xs font-medium">
          {project.hasCaseStudy && (
            <Link
              href={`/projects/${project.slug}`}
              data-project-transition={project.slug}
              className="inline-flex min-h-9 items-center gap-1 text-foreground transition-colors hover:text-[var(--accent-ink)]"
            >
              <span>{caseStudyLabel}</span>
              <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </Link>
          )}
          {hasDemo && (
            <a
              href={project.demoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 text-foreground transition-colors hover:text-[var(--accent-ink)]"
            >
              <span>{liveDemoLabel}</span>
              <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          )}
          {hasRepo && (
            <a
              href={project.repositoryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-9 items-center gap-1 text-muted-foreground transition-colors hover:text-foreground"
            >
              <span>{repositoryLabel}</span>
              <ArrowUpRight className="size-3.5" strokeWidth={1.5} aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
