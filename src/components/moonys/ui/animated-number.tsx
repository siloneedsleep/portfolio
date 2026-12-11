"use client";

import { NumberTicker } from "@/components/nocturne/number-ticker";
import { cn } from "./cn";

export function AnimatedNumber({
  value,
  prefix = "",
  suffix = "",
  className,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  return (
    <NumberTicker
      value={value}
      prefix={prefix}
      suffix={suffix}
      className={cn("mapp-mono", className)}
    />
  );
}
