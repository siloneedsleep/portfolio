"use client";

import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

/**
 * useCountUp — Smooth 850ms easeOutQuart numeric counter that begins from 0
 * whenever `enabled` transitions to true or `replayKey` increments.
 */
export function useCountUp(
  target: number,
  options?: {
    durationMs?: number;
    enabled?: boolean;
    replayKey?: number;
  },
): number {
  const prefersReduced = useReducedMotion();
  const durationMs = options?.durationMs ?? 850;
  const enabled = options?.enabled ?? true;
  const replayKey = options?.replayKey ?? 0;
  const safeTarget = Number.isFinite(target) ? Math.trunc(target) : 0;

  const [current, setCurrent] = useState<number>(() =>
    prefersReduced ? safeTarget : 0,
  );

  useEffect(() => {
    if (!enabled) {
      setCurrent(0);
      return;
    }
    if (prefersReduced || durationMs <= 0) {
      setCurrent(safeTarget);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, Math.max(0, elapsed / durationMs));
      const eased = easeOutQuart(progress);
      setCurrent(Math.round(safeTarget * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setCurrent(safeTarget);
      }
    };

    setCurrent(0);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [safeTarget, durationMs, enabled, replayKey, prefersReduced]);

  return current;
}
