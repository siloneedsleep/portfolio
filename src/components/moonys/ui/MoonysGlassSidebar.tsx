"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronRight,
  LogOut,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { FloatingTooltip } from "./FloatingTooltip";
import { LevelProgressWidget } from "./LevelProgressWidget";
import { NoelSantaHat } from "./NoelSantaHat";
import { NoelToggleButton } from "./NoelToggleButton";

const COLLAPSED_WIDTH = 68;
const EXPANDED_WIDTH = 256;
const SNAP_THRESHOLD = 150;
const DRAG_CLICK_THRESHOLD_PX = 5;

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

/**
 * MoonysGlassSidebar — Collapsible + Horizontal Pointer-Draggable + Cmd/Ctrl+B
 * Obsidian/Lavender Frosted Spatial Sidebar (V15 + V3).
 * 100% dynamically bound to the live authenticated Moonys Discord user session.
 */
export function MoonysGlassSidebar({
  user,
  navItems,
  activeKey,
  pathname,
  onLogout,
  signingOut = false,
}: MoonysGlassSidebarProps) {
  const prefersReduced = useReducedMotion();
  const [isExpanded, setIsExpanded] = useState(true);
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [hoveredNavKey, setHoveredNavKey] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    didDrag: boolean;
  } | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatarUrl]);

  useEffect(() => {
    const el = navRef.current;
    if (!el || typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem("moonys_sidebar_nav_scroll_top");
      if (saved !== null) {
        const parsed = Number(saved);
        if (Number.isFinite(parsed) && parsed > 0) {
          el.scrollTop = parsed;
        }
      }
    } catch {
      return;
    }
  }, []);

  // Global Cmd+B / Ctrl+B keyboard toggle
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setDragWidth(null);
        setIsExpanded((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentWidth =
    dragWidth !== null ? dragWidth : isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH;
  const expandRatio = Math.max(
    0,
    Math.min(1, (currentWidth - COLLAPSED_WIDTH) / (EXPANDED_WIDTH - COLLAPSED_WIDTH)),
  );
  const visualExpanded = currentWidth >= SNAP_THRESHOLD;
  const showLabels = currentWidth >= 164;
  const shellRadius = Math.round(34 - expandRatio * 10); // 34px collapsed -> 24px expanded

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStateRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startWidth: isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH,
        didDrag: false,
      };
    },
    [isExpanded],
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    const dx = e.clientX - state.startX;
    if (!state.didDrag && Math.abs(dx) >= DRAG_CLICK_THRESHOLD_PX) {
      state.didDrag = true;
    }
    if (state.didDrag) {
      const nextW = Math.max(
        COLLAPSED_WIDTH,
        Math.min(EXPANDED_WIDTH, Math.round(state.startWidth + dx)),
      );
      setDragWidth(nextW);
    }
  }, []);

  const finishPointer = useCallback((e: React.PointerEvent<HTMLButtonElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragStateRef.current = null;

    if (!state.didDrag) {
      setDragWidth(null);
      setIsExpanded((prev) => !prev);
      return;
    }

    const finalDx = e.clientX - state.startX;
    const finalWidth = Math.max(
      COLLAPSED_WIDTH,
      Math.min(EXPANDED_WIDTH, state.startWidth + finalDx),
    );
    setDragWidth(null);
    setIsExpanded(finalWidth >= SNAP_THRESHOLD);
  }, []);

  const resolvedName =
    (user.displayName || user.globalName || user.username || "Thành viên").trim() ||
    "Thành viên";
  const resolvedRole = stripEmoji(user.roleLabel || "Thành viên") || "Thành viên";
  const monogram = (resolvedName.charAt(0) || "M").toUpperCase();
  const isGold = user.roleTone === "gold";
  const isCyan = user.roleTone === "cyan";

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
      color: "#c084fc",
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
      color: "#facc15",
    },
    {
      key: "space-silo-zone",
      label: user.userId === "914831312295165982" ? "Silo Zone" : "Playground",
      href: user.userId === "914831312295165982" ? "/moonys/silo-zone" : "/moonys/playground",
      color: "#b8a9ff",
    },
    {
      key: "space-profile",
      label: "Hồ Sơ Công Khai",
      href: `/moonys/u/${user.userId}`,
      color: "#22c55e",
    },
  ];

  return (
    <div className="mapp-spatial-sidebar-rail">
      <motion.aside
        aria-label="Thanh điều hướng không gian Moonys"
        className="mapp-spatial-sidebar"
        animate={{
          width: currentWidth,
          borderRadius: shellRadius,
        }}
        transition={
          dragWidth !== null || prefersReduced
            ? { duration: 0 }
            : { type: "spring", stiffness: 410, damping: 36, mass: 0.82 }
        }
        style={{
          position: "relative",
          height: "min(88vh, 680px)",
          display: "flex",
          flexDirection: "column",
          padding: visualExpanded ? "16px 14px" : "16px 10px",
          background:
            "linear-gradient(168deg, rgba(42, 18, 76, 0.68) 0%, rgba(24, 11, 46, 0.62) 56%, rgba(52, 22, 88, 0.72) 100%)",
          backdropFilter: "blur(30px) saturate(170%)",
          WebkitBackdropFilter: "blur(30px) saturate(170%)",
          border: "1px solid rgba(216, 180, 254, 0.24)",
          boxShadow:
            "inset 0 1px 0 rgba(233, 213, 255, 0.34), 0 26px 68px rgba(8, 3, 20, 0.68)",
          userSelect: dragWidth !== null ? "none" : undefined,
        }}
      >
        {/* Floating Right-Edge Resize & Click Toggle Handle */}
        <FloatingTooltip
          enabled
          title={visualExpanded ? "Thu gọn" : "Mở rộng"}
          subline="Click, kéo hoặc ⌘B"
          offset={12}
          style={{
            position: "absolute",
            right: -14,
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 50,
          }}
        >
          <motion.button
            type="button"
            whileHover={prefersReduced ? undefined : { scale: 1.08 }}
            whileTap={prefersReduced ? undefined : { scale: 0.93 }}
            aria-label={visualExpanded ? "Thu gọn thanh bên" : "Mở rộng thanh bên"}
            aria-expanded={visualExpanded}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishPointer}
            onPointerCancel={finishPointer}
            style={{
              width: 28,
              height: 28,
              borderRadius: 999,
              display: "grid",
              placeItems: "center",
              background: "rgba(168, 85, 247, 0.58)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              border: "1px solid rgba(233, 213, 255, 0.46)",
              boxShadow:
                "0 8px 20px rgba(8, 3, 20, 0.5), 0 0 16px rgba(168, 85, 247, 0.48)",
              color: "#FFFFFF",
              padding: 0,
              touchAction: "none",
              cursor: dragWidth !== null ? "ew-resize" : "pointer",
            }}
          >
            <motion.span
              animate={{ rotate: visualExpanded ? 180 : 0 }}
              transition={
                prefersReduced
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 420, damping: 28 }
              }
              style={{ display: "inline-grid", placeItems: "center" }}
            >
              <ChevronRight size={15} strokeWidth={2} aria-hidden="true" />
            </motion.span>
          </motion.button>
        </FloatingTooltip>

        {/* 1. Top Window Chrome Dots + Morphing MOONYS <-> M N Y Wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: visualExpanded ? "space-between" : "center",
            flexDirection: visualExpanded ? "row" : "column",
            gap: visualExpanded ? 10 : 7,
            paddingInline: visualExpanded ? 6 : 0,
            minHeight: 28,
            flexShrink: 0,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
            }}
          >
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: "#ff5f56",
                boxShadow: "0 0 6px rgba(255, 95, 86, 0.45)",
              }}
            />
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: "#ffbd2e",
                boxShadow: "0 0 6px rgba(255, 189, 46, 0.4)",
              }}
            />
            <span
              style={{
                width: 8,
                height: 8,
                borderRadius: 999,
                background: "#27c93f",
                boxShadow: "0 0 6px rgba(39, 201, 63, 0.4)",
              }}
            />
          </div>

          <Link
            href="/moonys"
            aria-label="Trang chủ Moonys"
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
            }}
          >
            <AnimatePresence mode="wait" initial={false}>
              {showLabels ? (
                <motion.span
                  key="moonys-full"
                  className="mapp-mono"
                  initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                  transition={{ duration: 0.16 }}
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.22em",
                    color: "#F5F3FF",
                    textShadow: "0 0 14px rgba(168, 85, 247, 0.65)",
                    whiteSpace: "nowrap",
                  }}
                >
                  MOONYS
                </motion.span>
              ) : (
                <motion.span
                  key="moonys-short"
                  className="mapp-mono"
                  initial={prefersReduced ? false : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                  transition={{ duration: 0.16 }}
                  style={{
                    fontSize: 9.5,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#DDD6FE",
                    textShadow: "0 0 10px rgba(168, 85, 247, 0.6)",
                    whiteSpace: "nowrap",
                  }}
                >
                  M N Y
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
        </div>

        {/* 2. Dynamic Session User Profile Header */}
        <div style={{ marginTop: 14, flexShrink: 0 }}>
          <FloatingTooltip
            enabled={!visualExpanded}
            title={resolvedName}
            subline={resolvedRole}
          >
            <Link
              href={`/moonys/u/${user.userId}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: visualExpanded ? "flex-start" : "center",
                gap: 10,
                padding: visualExpanded ? "9px 10px" : "6px 0",
                borderRadius: 16,
                background: visualExpanded ? "rgba(255, 255, 255, 0.055)" : "transparent",
                border: visualExpanded
                  ? "1px solid rgba(255, 255, 255, 0.12)"
                  : "1px solid transparent",
                transition: "background-color 0.18s ease, border-color 0.18s ease",
                overflow: "hidden",
              }}
            >
              <span
                style={{
                  position: "relative",
                  width: 36,
                  height: 36,
                  borderRadius: 999,
                  padding: 2,
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                  background: isGold
                    ? "linear-gradient(135deg, #fde68a 0%, #d97706 100%)"
                    : isCyan
                      ? "linear-gradient(135deg, #67e8f9 0%, #06b6d4 100%)"
                      : "linear-gradient(135deg, rgba(192, 132, 252, 0.92) 0%, rgba(124, 58, 237, 0.92) 100%)",
                  boxShadow: isGold
                    ? "0 0 14px rgba(245, 158, 11, 0.35)"
                    : isCyan
                      ? "0 0 14px rgba(34, 211, 238, 0.38)"
                      : "0 0 16px rgba(168, 85, 247, 0.46)",
                }}
              >
                <NoelSantaHat size={20} />
                {user.avatarUrl && !avatarFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={user.avatarUrl}
                    alt={resolvedName}
                    width={32}
                    height={32}
                    onError={() => setAvatarFailed(true)}
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 999,
                      objectFit: "cover",
                      display: "block",
                      background: "#0B0D18",
                    }}
                  />
                ) : (
                  <span
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: 999,
                      display: "grid",
                      placeItems: "center",
                      background: "#121528",
                      color: "#F5F3FF",
                      fontSize: 13,
                      fontWeight: 700,
                    }}
                  >
                    {monogram}
                  </span>
                )}
              </span>

              <AnimatePresence initial={false}>
                {showLabels ? (
                  <motion.div
                    key="profile-meta"
                    initial={prefersReduced ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -8 }}
                    transition={{ duration: 0.16 }}
                    style={{ minWidth: 0, flex: 1, overflow: "hidden" }}
                  >
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 600,
                        color: "#F8FAFC",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {resolvedName}
                    </div>
                    <div style={{ marginTop: 3 }}>
                      <span className="mapp-role-pill" data-tone={user.roleTone} style={{ padding: "2px 7px", fontSize: 10 }}>
                        <RoleTierIcon tier={user.roleTier} size={10.5} />
                        <span>{resolvedRole}</span>
                      </span>
                    </div>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </Link>
          </FloatingTooltip>
        </div>

        <nav
          ref={navRef}
          aria-label="Điều hướng chính Moonys"
          data-lenis-prevent
          data-lenis-prevent-wheel
          data-lenis-prevent-touch
          onWheel={(e) => e.stopPropagation()}
          onScroll={(e) => {
            try {
              window.sessionStorage.setItem(
                "moonys_sidebar_nav_scroll_top",
                String(e.currentTarget.scrollTop),
              );
            } catch {
              return;
            }
          }}
          onPointerLeave={() => setHoveredNavKey(null)}
          style={{
            marginTop: 14,
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            overflowX: "hidden",
            overscrollBehavior: "contain",
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <ul
            style={{
              listStyle: "none",
              margin: 0,
              padding: 0,
              display: "grid",
              gap: 4,
            }}
          >
            {navItems.map((item) => {
              const isProfileRoute = item.key === "profile";
              const isCurrent = isProfileRoute
                ? Boolean(pathname?.startsWith(`/moonys/u/${user.userId}`))
                : activeKey === item.key ||
                  (item.href !== "/moonys" && Boolean(pathname?.startsWith(item.href)));
              const isHovered = hoveredNavKey === item.key;
              const badgeCount = item.badgeCount && item.badgeCount > 0 ? item.badgeCount : 0;

              return (
                <li
                  key={item.key}
                  style={{
                    display: "flex",
                    justifyContent: visualExpanded ? "stretch" : "center",
                  }}
                >
                  <FloatingTooltip
                    enabled={!visualExpanded}
                    title={item.label}
                    subline={badgeCount > 0 ? `${badgeCount} phần thưởng sẵn sàng` : undefined}
                    style={{ width: visualExpanded ? "100%" : 44 }}
                  >
                    <Link
                      href={item.href}
                      aria-current={isCurrent ? "page" : undefined}
                      onPointerEnter={() => setHoveredNavKey(item.key)}
                      style={{
                        position: "relative",
                        width: visualExpanded ? "100%" : 44,
                        height: visualExpanded ? 40 : 44,
                        borderRadius: 14,
                        paddingInline: visualExpanded ? 12 : 0,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: visualExpanded ? "flex-start" : "center",
                        gap: 11,
                        color: isCurrent ? "#FFFFFF" : "rgba(226, 232, 240, 0.76)",
                        fontSize: 13,
                        fontWeight: isCurrent ? 600 : 500,
                        transition: "color 0.16s ease",
                        overflow: "hidden",
                      }}
                    >
                      {isHovered && !isCurrent ? (
                        <motion.span
                          layoutId={prefersReduced ? undefined : "moonys-v3-hover-glass"}
                          transition={{ type: "spring", stiffness: 450, damping: 34 }}
                          style={{
                            position: "absolute",
                            inset: 0,
                            borderRadius: 14,
                            background: "rgba(255, 255, 255, 0.08)",
                            zIndex: 0,
                          }}
                        />
                      ) : null}

                      {isCurrent ? (
                        <motion.span
                          layoutId={prefersReduced ? undefined : "moonys-v3-active-glass"}
                          transition={{ type: "spring", stiffness: 390, damping: 32 }}
                          style={{
                            position: "absolute",
                            inset: 0,
                            borderRadius: 14,
                            background:
                              "linear-gradient(135deg, rgba(168, 85, 247, 0.44) 0%, rgba(124, 58, 237, 0.28) 100%)",
                            border: "1px solid rgba(233, 213, 255, 0.34)",
                            boxShadow:
                              "inset 0 1px 0 rgba(243, 232, 255, 0.38), 0 8px 22px rgba(124, 58, 237, 0.34)",
                            zIndex: 0,
                          }}
                        />
                      ) : null}

                      <span
                        style={{
                          position: "relative",
                          zIndex: 1,
                          display: "inline-grid",
                          placeItems: "center",
                          flexShrink: 0,
                        }}
                      >
                        <item.icon
                          size={17.5}
                          strokeWidth={1.65}
                          aria-hidden="true"
                          style={{
                            color: isCurrent ? "#F5D0FE" : undefined,
                          }}
                        />
                        {/* Morphing collapsed 8px notification dot */}
                        {badgeCount > 0 && !showLabels ? (
                          <motion.span
                            layoutId={prefersReduced ? undefined : `moonys-badge-${item.key}`}
                            style={{
                              position: "absolute",
                              top: -3,
                              right: -4,
                              width: 8,
                              height: 8,
                              borderRadius: 999,
                              background: "#34d399",
                              boxShadow: "0 0 8px rgba(52, 211, 153, 0.85)",
                              border: "1.5px solid rgba(18, 20, 42, 0.9)",
                            }}
                          />
                        ) : null}
                      </span>

                      <AnimatePresence initial={false}>
                        {showLabels ? (
                          <motion.span
                            key={`label-${item.key}`}
                            initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                            transition={{ duration: 0.15 }}
                            style={{
                              position: "relative",
                              zIndex: 1,
                              flex: 1,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            }}
                          >
                            {item.label}
                          </motion.span>
                        ) : null}
                      </AnimatePresence>

                      {/* Expanded numeric notification pill */}
                      {badgeCount > 0 && showLabels ? (
                        <motion.span
                          layoutId={prefersReduced ? undefined : `moonys-badge-${item.key}`}
                          className="mapp-mono"
                          style={{
                            position: "relative",
                            zIndex: 1,
                            padding: "1px 7px",
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 700,
                            color: "#ECFDF5",
                            background: "rgba(16, 185, 129, 0.28)",
                            border: "1px solid rgba(52, 211, 153, 0.45)",
                            boxShadow: "0 0 10px rgba(16, 185, 129, 0.3)",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {badgeCount}
                        </motion.span>
                      ) : null}
                    </Link>
                  </FloatingTooltip>
                </li>
              );
            })}
          </ul>

          {/* 4. Quick Spaces / Shortcuts Section (KHU VỰC) */}
          <div
            style={{
              paddingTop: 10,
              borderTop: "1px solid rgba(255, 255, 255, 0.1)",
            }}
          >
            <AnimatePresence initial={false}>
              {showLabels ? (
                <motion.div
                  key="spaces-header"
                  className="mapp-mono"
                  initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                  transition={{ duration: 0.14 }}
                  style={{
                    paddingInline: 10,
                    marginBottom: 6,
                    fontSize: 10,
                    fontWeight: 600,
                    letterSpacing: "0.14em",
                    color: "rgba(203, 213, 225, 0.56)",
                    whiteSpace: "nowrap",
                  }}
                >
                  KHU VỰC
                </motion.div>
              ) : null}
            </AnimatePresence>

            <ul
              style={{
                listStyle: "none",
                margin: 0,
                padding: 0,
                display: "grid",
                gap: 3,
              }}
            >
              {quickSpaces.map((space) => {
                const isActiveSpace =
                  Boolean(pathname?.startsWith(space.href)) ||
                  (space.key === "space-silo-zone" &&
                    (Boolean(pathname?.startsWith("/moonys/playground")) ||
                      Boolean(pathname?.startsWith("/moonys/silo-zone"))));
                return (
                  <li
                    key={space.key}
                    style={{
                      display: "flex",
                      justifyContent: visualExpanded ? "stretch" : "center",
                    }}
                  >
                    <FloatingTooltip
                      enabled={!visualExpanded}
                      title={space.label}
                      style={{ width: visualExpanded ? "100%" : 36 }}
                    >
                      <Link
                        href={space.href}
                        style={{
                          width: visualExpanded ? "100%" : 34,
                          height: visualExpanded ? 32 : 28,
                          paddingInline: visualExpanded ? 12 : 0,
                          borderRadius: 10,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: visualExpanded ? "flex-start" : "center",
                          gap: 10,
                          fontSize: 12.5,
                          fontWeight: 500,
                          color: isActiveSpace ? "#FFFFFF" : "rgba(226, 232, 240, 0.72)",
                          background: isActiveSpace
                            ? "rgba(255, 255, 255, 0.08)"
                            : "transparent",
                          transition: "background-color 0.15s ease, color 0.15s ease",
                          overflow: "hidden",
                        }}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: 999,
                            background: space.color,
                            boxShadow: `0 0 10px ${space.color}`,
                            flexShrink: 0,
                          }}
                        />
                        <AnimatePresence initial={false}>
                          {showLabels ? (
                            <motion.span
                              key={`space-lbl-${space.key}`}
                              initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                              transition={{ duration: 0.14 }}
                              style={{
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {space.label}
                            </motion.span>
                          ) : null}
                        </AnimatePresence>
                      </Link>
                    </FloatingTooltip>
                  </li>
                );
              })}
            </ul>
          </div>
        </nav>

        {/* 5. Footer Morphing Level Progress Widget + Pinned Logout Button */}
        <div
          style={{
            marginTop: 10,
            paddingTop: 10,
            borderTop: "1px solid rgba(255, 255, 255, 0.1)",
            display: "grid",
            gap: 8,
            flexShrink: 0,
          }}
        >
          <LevelProgressWidget
            level={user.level}
            currentXp={user.currentXp}
            nextLevelXp={user.nextLevelXp}
            xpPercent={user.xpPercent}
            infiniteExp={user.infiniteExp}
            collapsed={!showLabels}
          />

          <NoelToggleButton collapsed={!showLabels} />

          <div
            style={{
              display: "flex",
              justifyContent: visualExpanded ? "stretch" : "center",
            }}
          >
            <FloatingTooltip
              enabled={!visualExpanded}
              title="Đăng Xuất"
              style={{ width: visualExpanded ? "100%" : 40 }}
            >
              <button
                type="button"
                onClick={onLogout}
                disabled={signingOut}
                aria-label="Đăng Xuất"
                style={{
                  width: visualExpanded ? "100%" : 40,
                  height: 36,
                  borderRadius: 12,
                  paddingInline: visualExpanded ? 12 : 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: visualExpanded ? "flex-start" : "center",
                  gap: 10,
                  background: "rgba(255, 255, 255, 0.04)",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  color: "rgba(248, 250, 252, 0.8)",
                  fontSize: 12.5,
                  fontWeight: 500,
                  transition: "background-color 0.16s ease, border-color 0.16s ease",
                  overflow: "hidden",
                }}
              >
                <LogOut size={15.5} strokeWidth={1.65} aria-hidden="true" style={{ flexShrink: 0 }} />
                <AnimatePresence initial={false}>
                  {showLabels ? (
                    <motion.span
                      key="logout-lbl"
                      initial={prefersReduced ? false : { opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                      transition={{ duration: 0.14 }}
                      style={{ whiteSpace: "nowrap" }}
                    >
                      {signingOut ? "Đang đăng xuất..." : "Đăng Xuất"}
                    </motion.span>
                  ) : null}
                </AnimatePresence>
              </button>
            </FloatingTooltip>
          </div>
        </div>
      </motion.aside>
    </div>
  );
}
