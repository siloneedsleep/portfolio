"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface FloatingTooltipProps {
  title: string;
  subline?: string;
  shortcut?: string;
  enabled?: boolean;
  offset?: number;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * FloatingTooltip — Dark frosted right-side spatial tooltip rendered via Portal
 * so parent backdrop-filter / overflow containers never clip it.
 */
export function FloatingTooltip({
  title,
  subline,
  shortcut,
  enabled = true,
  offset = 14,
  children,
  className,
  style,
}: FloatingTooltipProps) {
  const prefersReduced = useReducedMotion();
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  useEffect(() => {
    setMounted(true);
  }, []);

  const measure = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setCoords({
      top: rect.top + rect.height / 2,
      left: rect.right + offset,
    });
  }, [offset]);

  useEffect(() => {
    if (!enabled && open) {
      setOpen(false);
    }
  }, [enabled, open]);

  const handleEnter = () => {
    if (!enabled) return;
    measure();
    setOpen(true);
  };

  const handleLeave = () => {
    setOpen(false);
  };

  return (
    <div
      ref={anchorRef}
      className={className}
      style={style}
      onPointerEnter={handleEnter}
      onPointerLeave={handleLeave}
      onFocus={handleEnter}
      onBlur={handleLeave}
    >
      {children}
      {mounted && enabled
        ? createPortal(
            <AnimatePresence>
              {open ? (
                <motion.div
                  role="tooltip"
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6, scale: 0.96 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -4, scale: 0.97 }}
                  transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    position: "fixed",
                    top: coords.top,
                    left: coords.left,
                    transform: "translateY(-50%)",
                    zIndex: 140,
                    pointerEvents: "none",
                    padding: "7px 11px",
                    borderRadius: 11,
                    background: "rgba(24, 20, 32, 0.82)",
                    backdropFilter: "blur(14px)",
                    WebkitBackdropFilter: "blur(14px)",
                    border: "1px solid rgba(255, 255, 255, 0.16)",
                    boxShadow:
                      "inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 14px 32px rgba(0, 0, 0, 0.55)",
                    whiteSpace: "nowrap",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#F4F4F7",
                      lineHeight: 1.25,
                    }}
                  >
                    <span>{title}</span>
                    {shortcut ? (
                      <kbd
                        className="mapp-mono"
                        style={{
                          fontSize: 10,
                          fontWeight: 600,
                          padding: "1px 5px",
                          borderRadius: 5,
                          background: "rgba(255, 255, 255, 0.1)",
                          border: "1px solid rgba(255, 255, 255, 0.16)",
                          color: "#D8B4FE",
                        }}
                      >
                        {shortcut}
                      </kbd>
                    ) : null}
                  </div>
                  {subline ? (
                    <div
                      style={{
                        marginTop: 2,
                        fontSize: 10.5,
                        color: "rgba(226, 232, 240, 0.68)",
                        lineHeight: 1.25,
                      }}
                    >
                      {subline}
                    </div>
                  ) : null}
                </motion.div>
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
}
