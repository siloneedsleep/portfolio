"use client";

import React, { useEffect, useState } from "react";
import Snowfall from "react-snowfall";
import { useNoelTheme } from "./NoelThemeProvider";

/**
 * NoelSnowfallOverlay — Fixed full-viewport pointer-events-none snowfall layer (z-[1])
 * strictly behind main /moonys content (z-10), tuned for 60fps Glassy Winter aesthetics
 * on Desktop (55 flakes) and Mobile / Discord Activity viewports (26 flakes).
 */
export function NoelSnowfallOverlay() {
  const { noelEnabled, hydrated } = useNoelTheme();
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const updateViewport = () => {
      setIsNarrow(window.innerWidth < 768);
    };
    updateViewport();
    window.addEventListener("resize", updateViewport, { passive: true });
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  if (!hydrated || !noelEnabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1]"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1,
        pointerEvents: "none",
      }}
    >
      <Snowfall
        snowflakeCount={isNarrow ? 26 : 55}
        color="rgba(235, 244, 255, 0.72)"
        speed={[0.4, 1.4]}
        wind={[-0.3, 0.6]}
        radius={[0.8, 2.8]}
        style={{
          position: "fixed",
          width: "100vw",
          height: "100vh",
          pointerEvents: "none",
        }}
      />
    </div>
  );
}
