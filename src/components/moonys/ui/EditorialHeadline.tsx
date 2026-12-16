"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "./cn";

export function EditorialHeadline({
  eyebrow,
  title,
  subtitle,
  icon,
  as = "h1",
  className,
  titleClassName,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  as?: "h1" | "h2";
  className?: string;
  titleClassName?: string;
}) {
  const prefersReduced = useReducedMotion();
  const Heading = as;

  const initial = prefersReduced
    ? { opacity: 0 }
    : { opacity: 0, y: 8, filter: "blur(6px)" };
  const animate = prefersReduced
    ? { opacity: 1 }
    : { opacity: 1, y: 0, filter: "blur(0px)" };

  return (
    <motion.div
      initial={initial}
      animate={animate}
      transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
      className={cn("space-y-1.5", className)}
    >
      {eyebrow ? (
        <div className="eyebrow inline-flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
          {eyebrow}
        </div>
      ) : null}
      <Heading
        className={cn(
          "flex items-center gap-2.5 font-semibold tracking-[-0.02em] text-[#F4F5F7]",
          as === "h1" ? "text-2xl sm:text-[28px] leading-[1.2]" : "text-lg sm:text-xl leading-[1.25]",
          titleClassName,
        )}
      >
        {icon ? <span className="shrink-0 text-zinc-400">{icon}</span> : null}
        <span>{title}</span>
      </Heading>
      {subtitle ? (
        <p className="m-0 max-w-2xl text-[13.5px] leading-relaxed text-[#8A8F98]">
          {subtitle}
        </p>
      ) : null}
    </motion.div>
  );
}
