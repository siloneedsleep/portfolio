"use client";

import React from "react";
import { useNoelTheme } from "./NoelThemeProvider";

/**
 * NoelSantaHat — Crisp tilted SVG Santa hat perched on the top-right corner
 * of the Moonys brand avatar when Noel decoration mode is enabled.
 */
export function NoelSantaHat({
  size = 22,
  style,
}: {
  size?: number;
  style?: React.CSSProperties;
}) {
  const { noelEnabled, hydrated } = useNoelTheme();

  if (!hydrated || !noelEnabled) {
    return null;
  }

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      style={{
        position: "absolute",
        top: -9,
        right: -7,
        transform: "rotate(18deg)",
        pointerEvents: "none",
        zIndex: 6,
        filter: "drop-shadow(0 3px 6px rgba(0, 0, 0, 0.5))",
        ...style,
      }}
    >
      <defs>
        <linearGradient id="mny-santa-red" x1="4" y1="6" x2="26" y2="24" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="55%" stopColor="#e11d48" />
          <stop offset="100%" stopColor="#9f1239" />
        </linearGradient>
      </defs>
      {/* Main crimson curved hat body */}
      <path
        d="M5 22 C 8 10, 18 6, 26 11 C 22 14, 21 17, 23 22 Z"
        fill="url(#mny-santa-red)"
        stroke="rgba(255, 255, 255, 0.28)"
        strokeWidth="0.9"
      />
      {/* Fluffy white brim */}
      <rect
        x="3.5"
        y="20.2"
        width="21.5"
        height="5.2"
        rx="2.6"
        fill="#f8fafc"
        stroke="rgba(200, 182, 255, 0.45)"
        strokeWidth="0.8"
      />
      {/* Fluffy pom-pom tip */}
      <circle
        cx="26.5"
        cy="12"
        r="3.2"
        fill="#f8fafc"
        stroke="rgba(200, 182, 255, 0.45)"
        strokeWidth="0.8"
      />
    </svg>
  );
}
