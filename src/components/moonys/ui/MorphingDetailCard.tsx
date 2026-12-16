"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { cn } from "./cn";

export function MorphingDetailModal({
  open,
  layoutId,
  onClose,
  title,
  subtitle,
  children,
  className,
}: {
  open: boolean;
  layoutId: string;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title || "Chi tiết"}
          data-lenis-prevent
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/72 backdrop-blur-md"
          />

          <motion.div
            layoutId={prefersReduced ? undefined : layoutId}
            transition={{ type: "spring", stiffness: 340, damping: 32, mass: 0.85 }}
            className={cn(
              "relative z-10 max-h-[88dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/[0.1] border-t-white/[0.18] bg-[#0E1018]/96 p-5 shadow-[0_28px_80px_rgba(0,0,0,0.75)] backdrop-blur-2xl",
              className,
            )}
            data-lenis-prevent
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                {title ? (
                  <h3 className="truncate text-base font-semibold tracking-[-0.015em] text-[#F4F5F7]">
                    {title}
                  </h3>
                ) : null}
                {subtitle ? (
                  <p className="mt-0.5 text-xs text-[#8A8F98]">{subtitle}</p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.04] text-zinc-400 transition hover:border-white/[0.16] hover:bg-white/[0.08] hover:text-white active:scale-[0.96]"
              >
                <X size={15} strokeWidth={1.6} />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
