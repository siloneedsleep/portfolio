"use client";

import { useReducedMotion } from "framer-motion";
import React, { useCallback, useEffect, useRef, useState } from "react";

export type HolographicVariant = "royal-gold" | "cosmic";

export interface HolographicFoilCardProps {
  variant?: HolographicVariant;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

/**
 * HolographicFoilCard — GPU-composited iridescent holographic sheen & gentle 3D tilt
 * for rare collector-grade cards (Owner BOT, Tester, Marriage Certificates, Vault Rewards).
 * Auto-disables 3D tilt on touch devices and respects prefers-reduced-motion.
 */
export function HolographicFoilCard({
  variant = "cosmic",
  className = "",
  style,
  children,
}: HolographicFoilCardProps) {
  const prefersReduced = useReducedMotion();
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [finePointer, setFinePointer] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });
  const [glare, setGlare] = useState<{ mx: number; my: number }>({ mx: 50, my: 50 });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    setFinePointer(window.matchMedia("(pointer: fine)").matches);
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (prefersReduced || !finePointer || !cardRef.current) return;
      const rect = cardRef.current.getBoundingClientRect();
      const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
      const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
      setGlare({ mx: Math.round(px * 100), my: Math.round(py * 100) });
      setTilt({
        rx: Number(((0.5 - py) * 5.5).toFixed(2)),
        ry: Number(((px - 0.5) * 6.5).toFixed(2)),
      });
    },
    [finePointer, prefersReduced],
  );

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
    setGlare({ mx: 50, my: 50 });
  }, []);

  const isGold = variant === "royal-gold";

  const foilGradient = isGold
    ? `radial-gradient(circle at ${glare.mx}% ${glare.my}%, rgba(253, 224, 71, 0.32) 0%, rgba(241, 196, 15, 0.16) 28%, rgba(245, 158, 11, 0.08) 54%, transparent 74%)`
    : `radial-gradient(circle at ${glare.mx}% ${glare.my}%, rgba(200, 182, 255, 0.3) 0%, rgba(56, 189, 248, 0.16) 30%, rgba(168, 85, 247, 0.12) 56%, transparent 75%)`;

  const ambientSheen = isGold
    ? "linear-gradient(125deg, transparent 22%, rgba(253, 224, 71, 0.14) 46%, rgba(245, 158, 11, 0.08) 54%, transparent 76%)"
    : "linear-gradient(125deg, transparent 22%, rgba(200, 182, 255, 0.14) 45%, rgba(56, 189, 248, 0.1) 54%, transparent 76%)";

  return (
    <div
      ref={cardRef}
      onPointerEnter={() => setHovered(true)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`mapp-holo-card ${className}`.trim()}
      data-holo={variant}
      style={{
        position: "relative",
        borderRadius: 22,
        overflow: "hidden",
        border: isGold
          ? "1px solid rgba(253, 224, 71, 0.42)"
          : "1px solid rgba(200, 182, 255, 0.3)",
        boxShadow: isGold
          ? "inset 0 1px 0 rgba(254, 240, 138, 0.48), 0 22px 54px rgba(12, 4, 28, 0.56), 0 0 26px rgba(245, 158, 11, 0.16)"
          : "inset 0 1px 0 rgba(233, 213, 255, 0.36), 0 22px 54px rgba(10, 4, 26, 0.56), 0 0 24px rgba(168, 85, 247, 0.14)",
        transform:
          !prefersReduced && finePointer && hovered
            ? `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : "perspective(1000px) rotateX(0deg) rotateY(0deg)",
        transition: hovered
          ? "transform 0.12s ease-out, border-color 0.2s ease"
          : "transform 0.42s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.2s ease",
        willChange: "transform",
        ...style,
      }}
    >
      {/* Interactive pointer-tracking iridescent foil glare */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 2,
          background: foilGradient,
          opacity: hovered && finePointer ? 1 : 0,
          transition: "opacity 0.24s ease",
          mixBlendMode: "screen",
        }}
      />

      {/* Ambient diagonal sheen (active on touch devices or idle) */}
      <div
        aria-hidden="true"
        className="mapp-holo-ambient"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 1,
          background: ambientSheen,
          opacity: hovered && finePointer ? 0.35 : 0.72,
          transition: "opacity 0.25s ease",
        }}
      />

      <div style={{ position: "relative", zIndex: 3 }}>{children}</div>
    </div>
  );
}
