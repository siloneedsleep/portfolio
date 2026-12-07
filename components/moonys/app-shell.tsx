"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Gamepad2,
  Gift,
  Home,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Shield,
  Trophy,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { useDiscordActivity } from "./discord-activity-provider";
import type { MoonysRole } from "@/src/lib/moonys-db";

export type NavKey = "home" | "games" | "redeem" | "leaderboard" | "admin";

export function MoonysAppShell({
  active,
  userId,
  displayName,
  avatarUrl,
  roleBadge,
  isAdmin,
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
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const activity = useDiscordActivity();
  const [collapsed, setCollapsed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const items = [
    { key: "home" as const, label: "Trang Chủ", short: "Hồ Sơ", href: "/moonys", icon: Home },
    { key: "games" as const, label: "Sảnh Game", short: "Game", href: "/moonys/games", icon: Gamepad2 },
    { key: "redeem" as const, label: "Nhập Giftcode", short: "Giftcode", href: "/moonys/redeem", icon: Gift },
    { key: "leaderboard" as const, label: "Bảng Xếp Hạng", short: "BXH", href: "/moonys/leaderboard", icon: Trophy },
    ...(isAdmin
      ? [{ key: "admin" as const, label: "Quản Trị", short: "Admin", href: "/moonys/admin", icon: Shield }]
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

  return (
    <div
      className="mapp-shell"
      data-compact={activity.isEmbedded ? "true" : "false"}
    >
      <aside className="mapp-sidebar" data-collapsed={collapsed ? "true" : "false"}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, paddingInline: 6 }}>
          <Link href="/moonys" style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
            <span className="brandmark small" aria-hidden="true">
              ✦
            </span>
            <div className="mapp-hide-collapsed" style={{ minWidth: 0 }}>
              <strong style={{ fontSize: 17, display: "block" }}>Moonys Hub</strong>
              <span style={{ fontSize: 10, color: "#9c98b8", letterSpacing: "0.08em" }}>
                MINI APP & WEB
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="icon-button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
          >
            {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
        </div>

        <nav aria-label="Điều hướng Moonys Mini App" style={{ flex: 1 }}>
          <ul className="mapp-nav-list">
            {items.map((item) => {
              const isCurrent =
                active === item.key ||
                (item.href !== "/moonys" && pathname?.startsWith(item.href));
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className="mapp-nav-link"
                    aria-current={isCurrent ? "page" : undefined}
                    title={collapsed ? item.label : undefined}
                  >
                    <item.icon size={18} aria-hidden="true" style={{ flexShrink: 0 }} />
                    <span className="mapp-hide-collapsed">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div
          style={{
            borderTop: "1px solid rgba(200, 182, 255, 0.12)",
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
            <UserRound size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span className="mapp-hide-collapsed">Hồ Sơ Công Khai</span>
          </Link>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "6px 8px",
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={avatarUrl}
              alt=""
              width={34}
              height={34}
              className={`mapp-avatar ${roleBadge.tone === "gold" ? "mapp-avatar-gold" : ""}`}
            />
            <div className="mapp-hide-collapsed" style={{ minWidth: 0, flex: 1 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 12,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {displayName}
              </div>
              <div style={{ fontSize: 10, color: "#b6aed4" }}>{roleBadge.label}</div>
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
                <LogOut size={16} />
              </button>
            ) : null}
          </div>
        </div>
      </aside>

      <main className="mapp-main">{children}</main>

      <nav className="mapp-bottom-nav" aria-label="Thanh điều hướng nhanh Moonys">
        <ul className="mapp-bottom-list">
          {items.map((item) => {
            const isCurrent =
              active === item.key ||
              (item.href !== "/moonys" && pathname?.startsWith(item.href));
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="mapp-bottom-link"
                  aria-current={isCurrent ? "page" : undefined}
                >
                  <item.icon size={18} aria-hidden="true" />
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

export function ActivityBootScreen({ error }: { error?: string | null }) {
  return (
    <div className="login-wrap">
      <section className="mapp-glass-card" style={{ maxWidth: 420, textAlign: "center" }}>
        <div className="brandmark" style={{ marginInline: "auto", marginBottom: 16 }}>
          ✦
        </div>
        <span className="eyebrow">DISCORD ACTIVITY</span>
        <h1 style={{ fontSize: 22, marginTop: 8 }}>
          {error ? "Chưa thể kết nối Discord Activity" : "Đang đồng bộ phiên Discord..."}
        </h1>
        <p className="muted" style={{ marginTop: 10 }}>
          {error ||
            "Moonys đang tự động xác thực tài khoản Discord và đồng bộ ví MoonCoin trực tiếp."}
        </p>
        {!error ? <div className="loading" style={{ paddingBottom: 4 }} /> : null}
      </section>
    </div>
  );
}
