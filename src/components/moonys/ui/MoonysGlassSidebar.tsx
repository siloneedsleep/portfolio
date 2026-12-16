"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Snowflake,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { stripEmoji } from "@/components/nocturne";
import type { MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { FloatingTooltip } from "./FloatingTooltip";
import { NoelSantaHat } from "./NoelSantaHat";
import { useNoelTheme } from "./NoelThemeProvider";

const COLLAPSED_WIDTH = 64;
const EXPANDED_WIDTH = 248;

export interface SidebarNavItem {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  badgeCount?: number;
}

export interface SidebarSpaceLink {
  key: string;
  label: string;
  href: string;
  color: string;
}

export interface SidebarSessionUser {
  userId: string;
  username?: string;
  globalName?: string | null;
  displayName: string;
  avatarUrl?: string | null;
  roleLabel: string;
  roleTier: MoonysRole;
  roleTone: RoleBadgeTone;
  level: number;
  currentXp: number;
  nextLevelXp: number;
  xpPercent: number;
  infiniteExp?: boolean;
}

export interface MoonysGlassSidebarProps {
  user: SidebarSessionUser;
  navItems: SidebarNavItem[];
  activeKey: string;
  pathname: string | null;
  onLogout: () => void;
  signingOut?: boolean;
}

export function MoonysGlassSidebar({
  user,
  navItems,
  activeKey,
  pathname,
  onLogout,
  signingOut = false,
}: MoonysGlassSidebarProps) {
  const prefersReduced = useReducedMotion();
  const { noelEnabled, hydrated: noelHydrated, toggleNoel } = useNoelTheme();
  const [isExpanded, setIsExpanded] = useState(true);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatarUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setIsExpanded((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const resolvedName =
    (user.displayName || user.globalName || user.username || "Thành viên").trim() ||
    "Thành viên";
  const resolvedRole = stripEmoji(user.roleLabel || "Thành viên") || "Thành viên";
  const monogram = (resolvedName.charAt(0) || "M").toUpperCase();
  const safeLevel = Number.isFinite(user.level) && user.level > 0 ? Math.trunc(user.level) : 1;
  const safeCurrentXp =
    Number.isFinite(user.currentXp) && user.currentXp >= 0 ? Math.trunc(user.currentXp) : 0;
  const safeNextXp =
    Number.isFinite(user.nextLevelXp) && user.nextLevelXp > 0
      ? Math.trunc(user.nextLevelXp)
      : 155;
  const xpPct = user.infiniteExp
    ? 100
    : Number.isFinite(user.xpPercent)
      ? Math.max(0, Math.min(100, Math.round(user.xpPercent)))
      : Math.max(0, Math.min(100, Math.round((safeCurrentXp / safeNextXp) * 100)));

  const levelBadgeText = user.infiniteExp ? "LV.∞" : `LV.${safeLevel}`;
  const xpReadout = user.infiniteExp
    ? "∞ XP · 100%"
    : `${safeCurrentXp.toLocaleString("vi-VN")}/${safeNextXp.toLocaleString("vi-VN")} · ${xpPct}%`;

  const ringSize = 28;
  const ringStroke = 2.5;
  const ringRadius = (ringSize - ringStroke * 2) / 2;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (xpPct / 100) * ringCircumference;

  const quickSpaces: SidebarSpaceLink[] = [
    {
      key: "space-uno",
      label: "UNO Cổ Điển",
      href: "/moonys/games/uno",
      color: "#f43f5e",
    },
    {
      key: "space-pass",
      label: "Season Pass",
      href: "/moonys/pass",
      color: "#38bdf8",
    },
    {
      key: "space-album",
      label: "Sổ Thẻ Bài",
      href: "/moonys/album",
      color: "#f472b6",
    },
    {
      key: "space-constellation",
      label: "Chòm Sao",
      href: "/moonys/constellation",
      color: "#b8a9ff",
    },
    {
      key: "space-jukebox",
      label: "Đĩa Than",
      href: "/moonys/jukebox",
      color: "#38bdf8",
    },
    {
      key: "space-monument",
      label: "Tường Danh Vọng",
      href: "/moonys/monument",
      color: "#e5c158",
    },
    {
      key: "space-profile",
      label: "Hồ Sơ Công Khai",
      href: `/moonys/u/${user.userId}`,
      color: "#34d399",
    },
  ];

  const isGold = user.roleTone === "gold";
  const isCyan = user.roleTone === "cyan";

  return (
    <div className="mapp-spatial-sidebar-rail">
      <motion.aside
        aria-label="Thanh điều hướng Moonys"
        className="mapp-spatial-sidebar flex h-dvh flex-col overflow-hidden border-r border-white/[0.06] bg-[#08080c]"
        animate={{ width: isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH }}
        transition={
          prefersReduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 420, damping: 36, mass: 0.8 }
        }
      >
        <div
          className={`flex h-12 shrink-0 items-center border-b border-white/[0.06] ${
            isExpanded ? "justify-between px-3.5" : "justify-center px-2"
          }`}
        >
          {isExpanded ? (
            <Link
              href="/moonys"
              aria-label="Trang chủ Moonys"
              className="flex min-w-0 items-center gap-2 text-zinc-100 transition-opacity hover:opacity-90"
            >
              <span
                aria-hidden="true"
                className="h-2 w-2 shrink-0 rounded-full bg-emerald-400"
                style={{ boxShadow: "0 0 8px rgba(52, 211, 153, 0.55)" }}
              />
              <span className="mapp-mono truncate text-[12px] font-semibold tracking-[0.2em] text-zinc-100">
                MOONYS
              </span>
            </Link>
          ) : null}

          <FloatingTooltip
            enabled
            title={isExpanded ? "Thu gọn" : "Mở rộng"}
            subline="⌘B / Ctrl+B"
            offset={10}
          >
            <button
              type="button"
              onClick={() => setIsExpanded((prev) => !prev)}
              aria-label={isExpanded ? "Thu gọn thanh bên" : "Mở rộng thanh bên"}
              aria-expanded={isExpanded}
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-transparent text-zinc-400 transition-colors hover:border-white/[0.08] hover:bg-white/[0.05] hover:text-zinc-100 active:scale-[0.96]"
            >
              {isExpanded ? (
                <PanelLeftClose size={15} strokeWidth={1.65} aria-hidden="true" />
              ) : (
                <PanelLeftOpen size={15} strokeWidth={1.65} aria-hidden="true" />
              )}
            </button>
          </FloatingTooltip>
        </div>

        <div className="shrink-0 border-b border-white/[0.06]">
          <FloatingTooltip
            enabled={!isExpanded}
            title={resolvedName}
            subline={`${resolvedRole} · ${levelBadgeText}`}
          >
            <Link
              href={`/moonys/u/${user.userId}`}
              className={`flex items-center transition-colors hover:bg-white/[0.03] ${
                isExpanded ? "gap-2.5 px-3.5 py-2.5" : "justify-center px-2 py-2.5"
              }`}
            >
              <span
                className="relative grid h-8 w-8 shrink-0 place-items-center overflow-visible rounded-lg border bg-[#0d0d14]"
                style={{
                  borderColor: isGold
                    ? "rgba(229, 193, 88, 0.4)"
                    : isCyan
                      ? "rgba(56, 189, 248, 0.35)"
                      : "rgba(255, 255, 255, 0.1)",
                }}
              >
                <NoelSantaHat size={18} />
                {user.avatarUrl && !avatarFailed ? (
                  <img
                    src={user.avatarUrl}
                    alt={resolvedName}
                    width={30}
                    height={30}
                    onError={() => setAvatarFailed(true)}
                    className="block h-full w-full rounded-[7px] object-cover"
                  />
                ) : (
                  <span className="text-xs font-semibold text-zinc-200">{monogram}</span>
                )}
              </span>

              <AnimatePresence initial={false}>
                {isExpanded ? (
                  <motion.div
                    key="rail-user-meta"
                    initial={prefersReduced ? false : { opacity: 0, x: -4 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -4 }}
                    transition={{ duration: 0.14 }}
                    className="min-w-0 flex-1 overflow-hidden"
                  >
                    <div className="truncate text-[13px] font-medium leading-tight text-zinc-100">
                      {resolvedName}
                    </div>
                    <div className="mapp-mono mt-0.5 flex items-center gap-1 truncate text-[10px] font-medium tracking-wide text-zinc-400">
                      <span
                        className="truncate uppercase"
                        style={{
                          color: isGold ? "#E5C158" : isCyan ? "#7DD3FC" : "#A1A1AA",
                        }}
                      >
                        {resolvedRole}
                      </span>
                      <span className="text-zinc-600">•</span>
                      <span className="shrink-0 text-zinc-400">{levelBadgeText}</span>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </Link>
          </FloatingTooltip>
        </div>

        <nav
          aria-label="Điều hướng chính Moonys"
          data-lenis-prevent
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overflow-x-hidden overscroll-contain px-2 py-2.5"
        >
          <ul className="m-0 grid list-none gap-0.5 p-0">
            {navItems.map((item) => {
              const isProfileRoute = item.key === "profile";
              const isCurrent = isProfileRoute
                ? Boolean(pathname?.startsWith(`/moonys/u/${user.userId}`))
                : activeKey === item.key ||
                  (item.href !== "/moonys" && Boolean(pathname?.startsWith(item.href)));
              const badgeCount = item.badgeCount && item.badgeCount > 0 ? item.badgeCount : 0;

              return (
                <li
                  key={item.key}
                  className={isExpanded ? "w-full" : "flex justify-center"}
                >
                  <FloatingTooltip
                    enabled={!isExpanded}
                    title={item.label}
                    subline={badgeCount > 0 ? `${badgeCount} phần thưởng sẵn sàng` : undefined}
                    style={{ width: isExpanded ? "100%" : 40 }}
                  >
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      className={`group relative flex h-9 items-center overflow-hidden rounded-lg transition-colors duration-150 ${
                        isExpanded ? "w-full gap-2.5 px-2.5" : "w-10 justify-center px-0"
                      } ${
                        isCurrent
                          ? "text-zinc-50"
                          : "text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-100"
                      }`}
                    >
                      {isCurrent ? (
                        <motion.span
                          layoutId={prefersReduced ? undefined : "moonys-rail-active-bg"}
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          className="pointer-events-none absolute inset-0 rounded-lg bg-white/[0.06]"
                        />
                      ) : null}

                      {isCurrent ? (
                        <motion.span
                          layoutId={prefersReduced ? undefined : "moonys-rail-active-bar"}
                          transition={{ type: "spring", stiffness: 420, damping: 34 }}
                          className="pointer-events-none absolute left-0 top-1.5 bottom-1.5 w-[2px] rounded-r-full bg-[#B8A9FF]"
                        />
                      ) : null}

                      <span className="relative z-10 inline-grid shrink-0 place-items-center">
                        <item.icon
                          size={16}
                          strokeWidth={1.65}
                          aria-hidden="true"
                          className={
                            isCurrent
                              ? "text-[#B8A9FF]"
                              : "text-zinc-400 transition-colors group-hover:text-zinc-200"
                          }
                        />
                        {badgeCount > 0 && !isExpanded ? (
                          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full border border-[#08080c] bg-emerald-400" />
                        ) : null}
                      </span>

                      {isExpanded ? (
                        <span className="relative z-10 flex-1 truncate text-[13px] font-medium">
                          {item.label}
                        </span>
                      ) : null}

                      {badgeCount > 0 && isExpanded ? (
                        <span className="mapp-mono relative z-10 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          {badgeCount}
                        </span>
                      ) : null}
                    </Link>
                  </FloatingTooltip>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-white/[0.06] pt-2.5">
            {isExpanded ? (
              <div className="mapp-mono mb-1.5 px-2.5 text-[10px] font-medium uppercase tracking-[0.14em] text-zinc-500">
                KHU VỰC
              </div>
            ) : null}

            <ul className="m-0 grid list-none gap-0.5 p-0">
              {quickSpaces.map((space) => {
                const isActiveSpace = Boolean(pathname?.startsWith(space.href));
                return (
                  <li
                    key={space.key}
                    className={isExpanded ? "w-full" : "flex justify-center"}
                  >
                    <FloatingTooltip
                      enabled={!isExpanded}
                      title={space.label}
                      style={{ width: isExpanded ? "100%" : 36 }}
                    >
                      <Link
                        href={space.href}
                        className={`flex h-8 items-center rounded-lg transition-colors duration-150 ${
                          isExpanded ? "w-full gap-2.5 px-2.5" : "w-9 justify-center px-0"
                        } ${
                          isActiveSpace
                            ? "bg-white/[0.05] text-zinc-100"
                            : "text-zinc-400 hover:bg-white/[0.03] hover:text-zinc-200"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: space.color }}
                        />
                        {isExpanded ? (
                          <span className="truncate text-[12.5px] font-medium">
                            {space.label}
                          </span>
                        ) : null}
                      </Link>
                    </FloatingTooltip>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        <div className="shrink-0 border-t border-white/[0.06] bg-[#0b0b11] px-2.5 py-2.5">
          {isExpanded ? (
            <div className="mb-2.5 px-1">
              <div className="mapp-mono mb-1.5 flex items-center justify-between gap-2 text-[10.5px] text-zinc-400">
                <span className="font-semibold text-zinc-200">{levelBadgeText}</span>
                <span className="truncate tabular-nums text-zinc-400">{xpReadout}</span>
              </div>
              <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]">
                <motion.div
                  className="h-full rounded-full bg-[#B8A9FF]"
                  initial={prefersReduced ? false : { width: 0 }}
                  animate={{ width: `${xpPct}%` }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>
          ) : (
            <div className="mb-2 flex justify-center">
              <FloatingTooltip
                enabled
                title={`${levelBadgeText} · ${xpPct}%`}
                subline={xpReadout}
              >
                <div
                  aria-label={`${levelBadgeText}, ${xpPct}% tiến độ`}
                  className="relative grid h-8 w-8 place-items-center"
                >
                  <svg
                    width={ringSize}
                    height={ringSize}
                    viewBox={`0 0 ${ringSize} ${ringSize}`}
                    style={{ transform: "rotate(-90deg)" }}
                    aria-hidden="true"
                  >
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke="rgba(255, 255, 255, 0.08)"
                      strokeWidth={ringStroke}
                    />
                    <circle
                      cx={ringSize / 2}
                      cy={ringSize / 2}
                      r={ringRadius}
                      fill="none"
                      stroke="#B8A9FF"
                      strokeWidth={ringStroke}
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                  <span className="mapp-mono absolute text-[8.5px] font-semibold text-zinc-200">
                    {user.infiniteExp ? "∞" : safeLevel}
                  </span>
                </div>
              </FloatingTooltip>
            </div>
          )}

          {isExpanded ? (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={toggleNoel}
                aria-pressed={noelEnabled}
                aria-label={`Hiệu ứng Noel: ${noelEnabled ? "Bật" : "Tắt"}`}
                className={`flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2 text-[11.5px] font-medium transition-colors active:scale-[0.98] ${
                  noelEnabled
                    ? "border-[#B8A9FF]/30 bg-[#B8A9FF]/10 text-zinc-100 hover:bg-[#B8A9FF]/15"
                    : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                }`}
                style={{ opacity: noelHydrated ? 1 : 0.7 }}
              >
                <Snowflake
                  size={13}
                  strokeWidth={1.65}
                  aria-hidden="true"
                  className={noelEnabled ? "text-[#B8A9FF]" : "text-zinc-500"}
                />
                <span>Noel</span>
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${
                    noelEnabled ? "bg-emerald-400" : "bg-zinc-600"
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={onLogout}
                disabled={signingOut}
                aria-label="Đăng Xuất"
                className="flex h-8 items-center justify-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.02] px-2 text-[11.5px] font-medium text-zinc-300 transition-colors hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-200 active:scale-[0.98] disabled:opacity-50"
              >
                <LogOut size={13} strokeWidth={1.65} aria-hidden="true" />
                <span className="truncate">{signingOut ? "Đang ra..." : "Đăng Xuất"}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-1.5">
              <FloatingTooltip
                enabled
                title={`Hiệu ứng Noel: ${noelEnabled ? "Bật" : "Tắt"}`}
              >
                <button
                  type="button"
                  onClick={toggleNoel}
                  aria-pressed={noelEnabled}
                  aria-label={`Hiệu ứng Noel: ${noelEnabled ? "Bật" : "Tắt"}`}
                  className={`grid h-8 w-8 place-items-center rounded-lg border transition-colors active:scale-[0.96] ${
                    noelEnabled
                      ? "border-[#B8A9FF]/30 bg-[#B8A9FF]/10 text-[#B8A9FF]"
                      : "border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200"
                  }`}
                  style={{ opacity: noelHydrated ? 1 : 0.7 }}
                >
                  <Snowflake size={14} strokeWidth={1.65} aria-hidden="true" />
                </button>
              </FloatingTooltip>

              <FloatingTooltip enabled title="Đăng Xuất">
                <button
                  type="button"
                  onClick={onLogout}
                  disabled={signingOut}
                  aria-label="Đăng Xuất"
                  className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.02] text-zinc-400 transition-colors hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-200 active:scale-[0.96] disabled:opacity-50"
                >
                  <LogOut size={14} strokeWidth={1.65} aria-hidden="true" />
                </button>
              </FloatingTooltip>
            </div>
          )}
        </div>
      </motion.aside>
    </div>
  );
}
