"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";
import { HairlineSpotlightCard } from "./HairlineSpotlightCard";

export function ShiftRevealCard({
  topContent,
  revealContent,
  footerContent,
  className,
  style,
}: {
  topContent: ReactNode;
  revealContent?: ReactNode;
  footerContent?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <HairlineSpotlightCard
      style={style}
      className={cn("group flex h-full flex-col", className)}
    >
      <div className="flex h-full flex-col justify-between gap-4 p-5">
        <div className="space-y-3">{topContent}</div>

        {revealContent ? (
          <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 transition-all duration-200 ease-out sm:translate-y-0.5 sm:opacity-80 sm:group-hover:translate-y-0 sm:group-hover:border-white/[0.11] sm:group-hover:bg-white/[0.035] sm:group-hover:opacity-100 sm:group-focus-within:translate-y-0 sm:group-focus-within:opacity-100">
            {revealContent}
          </div>
        ) : null}

        {footerContent ? (
          <div className="pt-0.5">{footerContent}</div>
        ) : null}
      </div>
    </HairlineSpotlightCard>
  );
}
