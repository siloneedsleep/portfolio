"use client";

import { cn } from "./cn";

export function BorderBeam({
  tone = "aurora",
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
      className={cn(
        "pointer-events-none absolute inset-x-6 top-0 h-px",
        tone === "gold"
          ? "bg-gradient-to-r from-transparent via-amber-200/35 to-transparent"
          : "bg-gradient-to-r from-transparent via-white/25 to-transparent",
        className,
      )}
    />
  );
}
