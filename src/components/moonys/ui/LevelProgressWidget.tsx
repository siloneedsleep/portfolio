"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Infinity as InfinityIcon, Sparkles } from "lucide-react";
import React from "react";
import { FloatingTooltip } from "./FloatingTooltip";

export interface LevelProgressWidgetProps {
  level: number;
  currentXp: number;
  nextLevelXp: number;
  xpPercent: number;
  infiniteExp?: boolean;
  collapsed: boolean;
}

/**
 * LevelProgressWidget — Bound to the logged-in user's live Level & XP %.
 * Expanded: Frosted glass sub-card with glowing violet-to-pink linear bar.
 * Collapsed: Morphs smoothly into a centered 34x34 circular SVG progress ring with tooltip.
 */
export function LevelProgressWidget({
  level,
  currentXp,
  nextLevelXp,
  xpPercent,
  infiniteExp = false,
  collapsed,
}: LevelProgressWidgetProps) {
  const prefersReduced = useReducedMotion();
  const safeLevel = Number.isFinite(level) && level > 0 ? Math.trunc(level) : 1;
  const safeCurrentXp = Number.isFinite(currentXp) && currentXp >= 0 ? Math.trunc(currentXp) : 0;
  const safeNextXp =
    Number.isFinite(nextLevelXp) && nextLevelXp > 0 ? Math.trunc(nextLevelXp) : 155;
  const computedPct = infiniteExp
    ? 100
    : Number.isFinite(xpPercent)
      ? Math.max(0, Math.min(100, Math.round(xpPercent)))
      : Math.max(0, Math.min(100, Math.round((safeCurrentXp / safeNextXp) * 100)));

  const ringSize = 34;
  const strokeWidth = 3;
  const radius = (ringSize - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (computedPct / 100) * circumference;

  const levelText = infiniteExp ? "Cấp ∞" : `Cấp ${safeLevel}`;
  const xpSubline = infiniteExp
    ? "EXP Vô hạn · 100%"
    : `${safeCurrentXp.toLocaleString("vi-VN")} / ${safeNextXp.toLocaleString("vi-VN")} XP`;

  return (
    <div style={{ width: "100%", display: "flex", justifyContent: "center" }}>
      <AnimatePresence mode="wait" initial={false}>
        {collapsed ? (
          <motion.div
            key="ring"
            initial={prefersReduced ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          >
            <FloatingTooltip
              enabled
              title={`${levelText} · ${computedPct}%`}
              subline={xpSubline}
            >
              <div
                aria-label={`${levelText}, ${computedPct}% tiến độ`}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 999,
                  display: "grid",
                  placeItems: "center",
                  background: "rgba(255, 255, 255, 0.05)",
                  border: "1px solid rgba(255, 255, 255, 0.12)",
                  position: "relative",
                }}
              >
                <svg
                  width={ringSize}
                  height={ringSize}
                  viewBox={`0 0 ${ringSize} ${ringSize}`}
                  style={{ transform: "rotate(-90deg)" }}
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="mny-sidebar-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#7c3aed" />
                      <stop offset="55%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#e879f9" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={radius}
                    fill="none"
                    stroke="rgba(192, 132, 252, 0.2)"
                    strokeWidth={strokeWidth}
                  />
                  <motion.circle
                    cx={ringSize / 2}
                    cy={ringSize / 2}
                    r={radius}
                    fill="none"
                    stroke="url(#mny-sidebar-ring-grad)"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    initial={prefersReduced ? false : { strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: dashOffset }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    style={{ filter: "drop-shadow(0 0 6px rgba(168, 85, 247, 0.78))" }}
                  />
                </svg>
                <span
                  className="mapp-mono"
                  style={{
                    position: "absolute",
                    fontSize: 9.5,
                    fontWeight: 700,
                    color: "#F3E8FF",
                    letterSpacing: "-0.02em",
                  }}
                >
                  {infiniteExp ? "∞" : safeLevel}
                </span>
              </div>
            </FloatingTooltip>
          </motion.div>
        ) : (
          <motion.div
            key="card"
            initial={prefersReduced ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            style={{
              width: "100%",
              padding: "10px 12px",
              borderRadius: 14,
              background: "rgba(124, 58, 237, 0.14)",
              border: "1px solid rgba(216, 180, 254, 0.24)",
              boxShadow: "inset 0 1px 0 rgba(233, 213, 255, 0.2)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                whiteSpace: "nowrap",
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontSize: 12,
                  fontWeight: 600,
                  color: "#F4F4F8",
                }}
              >
                <Sparkles
                  size={12.5}
                  strokeWidth={1.6}
                  aria-hidden="true"
                  style={{ color: "#C084FC", flexShrink: 0 }}
                />
                {infiniteExp ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <span>Cấp</span>
                    <InfinityIcon size={13} strokeWidth={1.7} aria-label="Vô cực" />
                  </span>
                ) : (
                  <span>Cấp {safeLevel}</span>
                )}
              </span>
              <span
                className="mapp-mono"
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: "#E9D5FF",
                }}
              >
                {computedPct}%
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Tiến độ cấp độ"
              aria-valuenow={computedPct}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                marginTop: 7,
                height: 7,
                borderRadius: 999,
                background: "rgba(192, 132, 252, 0.18)",
                overflow: "hidden",
              }}
            >
              <motion.div
                initial={prefersReduced ? false : { width: 0 }}
                animate={{ width: `${computedPct}%` }}
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  height: "100%",
                  borderRadius: 999,
                  background: "linear-gradient(90deg, #7c3aed 0%, #a855f7 52%, #e879f9 100%)",
                  boxShadow: "0 0 12px rgba(168, 85, 247, 0.75)",
                }}
              />
            </div>

            <div
              className="mapp-mono"
              style={{
                marginTop: 6,
                fontSize: 10.5,
                color: "rgba(226, 232, 240, 0.68)",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {xpSubline}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
