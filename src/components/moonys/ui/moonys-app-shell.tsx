"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Gamepad2,
  Gift,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import {
  EconomyBotBanBanner,
  FullBotBanLockCard,
} from "@/components/moonys/bot-ban-banner";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import type { BotBanInfo } from "@/src/lib/bot-ban";
import type { MoonysRole } from "@/src/lib/moonys-db";
import { SpotlightGlassCard } from "./spotlight-glass-card";

export type NavKey = "home" | "games" | "tet" | "redeem" | "leaderboard" | "admin";

type NavItem = {
  key: NavKey;
  label: string;
  short: string;
  href: string;
  icon: LucideIcon;
};

export function FloatingDockNav({
  items,
  active,
  pathname,
}: {
  items: NavItem[];
  active: NavKey;
  pathname: string | null;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="mapp-floating-dock-wrap">
      <nav className="mapp-floating-dock" aria-label="Thanh điều hướng nhanh Moonys">
        <ul className="mapp-bottom-list">
          {items.map((item) => {
            const isCurrent =
              active === item.key ||
              (item.href !== "/moonys" && Boolean(pathname?.startsWith(item.href)));
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="mapp-bottom-link"
                  aria-current={isCurrent ? "page" : undefined}
                >
                  {isCurrent ? (
                    <motion.span
                      layoutId={prefersReduced ? undefined : "moonys-dock-active"}
                      className="mapp-dock-pill-bg"
                      transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    />
                  ) : null}
                  <item.icon size={18} strokeWidth={1.5} aria-hidden="true" />
                  <span>{item.short}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export function MoonysAppShell({
  active,
  userId,
  displayName,
  avatarUrl,
  roleBadge,
  isAdmin,
  botBan,
  children,
}: {
  active: NavKey;
  userId: string;
  displayName: string;
  avatarUrl: string;
  roleBadge: {
    tier: MoonysRole;
    label: string;
    tone: "gold" | "lavender" | "emerald" | "neutral";
  };
  isAdmin: boolean;
  botBan?: BotBanInfo | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const activity = useDiscordActivity();
  const prefersReduced = useReducedMotion();
  const [collapsed, setCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [hydratedBan, setHydratedBan] = useState<BotBanInfo | null | undefined>(botBan);

  useEffect(() => {
    if (botBan !== undefined) {
      setHydratedBan(botBan);
      return;
    }
    let cancelled = false;
    fetch("/moonys/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { botBan?: BotBanInfo | null } | null) => {
        if (!cancelled && data) {
          setHydratedBan(data.botBan ?? null);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [botBan]);

  const effectiveBan = botBan !== undefined ? botBan : (hydratedBan ?? null);
  const isOnAdminRoute =
    active === "admin" || Boolean(pathname?.startsWith("/moonys/admin"));
  const showFullBanLock =
    effectiveBan?.scope === "full" && !(isAdmin && isOnAdminRoute);
  const showEconomyBanBanner =
    effectiveBan?.scope === "economy" && !isOnAdminRoute;

  const items: NavItem[] = [
    { key: "home", label: "Sảnh Chính", short: "Sảnh", href: "/moonys", icon: Home },
    { key: "games", label: "Kho Trò Chơi", short: "Game", href: "/moonys/games", icon: Gamepad2 },
    { key: "tet", label: "Sự Kiện Tết", short: "Tết", href: "/moonys/tet", icon: Sparkles },
    { key: "redeem", label: "Đổi Giftcode", short: "Code", href: "/moonys/redeem", icon: Gift },
    { key: "leaderboard", label: "Bảng Xếp Hạng", short: "BXH", href: "/moonys/leaderboard", icon: Trophy },
    ...(isAdmin
      ? [{ key: "admin" as const, label: "Quản Trị", short: "Quản Trị", href: "/moonys/admin", icon: Shield }]
      : []),
  ];

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch("/moonys/api/auth/logout", { method: "POST" });
      router.push("/moonys/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const isGold = roleBadge.tone === "gold";

  return (
    <div
      className="mapp-shell"
      data-compact={activity.isEmbedded ? "true" : "false"}
      data-pip={activity.isPip ? "true" : "false"}
    >
      <aside className="mapp-sidebar" data-collapsed={collapsed ? "true" : "false"}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            paddingInline: 4,
          }}
        >
          <Link
            href="/moonys"
            style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}
          >
            <span className="mapp-brand-avatar sm" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/moonys/moonys-avatar.jpg" alt="" width={36} height={36} />
            </span>
            <div className="mapp-hide-collapsed" style={{ minWidth: 0 }}>
              <strong style={{ fontSize: 16, display: "block", letterSpacing: "-0.02em", color: "#EDEDEF" }}>
                Moonys
              </strong>
              <span
                className="mapp-mono"
                style={{
                  fontSize: 10,
                  color: "#8A8F98",
                  letterSpacing: "0.08em",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <span className="mapp-sync-dot" />
                MONGODB LIVE
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="icon-button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          >
            {collapsed ? (
              <PanelLeftOpen size={16} strokeWidth={1.5} />
            ) : (
              <PanelLeftClose size={16} strokeWidth={1.5} />
            )}
          </button>
        </div>

        <nav aria-label="Điều hướng Moonys Mini App" style={{ flex: 1, marginTop: 6 }}>
          <ul className="mapp-nav-list">
            {items.map((item) => {
              const isCurrent =
                active === item.key ||
                (item.href !== "/moonys" && Boolean(pathname?.startsWith(item.href)));
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="mapp-nav-link"
                    aria-current={isCurrent ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                  >
                    {isCurrent ? (
                      <motion.span
                        layoutId={prefersReduced ? undefined : "moonys-sidebar-active"}
                        className="mapp-nav-pill-bg"
                        transition={{ type: "spring", stiffness: 360, damping: 30 }}
                      />
                    ) : null}
                    <item.icon
                      size={17}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      style={{
                        flexShrink: 0,
                        color: isCurrent ? "#B8A9FF" : undefined,
                      }}
                    />
                    <span className="mapp-hide-collapsed">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div
          style={{
            borderTop: "1px solid rgba(255, 255, 255, 0.08)",
            paddingTop: 14,
            display: "grid",
            gap: 10,
          }}
        >
          <Link
            href={`/moonys/u/${userId}`}
            className="mapp-nav-link"
            title="Hồ Sơ Công Khai"
          >
            <UserRound size={17} strokeWidth={1.5} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="mapp-hide-collapsed">Hồ Sơ Cá Nhân</span>
          </Link>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "9px 10px",
              borderRadius: 12,
              background: "#11131A",
              border: "1px solid rgba(255, 255, 255, 0.08)",
              borderTopColor: "rgba(255, 255, 255, 0.16)",
            }}
          >
            <span className="mapp-avatar-ring" data-gold={isGold ? "true" : "false"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatarUrl} alt="" width={32} height={32} />
            </span>
            <div className="mapp-hide-collapsed" style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 600,
                  fontSize: 12.5,
                  color: "#EDEDEF",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {displayName}
              </div>
              <div
                className="mapp-mono"
                style={{
                  fontSize: 10.5,
                  color: isGold ? "#E2C375" : "#8A8F98",
                  fontWeight: 500,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  marginTop: 1,
                }}
              >
                <RoleTierIcon tier={roleBadge.tier} size={11} />
                <span>{stripEmoji(roleBadge.label)}</span>
              </div>
            </div>
            {!activity.isEmbedded ? (
              <button
                type="button"
                className="icon-button mapp-hide-collapsed"
                onClick={handleLogout}
                disabled={signingOut}
                aria-label="Đăng xuất"
                title="Đăng xuất"
              >
                <LogOut size={15} strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
        </div>
      </aside>

      <main className="mapp-main">
        <div className="mapp-mobile-topbar">
          <Link
            href="/moonys"
            style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}
          >
            <span className="mapp-brand-avatar xs" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/moonys/moonys-avatar.jpg" alt="" width={30} height={30} />
            </span>
            <strong style={{ fontSize: 15, letterSpacing: "-0.02em", color: "#EDEDEF" }}>
              Moonys
            </strong>
          </Link>

          <Link
            href={`/moonys/u/${userId}`}
            style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
            title="Hồ sơ của bạn"
          >
            <span className="mapp-role-pill" data-tone={roleBadge.tone}>
              <RoleTierIcon tier={roleBadge.tier} size={12} />
              <span>{stripEmoji(roleBadge.label)}</span>
            </span>
            <span className="mapp-avatar-ring" data-gold={isGold ? "true" : "false"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={avatarUrl} alt="" width={28} height={28} />
            </span>
          </Link>
        </div>
        {showFullBanLock && effectiveBan ? (
          <FullBotBanLockCard ban={effectiveBan} isAdmin={isAdmin} />
        ) : (
          <>
            {showEconomyBanBanner && effectiveBan ? (
              <EconomyBotBanBanner ban={effectiveBan} />
            ) : null}
            {children}
          </>
        )}
      </main>

      <FloatingDockNav items={items} active={active} pathname={pathname} />
    </div>
  );
}

export function ActivityBootScreen({
  error,
  stepLabel,
  onRetry,
}: {
  error?: string | null;
  stepLabel?: string | null;
  onRetry?: (() => void) | null;
}) {
  return (
    <div
      className="login-wrap"
      style={{ minHeight: "100vh", backgroundColor: "#08090D", padding: 20 }}
    >
      <SpotlightGlassCard
        variant={error ? "crimson" : undefined}
        style={{ maxWidth: 448, width: "100%", textAlign: "center", padding: 32 }}
      >
        <span
          className="mapp-brand-avatar lg"
          style={{ display: "flex", marginInline: "auto", marginBottom: 16 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/moonys/moonys-avatar.jpg" alt="Moonys" width={56} height={56} />
        </span>
        <span className="eyebrow" style={{ display: "block" }}>DISCORD ACTIVITY</span>
        <h1 style={{ fontSize: 22, marginTop: 8 }}>
          {error ? "Chưa kết nối được Discord Activity" : "Đang đồng bộ phiên Moonys..."}
        </h1>
        <p className="muted" style={{ marginTop: 10, marginBottom: 0, lineHeight: 1.6 }}>
          {error ||
            stepLabel ||
            "Đang xác thực tài khoản Discord và tải số dư MoonCoin từ cơ sở dữ liệu."}
        </p>
        {error ? (
          <div style={{ marginTop: 20, display: "grid", gap: 10 }}>
            <button
              type="button"
              className="mapp-btn mapp-cta-btn"
              style={{ width: "100%", justifyContent: "center" }}
              onClick={() => {
                if (onRetry) {
                  onRetry();
                } else if (typeof window !== "undefined") {
                  window.location.reload();
                }
              }}
            >
              <RefreshCw size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Thử kết nối lại</span>
            </button>
          </div>
        ) : (
          <div className="loading" style={{ paddingBottom: 0, marginTop: 14 }} />
        )}
      </SpotlightGlassCard>
    </div>
  );
}
