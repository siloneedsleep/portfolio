"use client";

import { useReducedMotion, useSpring } from "framer-motion";
import { useEffect, useState } from "react";
import { cn } from "./cn";

export function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const safeValue = Number.isFinite(value) ? Math.trunc(value) : 0;
  const spring = useSpring(safeValue, {
    stiffness: 120,
    damping: 22,
    mass: 0.5,
  });
  const [display, setDisplay] = useState<number>(safeValue);

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(safeValue);
      spring.jump(safeValue);
      return;
    }
    spring.set(safeValue);
  }, [prefersReduced, safeValue, spring]);

  useEffect(() => {
    const unsubscribe = spring.on("change", (latest) => {
      setDisplay(Math.round(latest));
    });
    return unsubscribe;
  }, [spring]);

  const rendered = prefersReduced ? safeValue : display;

  return (
    <span className={cn("mapp-mono", className)}>
      {prefix}
      {rendered.toLocaleString("vi-VN")}
      {suffix}
    </span>
  );
}
