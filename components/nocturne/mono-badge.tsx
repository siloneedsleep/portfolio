import * as React from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type MonoBadgeTone =
  | "neutral"
  | "accent"
  | "emerald"
  | "amber"
  | "danger";

export interface MonoBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: MonoBadgeTone;
  icon?: LucideIcon;
  dot?: boolean;
}

export function MonoBadge({
  tone = "neutral",
  icon: Icon,
  dot = false,
  className,
  children,
  ...props
}: MonoBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium tracking-[0.04em] whitespace-nowrap",
        tone === "neutral" &&
          "border-white/[0.08] border-t-white/[0.15] bg-[#11131A] text-[#8A8F98]",
        tone === "accent" &&
          "border-[#B8A9FF]/25 border-t-[#B8A9FF]/40 bg-[#B8A9FF]/[0.08] text-[#D7CEFF]",
        tone === "emerald" &&
          "border-emerald-400/20 border-t-emerald-400/35 bg-emerald-400/[0.07] text-emerald-300",
        tone === "amber" &&
          "border-amber-400/25 border-t-amber-300/40 bg-amber-400/[0.08] text-amber-200",
        tone === "danger" &&
          "border-[#F43F5E]/25 border-t-[#F43F5E]/40 bg-[#F43F5E]/[0.08] text-rose-300",
        className,
      )}
      {...props}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn(
            "h-1.5 w-1.5 rounded-full",
            tone === "neutral" && "bg-[#8A8F98]",
            tone === "accent" && "bg-[#B8A9FF]",
            tone === "emerald" && "bg-emerald-400",
            tone === "amber" && "bg-amber-300",
            tone === "danger" && "bg-[#F43F5E]",
          )}
        />
      ) : null}
      {Icon ? <Icon size={12} strokeWidth={1.5} aria-hidden="true" /> : null}
      {children}
    </span>
  );
}
