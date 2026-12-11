"use client";

import { useEffect, useState } from "react";
import { useReducedMotion, useSpring } from "framer-motion";
import { Infinity as InfinityIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function NumberTicker({
  value,
  infinite = false,
  prefix = "",
  suffix = "",
  locale = "vi-VN",
  className,
}: {
  value: number;
  infinite?: boolean;
  prefix?: string;
  suffix?: string;
  locale?: string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.trunc(value) : 0;
  const spring = useSpring(safeValue, {
    stiffness: 130,
    damping: 24,
    mass: 0.45,
  });
  const [display, setDisplay] = useState<number>(safeValue);

  useEffect(() => {
    if (infinite) return;
    if (prefersReduced) {
      setDisplay(safeValue);
      spring.jump(safeValue);
      return;
    }
    spring.set(safeValue);
  }, [infinite, prefersReduced, safeValue, spring]);

  useEffect(() => {
    const unsubscribe = spring.on("change", (latest) => {
      setDisplay(Math.round(latest));
    });
    return unsubscribe;
  }, [spring]);

  if (infinite) {
    return (
      <span
        className={cn(
          "inline-flex items-center gap-1.5 font-mono tabular-nums",
          className,
        )}
      >
        {prefix ? <span>{prefix}</span> : null}
        <InfinityIcon size={18} strokeWidth={1.5} aria-label="Vô cực" />
        {suffix ? <span>{suffix}</span> : null}
      </span>
    );
  }

  const current = prefersReduced ? safeValue : display;

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {prefix}
      {current.toLocaleString(locale)}
      {suffix}
    </span>
  );
}
