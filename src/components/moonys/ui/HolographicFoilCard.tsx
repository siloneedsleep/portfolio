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
        rx: Number(((0.5 - py) * 4.5).toFixed(2)),
        ry: Number(((px - 0.5) * 5.5).toFixed(2)),
      });
    },
    [finePointer, prefersReduced],
  );

  const handlePointerLeave = useCallback(() => {
    setHovered(false);
    setTilt({ rx: 0, ry: 0 });
  }, []);

  const isGold = variant === "royal-gold";

  const foilGradient = isGold
    ? `radial-gradient(circle at ${glare.mx}% ${glare.my}%, rgba(229, 193, 88, 0.24) 0%, rgba(229, 193, 88, 0.1) 30%, transparent 66%)`
    : `radial-gradient(circle at ${glare.mx}% ${glare.my}%, rgba(184, 169, 255, 0.22) 0%, rgba(148, 163, 184, 0.08) 34%, transparent 66%)`;

  const ambientSheen = isGold
    ? "linear-gradient(125deg, transparent 24%, rgba(229, 193, 88, 0.09) 48%, transparent 74%)"
    : "linear-gradient(125deg, transparent 24%, rgba(255, 255, 255, 0.05) 48%, transparent 74%)";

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
        borderRadius: 16,
        overflow: "hidden",
        border: isGold
          ? "1px solid rgba(229, 193, 88, 0.28)"
          : "1px solid rgba(255, 255, 255, 0.08)",
        borderTopColor: isGold
          ? "rgba(229, 193, 88, 0.42)"
          : "rgba(255, 255, 255, 0.14)",
        boxShadow: isGold
          ? "0 20px 50px rgba(0, 0, 0, 0.55)"
          : "0 20px 50px rgba(0, 0, 0, 0.5)",
        transform:
          !prefersReduced && finePointer && hovered
            ? `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`
            : "perspective(1000px) rotateX(0deg) rotateY(0deg)",
        transition: hovered
          ? "transform 0.12s ease-out"
          : "transform 0.36s cubic-bezier(0.16, 1, 0.3, 1)",
        willChange: "transform",
        ...style,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[2] transition-opacity duration-200"
        style={{
          background: foilGradient,
          opacity: hovered && finePointer ? 1 : 0,
          mixBlendMode: "screen",
        }}
      />

      <div
        aria-hidden="true"
        className="mapp-holo-ambient pointer-events-none absolute inset-0 z-[1] transition-opacity duration-200"
        style={{
          background: ambientSheen,
          opacity: hovered && finePointer ? 0.3 : 0.65,
        }}
      />

      <div style={{ position: "relative", zIndex: 3 }}>{children}</div>
    </div>
  );
}
