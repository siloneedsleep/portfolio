"use client";

import { MeshGradient } from "@paper-design/shaders-react";
import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { cn } from "./cn";

const OBSIDIAN_MIDNIGHT_COLORS = ["#06070B", "#0B0D18", "#141226", "#1E1938"];

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const ctx =
      canvas.getContext("webgl2", { failIfMajorPerformanceCaveat: true }) ||
      canvas.getContext("webgl", { failIfMajorPerformanceCaveat: true });
    return Boolean(ctx);
  } catch {
    return false;
  }
}

export function MoonysShaderBackdrop({
  className,
  speed = 0.14,
  opacity = 0.72,
}: {
  className?: string;
  speed?: number;
  opacity?: number;
}) {
  const prefersReduced = useReducedMotion();
  const [webglReady, setWebglReady] = useState(false);

  useEffect(() => {
    if (prefersReduced) {
      setWebglReady(false);
      return;
    }
    setWebglReady(detectWebGLSupport());
  }, [prefersReduced]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]",
        className,
      )}
    >
      {/* Static obsidian fallback (always mounted beneath WebGL & used when reduced motion or no WebGL) */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 85% 70% at 18% 12%, rgba(30, 25, 56, 0.78), transparent 64%), radial-gradient(ellipse 75% 65% at 86% 82%, rgba(20, 18, 38, 0.72), transparent 62%), linear-gradient(160deg, #06070B 0%, #0B0D18 55%, #111021 100%)",
        }}
      />

      {webglReady && !prefersReduced ? (
        <div
          className="absolute inset-0"
          style={{ opacity, willChange: "transform" }}
        >
          <MeshGradient
            colors={OBSIDIAN_MIDNIGHT_COLORS}
            speed={speed}
            distortion={0.45}
            swirl={0.22}
            minPixelRatio={1}
            maxPixelCount={921600}
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      ) : null}

      {/* Soft obsidian vignette so foreground typography stays crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 100% 90% at 50% 45%, transparent 32%, rgba(6, 7, 11, 0.72) 100%)",
        }}
      />
    </div>
  );
}
