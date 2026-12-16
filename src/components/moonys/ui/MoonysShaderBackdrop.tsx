"use client";

import { MeshGradient } from "@paper-design/shaders-react";
import { useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { cn } from "./cn";

const LIQUID_VIOLET_COLORS = ["#1e1538", "#2d1c54", "#181030", "#352163"];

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
  opacity = 0.34,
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
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 85% 70% at 18% 12%, rgba(184, 169, 255, 0.14), transparent 64%), radial-gradient(ellipse 75% 65% at 86% 82%, rgba(124, 58, 237, 0.12), transparent 62%)",
        }}
      />

      {webglReady && !prefersReduced ? (
        <div
          className="absolute inset-0"
          style={{ opacity: Math.min(opacity, 0.36), willChange: "transform" }}
        >
          <MeshGradient
            colors={LIQUID_VIOLET_COLORS}
            speed={speed}
            distortion={0.45}
            swirl={0.22}
            minPixelRatio={1}
            maxPixelCount={921600}
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      ) : null}
    </div>
  );
}
