"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  Compass,
  Disc3,
  Gamepad2,
  Gem,
  Gift,
  Home,
  Radio,
  RefreshCw,
  Shield,
  Sparkles,
  Ticket,
  Trophy,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import {
  EconomyBotBanBanner,
  FullBotBanLockCard,
} from "@/components/moonys/bot-ban-banner";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import type { BotBanInfo } from "@/src/lib/bot-ban";
import type { LiveUserProfile, MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { DiscordActivityArcadeShell } from "./DiscordActivityArcadeShell";
import { MoonysDynamicIsland } from "./MoonysDynamicIsland";
import { MoonysGlassSidebar, type SidebarNavItem } from "./MoonysGlassSidebar";
import { MoonysSpotlightSearch } from "./MoonysSpotlightSearch";
import { NoelSantaHat } from "./NoelSantaHat";
import { NoelToggleButton } from "./NoelToggleButton";
import { SpotlightGlassCard } from "./spotlight-glass-card";

export type NavKey =
  | "home"
  | "games"
  | "tet"
  | "redeem"
  | "pass"
  | "album"
  | "constellation"
  | "jukebox"
  | "monument"
  | "leaderboard"
  | "silo-zone"
  | "profile"
  | "admin";

type DockNavItem = {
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
  items: DockNavItem[];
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
              <li key={item.key} style={{ flex: 1, minWidth: 0 }}>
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
                  <item.icon size={17} strokeWidth={1.5} aria-hidden="true" />
                  <span className="whitespace-nowrap text-[10px] sm:text-[11px] leading-none">
                    {item.short}
                  </span>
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
  initialProfile,
  initialEmbedded = false,
  children,
}: {
  active: NavKey;
  userId: string;
  displayName: string;
  avatarUrl: string;
  roleBadge: {
    tier: MoonysRole;
    label: string;
    tone: RoleBadgeTone;
  };
  isAdmin: boolean;
  botBan?: BotBanInfo | null;
  initialProfile?: LiveUserProfile | null;
  initialEmbedded?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const activity = useDiscordActivity();
  const [mounted, setMounted] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [hydratedBan, setHydratedBan] = useState<BotBanInfo | null | undefined>(botBan);
  const [hydratedProfile, setHydratedProfile] = useState<LiveUserProfile | null>(
    initialProfile ?? null,
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  const isActivityMode = Boolean(initialEmbedded) || (mounted && activity.isEmbedded);

  // Global Cmd+K / Ctrl+K Spotlight Search Palette trigger
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSpotlightOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (initialProfile) {
      setHydratedProfile(initialProfile);
    }
  }, [initialProfile]);

  useEffect(() => {
    const needsBan = botBan === undefined;
    const needsProfile = !initialProfile;
    if (!needsBan && !needsProfile) {
      setHydratedBan(botBan);
      return;
    }

    let cancelled = false;
    fetch("/moonys/api/auth/me", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            botBan?: BotBanInfo | null;
            profile?: LiveUserProfile | null;
          } | null,
        ) => {
          if (cancelled || !data) return;
          if (needsBan) {
            setHydratedBan(data.botBan ?? null);
          }
          if (data.profile) {
            setHydratedProfile(data.profile);
          }
        },
      )
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [botBan, initialProfile]);

  const effectiveBan = botBan !== undefined ? botBan : (hydratedBan ?? null);
  const isOnAdminRoute =
    active === "admin" || Boolean(pathname?.startsWith("/moonys/admin"));
  const showFullBanLock =
    effectiveBan?.scope === "full" && !(isAdmin && isOnAdminRoute);
  const showEconomyBanBanner =
    effectiveBan?.scope === "economy" && !isOnAdminRoute;

  const nowSec = Math.floor(Date.now() / 1000);
  const readyRewardsCount = hydratedProfile
    ? (hydratedProfile.dailyClaimedToday ? 0 : 1) +
      (hydratedProfile.workReadyAtTs <= nowSec ? 1 : 0)
    : 0;

  const sidebarItems: SidebarNavItem[] = [
    {
      key: "home",
      label: "Trang Chủ",
      href: "/moonys",
      icon: Home,
      badgeCount: readyRewardsCount,
    },
    { key: "games", label: "Game Hub", href: "/moonys/games", icon: Gamepad2 },
    { key: "tet", label: "Sự Kiện Tết", href: "/moonys/tet", icon: Sparkles },
    { key: "redeem", label: "Giftcode", href: "/moonys/redeem", icon: Gift },
    {
      key: "pass",
      label: "Season Pass",
      href: "/moonys/pass",
      icon: Ticket,
    },
    {
      key: "album",
      label: "Sổ Thẻ Bài",
      href: "/moonys/album",
      icon: BookOpen,
    },
    {
      key: "constellation",
      label: "Chòm Sao",
      href: "/moonys/constellation",
      icon: Compass,
    },
    {
      key: "jukebox",
      label: "Đĩa Than",
      href: "/moonys/jukebox",
      icon: Disc3,
    },
    {
      key: "monument",
      label: "Tường Danh Vọng",
      href: "/moonys/monument",
      icon: Gem,
    },
    {
      key: "leaderboard",
      label: "Bảng Xếp Hạng",
      href: "/moonys/leaderboard",
      icon: Trophy,
    },
    ...(userId === "914831312295165982"
      ? [
          {
            key: "silo-zone",
            label: "Silo Zone",
            href: "/moonys/silo-zone",
            icon: Radio,
          },
        ]
      : []),
    {
      key: "profile",
      label: "Hồ Sơ",
      href: `/moonys/u/${userId}`,
      icon: UserRound,
    },
    ...(isAdmin
      ? [
          {
            key: "admin",
            label: "Quản Trị",
            href: "/moonys/admin",
            icon: Shield,
          },
        ]
      : []),
  ];

  const dockItems: DockNavItem[] = [
    { key: "home", label: "Trang Chủ", short: "Trang Chủ", href: "/moonys", icon: Home },
    { key: "games", label: "Game Hub", short: "Game", href: "/moonys/games", icon: Gamepad2 },
    { key: "tet", label: "Sự Kiện Tết", short: "Tết", href: "/moonys/tet", icon: Sparkles },
    { key: "redeem", label: "Giftcode", short: "Code", href: "/moonys/redeem", icon: Gift },
    {
      key: "leaderboard",
      label: "Bảng Xếp Hạng",
      short: "BXH",
      href: "/moonys/leaderboard",
      icon: Trophy,
    },
    ...(isAdmin
      ? [
          {
            key: "admin" as const,
            label: "Quản Trị",
            short: "Quản Trị",
            href: "/moonys/admin",
            icon: Shield,
          },
        ]
      : []),
  ];

  async function handleLogout() {
    if (activity.isEmbedded) {
      router.refresh();
      return;
    }
    setSigningOut(true);
    try {
      await fetch("/moonys/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });
      if (typeof window !== "undefined") {
        window.location.assign("/moonys/login");
      } else {
        router.push("/moonys/login");
        router.refresh();
      }
    } finally {
      setSigningOut(false);
    }
  }

  const isGold = roleBadge.tone === "gold";
  const isCyan = roleBadge.tone === "cyan";
  const effectiveBadge = hydratedProfile?.roleBadge ?? roleBadge;
  const resolvedDisplayName =
    hydratedProfile?.displayName || displayName || hydratedProfile?.username || "Thành viên";
  const resolvedAvatarUrl = hydratedProfile?.avatarUrl || avatarUrl;

  if (isActivityMode) {
    return (
      <DiscordActivityArcadeShell
        displayName={resolvedDisplayName}
        avatarUrl={resolvedAvatarUrl}
        isAdmin={isAdmin}
        effectiveBan={effectiveBan}
        profile={hydratedProfile}
      >
        {children}
      </DiscordActivityArcadeShell>
    );
  }

  return (
    <div
      className="mapp-shell"
      data-compact={activity.isEmbedded ? "true" : "false"}
      data-pip={activity.isPip ? "true" : "false"}
    >
      <MoonysGlassSidebar
        user={{
          userId,
          username: hydratedProfile?.username,
          displayName: resolvedDisplayName,
          avatarUrl: resolvedAvatarUrl,
          roleLabel: effectiveBadge.label,
          roleTier: effectiveBadge.tier,
          roleTone: effectiveBadge.tone,
          level: hydratedProfile?.level ?? 1,
          currentXp: hydratedProfile?.xp ?? 0,
          nextLevelXp: hydratedProfile?.xpRequired ?? 155,
          xpPercent: hydratedProfile?.xpProgressPercent ?? 0,
          infiniteExp: hydratedProfile?.infiniteExp ?? false,
        }}
        navItems={sidebarItems}
        activeKey={active}
        pathname={pathname}
        onLogout={handleLogout}
        signingOut={signingOut}
      />

      <main className="mapp-main relative z-10 overflow-x-hidden pb-[calc(7.5rem+env(safe-area-inset-bottom,0px))] md:pb-10">
        <div className="mapp-mobile-topbar">
          <Link
            href="/moonys"
            style={{ display: "inline-flex", alignItems: "center", gap: 10, minWidth: 0 }}
          >
            <span
              className="mapp-brand-avatar xs"
              aria-hidden="true"
              style={{ position: "relative", overflow: "visible" }}
            >
              <NoelSantaHat size={18} style={{ top: -8, right: -6 }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/moonys/moonys-avatar.jpg" alt="" width={30} height={30} />
            </span>
            <strong
              className="mapp-mono"
              style={{ fontSize: 13.5, letterSpacing: "0.18em", color: "#F5F3FF" }}
            >
              MOONYS
            </strong>
          </Link>

          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <NoelToggleButton compact />
            <Link
              href={`/moonys/u/${userId}`}
              style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
              title="Hồ sơ của bạn"
            >
              <span className="mapp-role-pill" data-tone={effectiveBadge.tone}>
                <RoleTierIcon tier={effectiveBadge.tier} size={12} />
                <span>{stripEmoji(effectiveBadge.label)}</span>
              </span>
              <span
                className="mapp-avatar-ring"
                data-gold={isGold || effectiveBadge.tone === "gold" ? "true" : "false"}
                data-cyan={isCyan || effectiveBadge.tone === "cyan" ? "true" : "false"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={resolvedAvatarUrl} alt="" width={28} height={28} />
              </span>
            </Link>
          </div>
        </div>

        <MoonysDynamicIsland
          profile={hydratedProfile}
          onOpenSpotlight={() => setSpotlightOpen(true)}
        />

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

      <FloatingDockNav items={dockItems} active={active} pathname={pathname} />

      <MoonysSpotlightSearch
        open={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        userId={userId}
        isAdmin={isAdmin}
      />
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
      style={{ minHeight: "100vh", backgroundColor: "#030510", padding: 20 }}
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
        <span className="eyebrow" style={{ display: "block" }}>
          DISCORD ACTIVITY
        </span>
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
