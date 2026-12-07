"use client";

import type { CSSProperties } from "react";
import { cn } from "./cn";

export function BorderBeam({
  tone = "aurora",
  durationSeconds = 9,
  className,
}: {
  tone?: "aurora" | "gold";
  durationSeconds?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      data-tone={tone}
      className={cn("mapp-border-beam", className)}
      style={{ "--beam-duration": `${durationSeconds}s` } as CSSProperties}
    />
  );
}
