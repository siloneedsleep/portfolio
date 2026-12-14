"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  CalendarCheck2,
  Coins,
  Gamepad2,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import type { LiveUserProfile } from "@/src/lib/moonys-db";

export interface MoonysDynamicIslandProps {
  profile: LiveUserProfile | null;
  onOpenSpotlight: () => void;
}

type IslandBanner = {
  id: string;
  dotColor: string;
  label: string;
  href?: string;
  icon: React.ReactNode;
};

/**
 * MoonysDynamicIsland — Floating macOS/iOS-style frosted obsidian status pill
 * positioned just below NoelFairyLights (z-30) with smooth spring expand/collapse.
 */
export function MoonysDynamicIsland({
  profile,
  onOpenSpotlight,
}: MoonysDynamicIslandProps) {
  const prefersReduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);

  const banners = useMemo<IslandBanner[]>(() => {
    const list: IslandBanner[] = [];

    if (profile?.inDebt) {
      list.push({
        id: "debt",
        dotColor: "#f43f5e",
        label: "Đang khóa nợ — Bấm xem cách gỡ khóa",
        href: "/moonys",
        icon: <AlertTriangle size={13} strokeWidth={1.7} className="text-rose-300 shrink-0" aria-hidden="true" />,
      });
    }

    if (profile && !profile.dailyClaimedToday) {
      list.push({
        id: "daily",
        dotColor: "#f59e0b",
        label: "Chưa điểm danh hôm nay — Nhận ngay",
        href: "/moonys",
        icon: <CalendarCheck2 size={13} strokeWidth={1.7} className="text-amber-300 shrink-0" aria-hidden="true" />,
      });
    }

    list.push({
      id: "uno",
      dotColor: "#a855f7",
      label: "Sảnh UNO đang mở — Vào bàn ngay",
      href: "/moonys/games/uno",
      icon: <Gamepad2 size={13} strokeWidth={1.7} className="text-purple-300 shrink-0" aria-hidden="true" />,
    });

    if (profile) {
      const balText = profile.infiniteBalance
        ? "∞ Vô hạn"
        : `${profile.wallet.toLocaleString("vi-VN")} MC`;
      const lvText = profile.infiniteExp ? "Cấp ∞" : `Cấp ${profile.level}`;
      list.push({
        id: "summary",
        dotColor: "#34d399",
        label: `${balText} · ${lvText}`,
        href: "/moonys",
        icon: <Coins size={13} strokeWidth={1.7} className="text-emerald-300 shrink-0" aria-hidden="true" />,
      });
    }

    return list;
  }, [profile]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % banners.length);
    }, 5200);
    return () => window.clearInterval(id);
  }, [banners.length]);

  const currentBanner = banners[activeIdx % Math.max(1, banners.length)] ?? {
    id: "idle",
    dotColor: "#34d399",
    label: "Moonys Hub",
    icon: <Sparkles size={13} strokeWidth={1.7} className="text-purple-300 shrink-0" aria-hidden="true" />,
  };

  const priorityDot = profile?.inDebt
    ? "#f43f5e"
    : profile && !profile.dailyClaimedToday
      ? "#f59e0b"
      : "#34d399";

  return (
    <div
      className="pointer-events-none sticky top-7 z-30 mb-4 flex justify-center px-2"
      style={{ marginTop: 4 }}
    >
      <motion.div
        layout={!prefersReduced}
        transition={
          prefersReduced
            ? { duration: 0.1 }
            : { type: "spring", stiffness: 420, damping: 32 }
        }
        onMouseEnter={() => setExpanded(true)}
        onMouseLeave={() => setExpanded(false)}
        className="pointer-events-auto flex max-w-[92vw] items-center gap-2 rounded-full border border-white/15 px-3 py-1.5 shadow-2xl backdrop-blur-xl"
        style={{
          background: "rgba(16, 11, 32, 0.8)",
          boxShadow:
            "inset 0 1px 0 rgba(233, 213, 255, 0.2), 0 12px 32px rgba(6, 2, 18, 0.55)",
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-w-0 items-center gap-2 border-0 bg-transparent p-0 text-left text-xs text-white"
        >
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full"
            style={{
              background: expanded ? currentBanner.dotColor : priorityDot,
              boxShadow: `0 0 8px ${expanded ? currentBanner.dotColor : priorityDot}`,
            }}
          />

          <AnimatePresence mode="wait" initial={false}>
            {!expanded ? (
              <motion.span
                key="island-compact"
                initial={prefersReduced ? false : { opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{ duration: 0.16 }}
                className="whitespace-nowrap font-semibold tracking-tight text-purple-50"
              >
                Moonys Hub
              </motion.span>
            ) : currentBanner.href ? (
              <motion.span
                key={`island-${currentBanner.id}`}
                initial={prefersReduced ? false : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className="inline-flex min-w-0 items-center gap-1.5"
              >
                {currentBanner.icon}
                <Link
                  href={currentBanner.href}
                  onClick={(e) => e.stopPropagation()}
                  className="truncate font-medium text-purple-50 hover:text-white"
                >
                  {currentBanner.label}
                </Link>
              </motion.span>
            ) : (
              <motion.span
                key="island-fallback"
                initial={prefersReduced ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="truncate font-medium text-purple-50"
              >
                {currentBanner.label}
              </motion.span>
            )}
          </AnimatePresence>
        </button>

        <span className="h-3.5 w-px shrink-0 bg-white/15" aria-hidden="true" />

        <button
          type="button"
          onClick={onOpenSpotlight}
          aria-label="Mở tìm kiếm nhanh Spotlight (Cmd+K)"
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-purple-300/20 bg-purple-500/15 px-2 py-0.5 text-[11px] font-medium text-purple-100 transition hover:bg-purple-500/25"
        >
          <Search size={11} strokeWidth={1.7} aria-hidden="true" />
          <kbd className="mapp-mono text-[10px]">⌘K</kbd>
        </button>
      </motion.div>
    </div>
  );
}
