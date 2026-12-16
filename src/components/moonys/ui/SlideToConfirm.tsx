"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { Check, ChevronsRight, Loader2 } from "lucide-react";

interface SlideToConfirmProps {
  label: string;
  confirmedLabel?: string;
  costLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  tone?: "lavender" | "gold";
  onConfirm: () => void | Promise<void>;
  className?: string;
}

const KNOB_SIZE = 44;
const PADDING = 4;

export function SlideToConfirm({
  label,
  confirmedLabel = "Đang xử lý...",
  costLabel,
  disabled = false,
  loading = false,
  tone = "lavender",
  onConfirm,
  className = "",
}: SlideToConfirmProps) {
  const prefersReducedMotion = useReducedMotion();
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [maxDrag, setMaxDrag] = useState(220);
  const [confirmed, setConfirmed] = useState(false);
  const x = useMotionValue(0);

  useEffect(() => {
    const measure = () => {
      const w = trackRef.current?.clientWidth ?? 280;
      setMaxDrag(Math.max(80, w - KNOB_SIZE - PADDING * 2));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    if (!loading && confirmed) {
      const t = window.setTimeout(() => {
        setConfirmed(false);
        animate(x, 0, { type: "spring", stiffness: 360, damping: 28 });
      }, 450);
      return () => window.clearTimeout(t);
    }
  }, [loading, confirmed, x]);

  const fillWidth = useTransform(x, [0, maxDrag], [KNOB_SIZE + PADDING * 2, maxDrag + KNOB_SIZE + PADDING * 2]);
  const labelOpacity = useTransform(x, [0, maxDrag * 0.55], [1, 0.12]);

  const triggerConfirm = useCallback(async () => {
    if (disabled || loading || confirmed) return;
    setConfirmed(true);
    animate(x, maxDrag, { type: "spring", stiffness: 420, damping: 30 });
    try {
      await onConfirm();
    } catch {
      setConfirmed(false);
      animate(x, 0, { type: "spring", stiffness: 360, damping: 28 });
    }
  }, [disabled, loading, confirmed, maxDrag, onConfirm, x]);

  const handleDragEnd = () => {
    if (disabled || loading || confirmed) return;
    if (x.get() >= maxDrag * 0.78) {
      void triggerConfirm();
    } else {
      animate(x, 0, { type: "spring", stiffness: 380, damping: 28 });
    }
  };

  const isGold = tone === "gold";
  const trackBorder = isGold
    ? "border-[#E5C158]/25 border-t-[#E5C158]/40"
    : "border-white/[0.1] border-t-white/[0.18]";
  const fillBg = isGold
    ? "bg-gradient-to-r from-[#E5C158]/25 to-[#E5C158]/45"
    : "bg-gradient-to-r from-[#B8A9FF]/20 to-[#B8A9FF]/40";
  const knobBg = isGold
    ? "bg-[#E5C158] text-[#090A0F] shadow-[0_6px_18px_rgba(229,193,88,0.32)]"
    : "bg-[#B8A9FF] text-[#090A0F] shadow-[0_6px_18px_rgba(184,169,255,0.3)]";

  if (prefersReducedMotion) {
    return (
      <button
        type="button"
        disabled={disabled || loading}
        onClick={() => void triggerConfirm()}
        className={`flex h-[52px] w-full items-center justify-center gap-2 rounded-xl border px-4 text-sm font-semibold transition duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 ${
          isGold
            ? "border-[#E5C158]/35 bg-[#E5C158] text-[#090A0F] hover:bg-[#ecd072]"
            : "border-[#B8A9FF]/35 bg-[#B8A9FF] text-[#090A0F] hover:bg-[#c8bcff]"
        } ${className}`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} /> : null}
        <span>{label}</span>
        {costLabel ? (
          <span className="font-mono text-xs tabular-nums opacity-80">({costLabel})</span>
        ) : null}
      </button>
    );
  }

  return (
    <div
      ref={trackRef}
      data-lenis-prevent
      className={`relative flex h-[52px] w-full select-none items-center overflow-hidden rounded-xl border bg-[#0B0C12]/90 ${trackBorder} ${
        disabled ? "opacity-45" : ""
      } ${className}`}
    >
      <motion.div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 rounded-xl ${fillBg}`}
        style={{ width: fillWidth }}
      />

      <motion.div
        style={{ opacity: confirmed || loading ? 1 : labelOpacity }}
        className="pointer-events-none relative z-10 flex w-full items-center justify-center gap-2 pl-12 pr-4 text-xs font-medium tracking-tight text-[#EDEDEF]"
      >
        <span className="truncate">{confirmed || loading ? confirmedLabel : label}</span>
        {costLabel && !confirmed && !loading ? (
          <span
            className={`shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
              isGold
                ? "border-[#E5C158]/30 bg-[#E5C158]/10 text-[#E5C158]"
                : "border-white/10 bg-white/[0.04] text-[#B8A9FF]"
            }`}
          >
            {costLabel}
          </span>
        ) : null}
      </motion.div>

      <motion.button
        type="button"
        aria-label={label}
        disabled={disabled || loading}
        drag={disabled || loading || confirmed ? false : "x"}
        dragConstraints={{ left: 0, right: maxDrag }}
        dragElastic={0.04}
        dragMomentum={false}
        onDragEnd={handleDragEnd}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            void triggerConfirm();
          }
        }}
        style={{ x }}
        whileTap={{ scale: 0.96 }}
        className={`absolute left-1 top-1 z-20 flex h-[44px] w-[44px] touch-none items-center justify-center rounded-lg transition-colors ${knobBg} ${
          disabled || loading ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
        }`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.8} />
        ) : confirmed ? (
          <Check className="h-4 w-4" strokeWidth={2.2} />
        ) : (
          <ChevronsRight className="h-4 w-4" strokeWidth={2} />
        )}
      </motion.button>
    </div>
  );
}
