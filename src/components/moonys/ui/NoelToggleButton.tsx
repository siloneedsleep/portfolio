"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Snowflake } from "lucide-react";
import React from "react";
import { FloatingTooltip } from "./FloatingTooltip";
import { useNoelTheme } from "./NoelThemeProvider";

export interface NoelToggleButtonProps {
  collapsed?: boolean;
  compact?: boolean;
}

/**
 * NoelToggleButton — Compact frosted glass toggle pill allowing users
 * (especially on older phones) to enable/disable holiday effects in 1 click.
 */
export function NoelToggleButton({
  collapsed = false,
  compact = false,
}: NoelToggleButtonProps) {
  const prefersReduced = useReducedMotion();
  const { noelEnabled, hydrated, toggleNoel } = useNoelTheme();

  const statusText = noelEnabled ? "Bật" : "Tắt";
  const tooltipTitle = `Hiệu ứng Noel: ${statusText}`;
  const tooltipSub = noelEnabled
    ? "Bấm để tắt tuyết rơi & đèn"
    : "Bấm để bật tuyết rơi & đèn";

  if (compact) {
    return (
      <button
        type="button"
        onClick={toggleNoel}
        aria-pressed={noelEnabled}
        aria-label={tooltipTitle}
        title={tooltipTitle}
        style={{
          height: 30,
          paddingInline: 9,
          borderRadius: 999,
          display: "inline-flex",
          alignItems: "center",
          gap: 5,
          fontSize: 11,
          fontWeight: 600,
          background: noelEnabled
            ? "rgba(56, 189, 248, 0.16)"
            : "rgba(255, 255, 255, 0.05)",
          border: noelEnabled
            ? "1px solid rgba(125, 211, 252, 0.4)"
            : "1px solid rgba(255, 255, 255, 0.12)",
          color: noelEnabled ? "#E0F2FE" : "rgba(203, 213, 225, 0.7)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          whiteSpace: "nowrap",
          opacity: hydrated ? 1 : 0.7,
        }}
      >
        <Snowflake size={12.5} strokeWidth={1.6} aria-hidden="true" />
        <span>Noel</span>
      </button>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        justifyContent: collapsed ? "center" : "stretch",
      }}
    >
      <FloatingTooltip
        enabled={collapsed}
        title={tooltipTitle}
        subline={tooltipSub}
        style={{ width: collapsed ? 40 : "100%" }}
      >
        <button
          type="button"
          onClick={toggleNoel}
          aria-pressed={noelEnabled}
          aria-label={tooltipTitle}
          style={{
            width: collapsed ? 40 : "100%",
            height: 34,
            borderRadius: 12,
            paddingInline: collapsed ? 0 : 11,
            display: "flex",
            alignItems: "center",
            justifyContent: collapsed ? "center" : "space-between",
            gap: 8,
            background: noelEnabled
              ? "linear-gradient(135deg, rgba(56, 189, 248, 0.16) 0%, rgba(168, 85, 247, 0.14) 100%)"
              : "rgba(255, 255, 255, 0.04)",
            border: noelEnabled
              ? "1px solid rgba(125, 211, 252, 0.36)"
              : "1px solid rgba(255, 255, 255, 0.1)",
            color: noelEnabled ? "#E0F2FE" : "rgba(226, 232, 240, 0.72)",
            fontSize: 12,
            fontWeight: 500,
            transition: "background-color 0.16s ease, border-color 0.16s ease",
            overflow: "hidden",
            opacity: hydrated ? 1 : 0.7,
          }}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, minWidth: 0 }}>
            <Snowflake
              size={14.5}
              strokeWidth={1.65}
              aria-hidden="true"
              style={{
                flexShrink: 0,
                color: noelEnabled ? "#7DD3FC" : "rgba(203, 213, 225, 0.68)",
              }}
            />
            <AnimatePresence initial={false}>
              {!collapsed ? (
                <motion.span
                  key="noel-label"
                  initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                  transition={{ duration: 0.14 }}
                  style={{ whiteSpace: "nowrap" }}
                >
                  Noel
                </motion.span>
              ) : null}
            </AnimatePresence>
          </span>

          {!collapsed ? (
            <span
              className="mapp-mono"
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: 999,
                background: noelEnabled
                  ? "rgba(56, 189, 248, 0.24)"
                  : "rgba(255, 255, 255, 0.08)",
                border: noelEnabled
                  ? "1px solid rgba(125, 211, 252, 0.4)"
                  : "1px solid rgba(255, 255, 255, 0.12)",
                color: noelEnabled ? "#E0F2FE" : "rgba(203, 213, 225, 0.7)",
                whiteSpace: "nowrap",
              }}
            >
              {statusText}
            </span>
          ) : null}
        </button>
      </FloatingTooltip>
    </div>
  );
}
