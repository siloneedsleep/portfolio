"use client";

import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import React from "react";
import { useCountUp } from "./useCountUp";

export type StatCardGradient = "mint" | "glass" | "violet" | "gold";

export interface StatCardProps {
  title: string;
  value: number;
  suffix?: string;
  prefix?: string;
  displayOverride?: React.ReactNode;
  change?: string;
  subtext?: string;
  icon: LucideIcon;
  gradient?: StatCardGradient;
  hydrated?: boolean;
  replayKey?: number;
}

/**
 * StatCard — Dashboard V2 frosted glass metric tile with easeOutQuart count-up,
 * specular top gleam, and featured mint-emerald gradient variant.
 */
export function StatCard({
  title,
  value,
  suffix = "",
  prefix = "",
  displayOverride,
  change,
  subtext,
  icon: Icon,
  gradient = "glass",
  hydrated = true,
  replayKey = 0,
}: StatCardProps) {
  const prefersReduced = useReducedMotion();
  const counted = useCountUp(value, {
    durationMs: 850,
    enabled: hydrated && !displayOverride,
    replayKey,
  });

  const isMint = gradient === "mint";
  const isGold = gradient === "gold";
  const isViolet = gradient === "violet";

  const background = isMint
    ? "linear-gradient(145deg, rgba(168, 85, 247, 0.38) 0%, rgba(124, 58, 237, 0.24) 52%, rgba(22, 10, 42, 0.72) 100%)"
    : isGold
      ? "linear-gradient(145deg, rgba(245, 158, 11, 0.24) 0%, rgba(180, 83, 9, 0.14) 55%, rgba(24, 12, 44, 0.68) 100%)"
      : isViolet
        ? "linear-gradient(145deg, rgba(192, 132, 252, 0.3) 0%, rgba(124, 58, 237, 0.2) 55%, rgba(22, 10, 42, 0.68) 100%)"
        : "linear-gradient(155deg, rgba(34, 16, 62, 0.66) 0%, rgba(20, 10, 38, 0.58) 100%)";

  const borderColor = isMint
    ? "rgba(216, 180, 254, 0.42)"
    : isGold
      ? "rgba(253, 230, 138, 0.32)"
      : isViolet
        ? "rgba(216, 180, 254, 0.36)"
        : "rgba(216, 180, 254, 0.18)";

  const cardItemVariants = prefersReduced
    ? undefined
    : {
        hidden: { opacity: 0, y: 6, filter: "blur(8px)" },
        visible: {
          opacity: 1,
          y: 0,
          filter: "blur(0px)",
          transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
        },
      };

  return (
    <motion.article
      variants={cardItemVariants}
      whileHover={prefersReduced ? undefined : { y: -2.5 }}
      transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
      style={{
        position: "relative",
        padding: "18px 18px 16px",
        borderRadius: 20,
        background,
        backdropFilter: "blur(24px) saturate(160%)",
        WebkitBackdropFilter: "blur(24px) saturate(160%)",
        border: `1px solid ${borderColor}`,
        boxShadow: isMint
          ? "inset 0 1px 0 rgba(233, 213, 255, 0.44), 0 18px 42px rgba(12, 4, 28, 0.56)"
          : "inset 0 1px 0 rgba(233, 213, 255, 0.24), 0 18px 42px rgba(10, 4, 24, 0.52)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        gap: 12,
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <span
          style={{
            fontSize: 12.5,
            fontWeight: 500,
            color: isMint ? "#F5F3FF" : "rgba(233, 213, 255, 0.82)",
          }}
        >
          {title}
        </span>
        <span
          style={{
            width: 34,
            height: 34,
            borderRadius: 11,
            display: "grid",
            placeItems: "center",
            background: isMint
              ? "rgba(255, 255, 255, 0.16)"
              : "rgba(168, 85, 247, 0.14)",
            border: "1px solid rgba(216, 180, 254, 0.26)",
            color: isMint ? "#F3E8FF" : isGold ? "#FDE68A" : "#E9D5FF",
            flexShrink: 0,
          }}
        >
          <Icon size={16} strokeWidth={1.65} aria-hidden="true" />
        </span>
      </div>

      <div>
        <div
          className="mapp-mono"
          style={{
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: "-0.02em",
            color: "#FFFFFF",
            lineHeight: 1.2,
          }}
        >
          {displayOverride ? (
            displayOverride
          ) : (
            <>
              {prefix}
              {counted.toLocaleString("vi-VN")}
              {suffix ? (
                <span
                  style={{
                    fontSize: 13,
                    fontWeight: 500,
                    marginLeft: 4,
                    color: isMint ? "#E9D5FF" : "rgba(233, 213, 255, 0.76)",
                  }}
                >
                  {suffix}
                </span>
              ) : null}
            </>
          )}
        </div>

        {(change || subtext) ? (
          <div
            style={{
              marginTop: 7,
              display: "flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
              fontSize: 11.5,
            }}
          >
            {change ? (
              <span
                className="mapp-mono"
                style={{
                  padding: "2px 7px",
                  borderRadius: 999,
                  fontSize: 10.5,
                  fontWeight: 600,
                  background: isMint
                    ? "rgba(233, 213, 255, 0.18)"
                    : "rgba(168, 85, 247, 0.2)",
                  border: isMint
                    ? "1px solid rgba(233, 213, 255, 0.34)"
                    : "1px solid rgba(192, 132, 252, 0.34)",
                  color: isMint ? "#F5F3FF" : "#E9D5FF",
                }}
              >
                {change}
              </span>
            ) : null}
            {subtext ? (
              <span
                style={{
                  color: isMint ? "rgba(243, 232, 255, 0.86)" : "rgba(216, 180, 254, 0.72)",
                }}
              >
                {subtext}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </motion.article>
  );
}
