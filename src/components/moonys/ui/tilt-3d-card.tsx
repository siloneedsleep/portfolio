"use client";

import type { CSSProperties, ReactNode } from "react";
import { cn } from "./cn";

export function Tilt3DCard({
  children,
  className,
  style,
}: {
  children: ReactNode;
  maxTilt?: number;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <div style={style} className={cn("h-full", className)}>
      {children}
    </div>
  );
}
