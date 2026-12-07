"use client";

import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { useRef, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { cn } from "./cn";

export function Tilt3DCard({
  children,
  maxTilt = 5.5,
  className,
  style,
}: {
  children: ReactNode;
  maxTilt?: number;
  className?: string;
  style?: CSSProperties;
}) {
  const prefersReduced = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const px = useMotionValue(0);
  const py = useMotionValue(0);

  const smoothX = useSpring(px, { stiffness: 260, damping: 24, mass: 0.4 });
  const smoothY = useSpring(py, { stiffness: 260, damping: 24, mass: 0.4 });

  const rotateX = useTransform(smoothY, [-0.5, 0.5], [maxTilt, -maxTilt]);
  const rotateY = useTransform(smoothX, [-0.5, 0.5], [-maxTilt, maxTilt]);

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    if (prefersReduced || event.pointerType !== "mouse") return;
    const node = ref.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    px.set((event.clientX - rect.left) / rect.width - 0.5);
    py.set((event.clientY - rect.top) / rect.height - 0.5);
  }

  function handlePointerLeave() {
    px.set(0);
    py.set(0);
  }

  return (
    <div style={{ perspective: 1100, ...style }} className={cn(className)}>
      <motion.div
        ref={ref}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        style={
          prefersReduced
            ? undefined
            : {
                rotateX,
                rotateY,
                transformStyle: "preserve-3d",
              }
        }
        className="h-full"
      >
        {children}
      </motion.div>
    </div>
  );
}
