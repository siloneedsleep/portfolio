"use client";

import { useReducedMotion } from "framer-motion";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import { cn } from "./cn";

export function HairlineSpotlightCard({
  children,
  className,
  style,
  glowColor = "rgba(184, 169, 255, 0.09)",
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  glowColor?: string;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const [coarsePointer, setCoarsePointer] = useState(true);
  const [pointer, setPointer] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(pointer: coarse)");
    setCoarsePointer(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setCoarsePointer(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  const handleMouseMove = useCallback(
    (event: MouseEvent<HTMLDivElement>) => {
      if (coarsePointer || prefersReduced || !ref.current) return;
      const rect = ref.current.getBoundingClientRect();
      setPointer({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        active: true,
      });
    },
    [coarsePointer, prefersReduced],
  );

  const handleMouseLeave = useCallback(() => {
    setPointer((prev) => (prev.active ? { ...prev, active: false } : prev));
  }, []);

  return (
    <div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={style}
      className={cn(
        "relative overflow-hidden rounded-2xl border border-white/[0.07] border-t-white/[0.15] bg-[#0F111A]/85 backdrop-blur-xl transition-colors duration-200 hover:border-white/[0.12]",
        className,
      )}
    >
      {!coarsePointer && !prefersReduced ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: pointer.active ? 1 : 0,
            background: `radial-gradient(320px circle at ${pointer.x}px ${pointer.y}px, ${glowColor}, transparent 68%)`,
          }}
        />
      ) : null}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
