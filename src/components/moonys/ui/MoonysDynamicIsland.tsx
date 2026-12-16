"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck2,
  Coins,
  Infinity as InfinityIcon,
  Layers,
  Search,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";

export interface MoonysDynamicIslandProps {
  profile: LiveUserProfile | null;
  onOpenSpotlight: () => void;
}

const CLOSE_GRACE_DELAY_MS = 55;

const IDLE_WIDTH = 178;
const IDLE_HEIGHT = 38;
const EXPANDED_WIDTH = 390;
const EXPANDED_HEIGHT = 176;

const EXPAND_SPRING = {
  type: "spring" as const,
  stiffness: 400,
  damping: 22,
  mass: 0.85,
};

const COLLAPSE_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 26,
  mass: 0.78,
};

export function MoonysDynamicIsland({
  profile,
  onOpenSpotlight,
}: MoonysDynamicIslandProps) {
  const prefersReduced = useReducedMotion();
  const [expanded, setExpanded] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [spotlightHovered, setSpotlightHovered] = useState(false);
  const [spotlightPos, setSpotlightPos] = useState<{ x: number; y: number }>({
    x: 195,
    y: 44,
  });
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
    setSpotlightHovered(true);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || prefersReduced || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setSpotlightPos({
      x: Math.round(e.clientX - rect.left),
      y: Math.round(e.clientY - rect.top),
    });
  };

  const handlePointerLeave = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") return;
    setSpotlightHovered(false);
    scheduleClose();
  };

  const handleTapToggle = () => {
    cancelCloseTimer();
    setExpanded((prev) => !prev);
  };

  const priorityNotice = profile?.inDebt
    ? {
        dotColor: "#f43f5e",
        text: "Đang khóa nợ — Điểm danh hoặc đổi mã để gỡ khóa",
        href: "/moonys",
      }
    : profile && !profile.dailyClaimedToday
      ? {
          dotColor: "#f59e0b",
          text: "Chưa điểm danh hôm nay — Nhận thưởng ngay",
          href: "/moonys",
        }
      : {
          dotColor: "#34d399",
          text: "Sảnh UNO & Kho Trò Chơi đang mở trực tuyến",
          href: "/moonys/games/uno",
        };

  const displayName =
    (profile?.displayName || profile?.username || "Thành viên").trim() || "Thành viên";
  const monogram = (displayName.charAt(0) || "M").toUpperCase();
  const roleText = profile ? stripEmoji(profile.roleBadge.label) : "";

  const activeSpring = prefersReduced
    ? { duration: 0.12 }
    : expanded
      ? EXPAND_SPRING
      : COLLAPSE_SPRING;

  return (
    <div
      className="pointer-events-none sticky top-7 z-30 mb-4 w-full"
      style={{ height: IDLE_HEIGHT, marginTop: 4 }}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 flex justify-center px-2">
        <motion.div
          ref={containerRef}
          onPointerEnter={handlePointerEnter}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          whileTap={prefersReduced ? undefined : { scale: 0.975 }}
          initial={false}
          animate={{
            width: expanded ? EXPANDED_WIDTH : IDLE_WIDTH,
            height: expanded ? EXPANDED_HEIGHT : IDLE_HEIGHT,
            borderRadius: expanded ? 20 : 19,
          }}
          transition={activeSpring}
          className="pointer-events-auto relative isolate origin-top overflow-hidden"
          style={{
            maxWidth: "92vw",
            transformOrigin: "top center",
            isolation: "isolate",
            transform: "translateZ(0)",
            WebkitMaskImage: "-webkit-radial-gradient(white, black)",
            background: "rgba(10, 10, 16, 0.9)",
            backdropFilter: "blur(24px) saturate(140%)",
            WebkitBackdropFilter: "blur(24px) saturate(140%)",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderTopColor: "rgba(255, 255, 255, 0.14)",
            boxShadow: expanded
              ? "0 24px 64px rgba(0, 0, 0, 0.72)"
              : "0 10px 28px rgba(0, 0, 0, 0.56)",
            willChange: "width, height",
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-0 transition-opacity duration-200"
            style={{
              opacity: expanded && spotlightHovered && !prefersReduced ? 1 : 0,
              background: `radial-gradient(240px circle at ${spotlightPos.x}px ${spotlightPos.y}px, rgba(184, 169, 255, 0.12), transparent 68%)`,
            }}
          />

          <AnimatePresence initial={false}>
            {!expanded ? (
              <motion.div
                key="island-idle"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -3 }}
                transition={{
                  duration: prefersReduced ? 0.1 : 0.14,
                  delay: expanded ? 0 : 0.04,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0 z-10 flex items-center justify-center gap-2 px-3"
              >
                <button
                  type="button"
                  onPointerUp={handleTapToggle}
                  aria-expanded={false}
                  aria-label="Mở rộng thanh trạng thái Moonys Hub"
                  className="flex min-w-0 items-center gap-2 border-0 bg-transparent p-0 text-left text-xs text-zinc-100"
                >
                  <motion.span
                    aria-hidden="true"
                    animate={
                      prefersReduced
                        ? undefined
                        : { scale: [1, 1.24, 1], opacity: [0.76, 1, 0.76] }
                    }
                    transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{
                      background: priorityNotice.dotColor,
                      boxShadow: `0 0 6px ${priorityNotice.dotColor}`,
                    }}
                  />
                  <span className="whitespace-nowrap font-medium tracking-tight text-zinc-100">
                    Moonys Hub
                  </span>
                </button>

                <span className="h-3.5 w-px shrink-0 bg-white/[0.1]" aria-hidden="true" />

                <button
                  type="button"
                  onClick={onOpenSpotlight}
                  aria-label="Mở tìm kiếm nhanh Spotlight (Cmd+K)"
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[11px] font-medium text-zinc-300 transition-colors hover:bg-white/[0.08] hover:text-white"
                >
                  <Search size={10.5} strokeWidth={1.7} aria-hidden="true" />
                  <kbd className="mapp-mono text-[10px]">⌘K</kbd>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="island-expanded"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                transition={{
                  duration: prefersReduced ? 0.1 : 0.18,
                  delay: expanded ? 0.04 : 0,
                  ease: [0.16, 1, 0.3, 1],
                }}
                className="absolute inset-0 z-10 flex flex-col justify-between p-3.5"
                style={{ width: EXPANDED_WIDTH, maxWidth: "92vw" }}
              >
                <div className="flex items-center justify-between gap-2.5 border-b border-white/[0.06] pb-3">
                  <Link
                    href={profile ? `/moonys/u/${profile.userId}` : "/moonys"}
                    onClick={() => setExpanded(false)}
                    className="group flex min-w-0 items-center gap-2.5"
                  >
                    <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/[0.1] bg-[#12121b]">
                      {profile?.avatarUrl && !avatarFailed ? (
                        <img
                          src={profile.avatarUrl}
                          alt={displayName}
                          width={36}
                          height={36}
                          onError={() => setAvatarFailed(true)}
                          className="block h-full w-full object-cover"
                        />
                      ) : (
                        <span className="grid h-full w-full place-items-center text-xs font-semibold text-zinc-200">
                          {monogram}
                        </span>
                      )}
                    </span>

                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-zinc-100 transition-colors group-hover:text-white">
                        {displayName}
                      </div>
                      {profile ? (
                        <div className="mapp-mono mt-0.5 flex items-center gap-1.5 text-[10px] tracking-wide text-zinc-400">
                          <RoleTierIcon tier={profile.roleBadge.tier} size={10} />
                          <span className="truncate uppercase">{roleText}</span>
                          <span className="text-zinc-600">•</span>
                          <span>LV.{profile.infiniteExp ? "∞" : profile.level}</span>
                        </div>
                      ) : (
                        <span className="text-[10.5px] text-zinc-500">Đang đồng bộ phiên...</span>
                      )}
                    </div>
                  </Link>

                  {profile ? (
                    <div className="shrink-0 text-right">
                      {profile.inDebt ? (
                        <span className="mapp-mono inline-flex items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-[11px] font-medium text-rose-300">
                          <AlertTriangle size={11} strokeWidth={1.7} aria-hidden="true" />
                          <span>-{profile.debtAmount.toLocaleString("vi-VN")} MC</span>
                        </span>
                      ) : profile.infiniteBalance ? (
                        <span className="mapp-mono inline-flex items-center gap-1 rounded-md border border-[#E5C158]/30 bg-[#E5C158]/10 px-2 py-1 text-[11px] font-medium text-[#E5C158]">
                          <InfinityIcon size={12.5} strokeWidth={1.8} aria-hidden="true" />
                          <span>Vô hạn</span>
                        </span>
                      ) : (
                        <span className="mapp-mono inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-zinc-200">
                          <Coins size={11.5} strokeWidth={1.6} className="text-zinc-400" aria-hidden="true" />
                          <span>{profile.wallet.toLocaleString("vi-VN")} MC</span>
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>

                <Link
                  href={priorityNotice.href}
                  onClick={() => setExpanded(false)}
                  className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.025] px-2.5 py-1.5 text-[11.5px] text-zinc-300 transition-colors hover:border-white/[0.12] hover:bg-white/[0.05] hover:text-white"
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: priorityNotice.dotColor }}
                  />
                  <span className="min-w-0 flex-1 truncate">{priorityNotice.text}</span>
                  <ArrowUpRight size={12} strokeWidth={1.6} className="shrink-0 text-zinc-500" aria-hidden="true" />
                </Link>

                <div className="grid grid-cols-3 gap-1.5">
                  <Link
                    href="/moonys"
                    onClick={() => setExpanded(false)}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-white"
                  >
                    <CalendarCheck2 size={12} strokeWidth={1.7} className="shrink-0 text-zinc-400" aria-hidden="true" />
                    <span className="whitespace-nowrap">Điểm danh</span>
                  </Link>

                  <Link
                    href="/moonys/games/uno"
                    onClick={() => setExpanded(false)}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:border-white/[0.14] hover:bg-white/[0.07] hover:text-white"
                  >
                    <Layers size={12} strokeWidth={1.7} className="shrink-0 text-zinc-400" aria-hidden="true" />
                    <span className="whitespace-nowrap">Sảnh UNO</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      cancelCloseTimer();
                      setExpanded(false);
                      onOpenSpotlight();
                    }}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.06] px-2 py-1.5 text-[11px] font-medium text-zinc-100 transition-colors hover:border-white/[0.18] hover:bg-white/[0.1] hover:text-white"
                  >
                    <Search size={12} strokeWidth={1.7} className="shrink-0 text-zinc-300" aria-hidden="true" />
                    <span className="whitespace-nowrap">Tìm ⌘K</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}
