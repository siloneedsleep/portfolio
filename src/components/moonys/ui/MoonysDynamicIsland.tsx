"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  CalendarCheck2,
  Coins,
  Infinity as InfinityIcon,
  Layers,
  Search,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";

export interface MoonysDynamicIslandProps {
  profile: LiveUserProfile | null;
  onOpenSpotlight: () => void;
}

const CLOSE_GRACE_DELAY_MS = 220;

const ORGANIC_SPRING = {
  type: "spring" as const,
  stiffness: 360,
  damping: 28,
  mass: 0.75,
};

/**
 * MoonysDynamicIsland — Organic iOS/macOS-style hover-to-expand Dynamic Island pill.
 * Morphs width, height, border-radius (9999px -> 26px), and ambient violet-cyan glow
 * with a 220ms hover-leave grace delay on desktop and tap + outside-click / Esc on touch.
 */
export function MoonysDynamicIsland({
  profile,
  onOpenSpotlight,
}: MoonysDynamicIslandProps) {
  const prefersReduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.avatarUrl]);

  const cancelCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    cancelCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setExpanded(false);
      closeTimerRef.current = null;
    }, CLOSE_GRACE_DELAY_MS);
  }, [cancelCloseTimer]);

  useEffect(() => {
    return () => cancelCloseTimer();
  }, [cancelCloseTimer]);

  // Close cleanly on outside tap/click or Escape key
  useEffect(() => {
    if (!expanded) return;

    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        cancelCloseTimer();
        setExpanded(false);
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        cancelCloseTimer();
        setExpanded(false);
      }
    };

    document.addEventListener("pointerdown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [expanded, cancelCloseTimer]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    cancelCloseTimer();
    setExpanded(true);
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    scheduleClose();
  };

  const handleTapToggle = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === "mouse") {
      cancelCloseTimer();
      setExpanded((prev) => !prev);
      return;
    }
    cancelCloseTimer();
    setExpanded((prev) => !prev);
  };

  const priorityNotice = profile?.inDebt
    ? {
        dotColor: "#f43f5e",
        text: "Đang khóa nợ — Điểm danh hoặc đổi mã để gỡ khóa",
        href: "/moonys",
        tone: "danger" as const,
      }
    : profile && !profile.dailyClaimedToday
      ? {
          dotColor: "#f59e0b",
          text: "Chưa điểm danh hôm nay — Nhận thưởng ngay",
          href: "/moonys",
          tone: "warn" as const,
        }
      : {
          dotColor: "#34d399",
          text: "Sảnh UNO & Kho Trò Chơi đang mở trực tuyến",
          href: "/moonys/games/uno",
          tone: "normal" as const,
        };

  const displayName =
    (profile?.displayName || profile?.username || "Thành viên").trim() || "Thành viên";
  const monogram = (displayName.charAt(0) || "M").toUpperCase();

  return (
    <div
      className="pointer-events-none sticky top-7 z-30 mb-4 flex justify-center px-2"
      style={{ marginTop: 4 }}
    >
      <motion.div
        ref={containerRef}
        layout={!prefersReduced}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        animate={{
          borderRadius: expanded ? 26 : 9999,
          boxShadow: expanded
            ? "inset 0 1px 0 rgba(233, 213, 255, 0.28), 0 22px 54px rgba(6, 2, 18, 0.72), 0 0 28px rgba(168, 85, 247, 0.24), 0 0 18px rgba(56, 189, 248, 0.14)"
            : "inset 0 1px 0 rgba(233, 213, 255, 0.2), 0 10px 28px rgba(6, 2, 18, 0.55)",
        }}
        transition={prefersReduced ? { duration: 0.12 } : ORGANIC_SPRING}
        className={`pointer-events-auto overflow-hidden border border-white/15 backdrop-blur-xl ${
          expanded ? "w-[min(92vw,380px)]" : "max-w-[92vw]"
        }`}
        style={{
          background: expanded
            ? "linear-gradient(155deg, rgba(24, 12, 46, 0.9) 0%, rgba(15, 9, 32, 0.88) 100%)"
            : "rgba(16, 11, 32, 0.82)",
        }}
      >
        <AnimatePresence mode="wait" initial={false}>
          {!expanded ? (
            /* ==================== COMPACT IDLE PILL ==================== */
            <motion.div
              key="island-idle"
              initial={prefersReduced ? false : { opacity: 0, filter: "blur(4px)", scale: 0.96 }}
              animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)", scale: 0.96 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-2 px-3 py-1.5"
            >
              <button
                type="button"
                onPointerUp={handleTapToggle}
                aria-expanded={false}
                aria-label="Mở rộng thanh trạng thái Moonys Hub"
                className="flex min-w-0 items-center gap-2 border-0 bg-transparent p-0 text-left text-xs text-white"
              >
                <motion.span
                  aria-hidden="true"
                  animate={
                    prefersReduced
                      ? undefined
                      : { scale: [1, 1.28, 1], opacity: [0.78, 1, 0.78] }
                  }
                  transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    background: priorityNotice.dotColor,
                    boxShadow: `0 0 8px ${priorityNotice.dotColor}`,
                  }}
                />
                <span className="whitespace-nowrap font-semibold tracking-tight text-purple-50">
                  Moonys Hub
                </span>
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
          ) : (
            /* ==================== EXPANDED ORGANIC ISLAND ==================== */
            <motion.div
              key="island-expanded"
              initial={prefersReduced ? false : { opacity: 0, filter: "blur(6px)", scale: 0.96 }}
              animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, filter: "blur(4px)", scale: 0.97 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="grid gap-3 p-3.5"
            >
              {/* Top Row: Live Session User + Role Pill + Live Balance */}
              <div className="flex items-center justify-between gap-2.5">
                <Link
                  href={profile ? `/moonys/u/${profile.userId}` : "/moonys"}
                  onClick={() => setExpanded(false)}
                  className="flex min-w-0 items-center gap-2.5"
                >
                  <span
                    className="mapp-avatar-ring shrink-0"
                    data-gold={profile?.roleBadge.tone === "gold" ? "true" : "false"}
                    data-cyan={profile?.roleBadge.tone === "cyan" ? "true" : "false"}
                  >
                    {profile?.avatarUrl && !avatarFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.avatarUrl}
                        alt={displayName}
                        width={34}
                        height={34}
                        onError={() => setAvatarFailed(true)}
                        style={{ width: 34, height: 34 }}
                      />
                    ) : (
                      <span className="grid h-[34px] w-[34px] place-items-center rounded-full bg-[#1a0d30] text-xs font-bold text-white">
                        {monogram}
                      </span>
                    )}
                  </span>

                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">
                      {displayName}
                    </div>
                    {profile ? (
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span
                          className="mapp-role-pill"
                          data-tone={profile.roleBadge.tone}
                          style={{ padding: "1px 6px", fontSize: 10 }}
                        >
                          <RoleTierIcon tier={profile.roleBadge.tier} size={10} />
                          <span>{stripEmoji(profile.roleBadge.label)}</span>
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10.5px] text-purple-200/70">Đang đồng bộ phiên...</span>
                    )}
                  </div>
                </Link>

                {/* Live Balance / Debt Pill */}
                {profile ? (
                  <div className="shrink-0 text-right">
                    {profile.inDebt ? (
                      <span className="badge badge-bad" style={{ fontSize: 10.5, padding: "3px 8px" }}>
                        <AlertTriangle size={11} strokeWidth={1.7} aria-hidden="true" />
                        <span className="mapp-mono">
                          -{profile.debtAmount.toLocaleString("vi-VN")} MC
                        </span>
                      </span>
                    ) : profile.infiniteBalance ? (
                      <span
                        className="mapp-mono inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200"
                      >
                        <InfinityIcon size={13} strokeWidth={1.8} aria-hidden="true" />
                        <span>Vô hạn</span>
                      </span>
                    ) : (
                      <span className="mapp-mono inline-flex items-center gap-1 rounded-full border border-purple-300/25 bg-purple-500/15 px-2.5 py-1 text-[11px] font-semibold text-purple-100">
                        <Coins size={11.5} strokeWidth={1.6} className="text-purple-300" aria-hidden="true" />
                        <span>{profile.wallet.toLocaleString("vi-VN")} MC</span>
                      </span>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Priority Live Status Banner */}
              <Link
                href={priorityNotice.href}
                onClick={() => setExpanded(false)}
                className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-2 text-[11.5px] text-purple-50 transition hover:bg-white/[0.09]"
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{
                    background: priorityNotice.dotColor,
                    boxShadow: `0 0 8px ${priorityNotice.dotColor}`,
                  }}
                />
                <span className="min-w-0 flex-1 truncate">{priorityNotice.text}</span>
                <Sparkles size={12} strokeWidth={1.6} className="shrink-0 text-purple-300" aria-hidden="true" />
              </Link>

              {/* 3 Tactile Quick Action Glass Pills */}
              <div className="grid grid-cols-3 gap-1.5">
                <Link
                  href="/moonys"
                  onClick={() => setExpanded(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-2 py-2 text-[11px] font-medium text-purple-50 transition hover:border-purple-300/35 hover:bg-purple-500/20"
                >
                  <CalendarCheck2 size={12.5} strokeWidth={1.7} className="shrink-0 text-purple-200" aria-hidden="true" />
                  <span className="whitespace-nowrap">Điểm danh</span>
                </Link>

                <Link
                  href="/moonys/games/uno"
                  onClick={() => setExpanded(false)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.06] px-2 py-2 text-[11px] font-medium text-purple-50 transition hover:border-purple-300/35 hover:bg-purple-500/20"
                >
                  <Layers size={12.5} strokeWidth={1.7} className="shrink-0 text-rose-300" aria-hidden="true" />
                  <span className="whitespace-nowrap">Sảnh UNO</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    cancelCloseTimer();
                    setExpanded(false);
                    onOpenSpotlight();
                  }}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-purple-300/25 bg-purple-500/20 px-2 py-2 text-[11px] font-medium text-white transition hover:bg-purple-500/35"
                >
                  <Search size={12.5} strokeWidth={1.7} className="shrink-0 text-purple-200" aria-hidden="true" />
                  <span className="whitespace-nowrap">Tìm ⌘K</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
