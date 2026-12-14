"use client";

import React from "react";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import { useNoelTheme } from "./NoelThemeProvider";

const BULB_PALETTE = [
  { color: "#fde047", glow: "rgba(253, 224, 71, 0.72)" }, // warm gold
  { color: "#38bdf8", glow: "rgba(56, 189, 248, 0.72)" }, // ice cyan
  { color: "#c8b6ff", glow: "rgba(200, 182, 255, 0.72)" }, // pastel violet
  { color: "#fb7185", glow: "rgba(251, 113, 133, 0.72)" }, // festive crimson
] as const;

const BULB_COUNT = 24;

/**
 * NoelFairyLights — Ultra-slim (24px tall) top-edge decorative fairy lights
 * inspired by joshbetz/christmas-lights, tailored to Moonys Cosmic Glass.
 * Strictly pointer-events-none and GPU-composited opacity/transform pulse.
 */
export function NoelFairyLights() {
  const { noelEnabled, hydrated } = useNoelTheme();
  const { isEmbedded } = useDiscordActivity();

  if (isEmbedded || !hydrated || !noelEnabled) {
    return null;
  }

  return (
    <div
      className="mapp-noel-lights"
      aria-hidden="true"
    >
      <svg
        className="mapp-noel-wire"
        viewBox="0 0 1200 24"
        preserveAspectRatio="none"
        fill="none"
      >
        <path
          d="M0 3 Q 75 13 150 3 T 300 3 T 450 3 T 600 3 T 750 3 T 900 3 T 1050 3 T 1200 3"
          stroke="rgba(203, 213, 225, 0.24)"
          strokeWidth="1.25"
        />
      </svg>

      <ul className="mapp-noel-bulbs">
        {Array.from({ length: BULB_COUNT }, (_, idx) => {
          const tone = BULB_PALETTE[idx % BULB_PALETTE.length];
          const delaySec = ((idx % 4) * 0.65).toFixed(2);
          const durationSec = (2.6 + (idx % 3) * 0.45).toFixed(2);
          return (
            <li
              key={idx}
              className="mapp-noel-bulb-wrap"
              style={
                {
                  "--bulb-color": tone.color,
                  "--bulb-glow": tone.glow,
                  "--bulb-delay": `${delaySec}s`,
                  "--bulb-duration": `${durationSec}s`,
                } as React.CSSProperties
              }
            >
              <span className="mapp-noel-socket" />
              <span className="mapp-noel-bulb" />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
