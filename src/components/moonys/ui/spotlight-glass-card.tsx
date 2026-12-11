"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";

export function SpotlightGlassCard({
  children,
  variant = "aurora",
  as: Tag = "section",
  className,
  style,
}: {
  children: ReactNode;
  variant?: "aurora" | "gold" | "crimson" | "flagship";
  beam?: boolean;
  beamDuration?: number;
  as?: "section" | "article" | "div";
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <Tag
      data-variant={
        variant === "gold"
          ? "gold"
          : variant === "crimson"
            ? "crimson"
            : "aurora"
      }
      className={cn(
        "mapp-glass-card",
        variant === "gold" && "mapp-royal-gold",
        variant === "crimson" && "mapp-crimson-card",
        variant === "flagship" && "mapp-flagship-aurora",
        className,
      )}
      style={style}
    >
      <div className="mapp-spotlight-content">{children}</div>
    </Tag>
  );
}
