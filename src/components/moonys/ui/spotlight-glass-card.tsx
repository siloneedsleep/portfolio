"use client";

import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { BorderBeam } from "./border-beam";
import { cn } from "./cn";

export function SpotlightGlassCard({
  children,
  variant = "aurora",
  beam = false,
  beamDuration = 9,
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
  const ref = useRef<HTMLElement | null>(null);

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (event.pointerType && event.pointerType !== "mouse") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    node.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
    node.style.setProperty("--spot-opacity", "1");
  }

  function handlePointerLeave() {
    const node = ref.current;
    if (!node) return;
    node.style.setProperty("--spot-opacity", "0");
  }

  return (
    <Tag
      ref={ref as never}
      data-variant={variant === "gold" ? "gold" : variant === "crimson" ? "crimson" : "aurora"}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={cn(
        "mapp-glass-card mapp-spotlight-card",
        variant === "gold" && "mapp-royal-gold",
        variant === "flagship" && "mapp-flagship-aurora",
        className,
      )}
      style={style}
    >
      {beam ? (
        <BorderBeam
          tone={variant === "gold" ? "gold" : "aurora"}
          durationSeconds={beamDuration}
        />
      ) : null}
      <span className="mapp-spotlight-layer" aria-hidden="true" />
      <div className="mapp-spotlight-content">{children}</div>
    </Tag>
  );
}
