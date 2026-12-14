"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  Coins,
  Crown,
  Grid3x3,
  Hash,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  RefreshCw,
  Snowflake,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { LeaderboardPodium3D } from "@/src/components/moonys/ui/LeaderboardPodium3D";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

type LeaderboardRoleBadge = {
  tier: MoonysRole;
  label: string;
  tone: RoleBadgeTone;
} | null;

type LeaderboardOwnerEntry = {
  rank: number;
  userId: string;
  displayName: string;
  avatarUrl: string;
  roleBadge?: LeaderboardRoleBadge;
  roleLabel?: string;
  wallet: number;
  bank: number;
  infiniteBalance: boolean;
  formattedWallet: string;
  level: number;
  infiniteExp?: boolean;
};

type LeaderboardPayload = {
  guildId: string;
  mooncoin: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    wallet: number;
    bank: number;
    infiniteBalance: boolean;
    formattedWallet: string;
    level: number;
    infiniteExp?: boolean;
  }>;
  ownerEntries?: LeaderboardOwnerEntry[];
  level: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    level: number;
    xp: number;
    infiniteExp?: boolean;
    totalMessages: number;
    voiceMinutes: number;
  }>;
  couples: Array<{
    rank: number;
    coupleId: string;
    partner1: { userId: string; displayName: string; avatarUrl: string };
    partner2: { userId: string; displayName: string; avatarUrl: string };
    lovePoints: number;
    streak: number;
    bank: number;
    houseName: string;
    ringName: string;
    ringIcon: string;
    isRoyalGold: boolean;
  }>;
  winter: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    snowflakes: number;
    snowflakesDonated: number;
    snowballsHit: number;
    vipFrostFrame: boolean;
  }>;
  uno?: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    unoWins: number;
    unoGames: number;
    unoPoints: number;
    unoCatches: number;
    unoChallengesWon: number;
    winRatePercent: number;
  }>;
  chess?: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    chessElo: number;
    chessWins: number;
    chessLosses: number;
    chessDraws: number;
    chessGames: number;
  }>;
  strategy?: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    totalStrategyWins: number;
    caroWins: number;
    caroGames: number;
    connect4Wins: number;
    connect4Games: number;
  }>;
  puzzle2048?: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    roleBadge?: LeaderboardRoleBadge;
    bestScore: number;
    bestTile: number;
    games2048: number;
  }>;
};

type TabKey =
  | "mooncoin"
  | "level"
  | "couples"
  | "winter"
  | "uno"
  | "chess"
  | "strategy"
  | "puzzle2048";

type NormalizedEntry = {
  key: string;
  rank: number;
  title: string;
  href?: string;
  avatarUrl: string;
  avatar2Url?: string;
  subtitle: string;
  metricNode: React.ReactNode;
  isRoyalGold?: boolean;
  vipBadge?: string;
  roleBadge?: LeaderboardRoleBadge;
  numericValue?: number;
  isInfinite?: boolean;
};

export function LeaderboardHub({ initialData }: { initialData: LeaderboardPayload }) {
  const prefersReduced = useReducedMotion();
  const [data, setData] = useState<LeaderboardPayload>(initialData);
  const [tab, setTab] = useState<TabKey>("mooncoin");
  const [refreshing, setRefreshing] = useState(false);

  async function refreshBoard() {
    setRefreshing(true);
    try {
      const res = await fetch("/moonys/api/leaderboard?fresh=1", { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as LeaderboardPayload;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }

  const tabs: Array<{ key: TabKey; label: string; icon: LucideIcon }> = [
    { key: "mooncoin", label: "MoonCoin", icon: Coins },
    { key: "level", label: "Cấp độ", icon: Sparkles },
    { key: "couples", label: "Cặp đôi", icon: Heart },
    { key: "winter", label: "Mùa Đông", icon: Snowflake },
    { key: "uno", label: "UNO", icon: Layers },
    { key: "chess", label: "Elo Cờ Vua", icon: Crown },
    { key: "strategy", label: "Caro & Nối 4", icon: Grid3x3 },
    { key: "puzzle2048", label: "2048", icon: Hash },
  ];

  const entries: NormalizedEntry[] =
    tab === "mooncoin"
      ? data.mooncoin.map((e) => ({
          key: e.userId,
          rank: e.rank,
          title: e.displayName,
          href: `/moonys/u/${e.userId}`,
          avatarUrl: e.avatarUrl,
          subtitle: `Cấp ${e.infiniteExp ? "Vô hạn" : e.level} · Ngân hàng ${e.bank.toLocaleString("vi-VN")} MC`,
          isRoyalGold: e.infiniteBalance,
          roleBadge: e.roleBadge,
          numericValue: Math.max(0, e.wallet),
          isInfinite: e.infiniteBalance,
          metricNode: e.infiniteBalance ? (
            <span className="mapp-mono mapp-text-gold inline-flex items-center gap-1">
              <InfinityIcon size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>MC</span>
            </span>
          ) : (
            <AnimatedNumber value={e.wallet} suffix=" MC" />
          ),
        }))
      : tab === "level"
        ? data.level.map((e) => ({
            key: e.userId,
            rank: e.rank,
            title: e.displayName,
            href: `/moonys/u/${e.userId}`,
            avatarUrl: e.avatarUrl,
            subtitle: `${e.totalMessages.toLocaleString("vi-VN")} tin nhắn · ${e.voiceMinutes.toLocaleString("vi-VN")} phút thoại`,
            isRoyalGold: Boolean(e.infiniteExp),
            roleBadge: e.roleBadge,
            numericValue: e.level * 10000 + e.xp,
            isInfinite: Boolean(e.infiniteExp),
            metricNode: e.infiniteExp ? (
              <span className="mapp-mono mapp-text-gold inline-flex items-center gap-1">
                <span>Cấp</span>
                <InfinityIcon size={14} strokeWidth={1.5} aria-hidden="true" />
              </span>
            ) : (
              <span>
                Cấp <AnimatedNumber value={e.level} /> ·{" "}
                <span style={{ fontSize: 12, color: "#8A8F98" }}>
                  {e.xp.toLocaleString("vi-VN")} EXP
                </span>
              </span>
            ),
          }))
        : tab === "couples"
          ? data.couples.map((e) => ({
              key: e.coupleId,
              rank: e.rank,
              title: `${e.partner1.displayName} & ${e.partner2.displayName}`,
              href: `/moonys/u/${e.partner1.userId}`,
              avatarUrl: e.partner1.avatarUrl,
              avatar2Url: e.partner2.avatarUrl,
              subtitle: `${stripEmoji(e.ringName)} · ${stripEmoji(e.houseName)} · Quỹ ${e.bank.toLocaleString("vi-VN")} MC`,
              isRoyalGold: e.isRoyalGold,
              numericValue: e.lovePoints,
              metricNode: (
                <span
                  style={{
                    color: e.isRoyalGold ? "#E2C375" : "#EDEDEF",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                  }}
                >
                  <Heart size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FDA4AF" }} />
                  <AnimatedNumber value={e.lovePoints} />
                </span>
              ),
            }))
          : tab === "uno"
            ? (data.uno ?? []).map((e) => ({
                key: e.userId,
                rank: e.rank,
                title: e.displayName,
                href: `/moonys/u/${e.userId}`,
                avatarUrl: e.avatarUrl,
                roleBadge: e.roleBadge,
                numericValue: e.unoWins,
                subtitle: `${e.unoGames.toLocaleString("vi-VN")} ván · Thắng ${e.winRatePercent}% · ${e.unoPoints.toLocaleString("vi-VN")} điểm · Bắt UNO ${e.unoCatches} · Thách +4 ${e.unoChallengesWon}`,
                metricNode: (
                  <span style={{ color: "#EDEDEF", display: "inline-flex", alignItems: "center", gap: 5 }}>
                    <Trophy size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF" }} />
                    <AnimatedNumber value={e.unoWins} /> thắng
                  </span>
                ),
              }))
            : tab === "chess"
              ? (data.chess ?? []).map((e) => ({
                  key: e.userId,
                  rank: e.rank,
                  title: e.displayName,
                  href: `/moonys/u/${e.userId}`,
                  avatarUrl: e.avatarUrl,
                  roleBadge: e.roleBadge,
                  numericValue: e.chessElo,
                  subtitle: `${e.chessGames} ván · ${e.chessWins} thắng / ${e.chessLosses} thua / ${e.chessDraws} hòa`,
                  metricNode: (
                    <span className="mapp-mono" style={{ color: "#EDEDEF" }}>
                      <AnimatedNumber value={e.chessElo} /> Elo
                    </span>
                  ),
                }))
              : tab === "strategy"
                ? (data.strategy ?? []).map((e) => ({
                    key: e.userId,
                    rank: e.rank,
                    title: e.displayName,
                    href: `/moonys/u/${e.userId}`,
                    avatarUrl: e.avatarUrl,
                    roleBadge: e.roleBadge,
                    numericValue: e.totalStrategyWins,
                    subtitle: `Caro ${e.caroWins}/${e.caroGames} · Nối 4 ${e.connect4Wins}/${e.connect4Games}`,
                    metricNode: (
                      <span style={{ color: "#EDEDEF", display: "inline-flex", alignItems: "center", gap: 5 }}>
                        <Trophy size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#34D399" }} />
                        <AnimatedNumber value={e.totalStrategyWins} /> thắng
                      </span>
                    ),
                  }))
                : tab === "puzzle2048"
                  ? (data.puzzle2048 ?? []).map((e) => ({
                      key: e.userId,
                      rank: e.rank,
                      title: e.displayName,
                      href: `/moonys/u/${e.userId}`,
                      avatarUrl: e.avatarUrl,
                      roleBadge: e.roleBadge,
                      numericValue: e.bestScore,
                      subtitle: `Ô cao nhất: ${e.bestTile} · ${e.games2048} lượt chơi`,
                      vipBadge: e.bestTile >= 2048 ? `Ô ${e.bestTile}` : undefined,
                      metricNode: (
                        <span className="mapp-mono" style={{ color: "#EDEDEF" }}>
                          <AnimatedNumber value={e.bestScore} />
                        </span>
                      ),
                    }))
                  : data.winter.map((e) => ({
                      key: e.userId,
                      rank: e.rank,
                      title: e.displayName,
                      href: `/moonys/u/${e.userId}`,
                      avatarUrl: e.avatarUrl,
                      roleBadge: e.roleBadge,
                      numericValue: e.snowflakes,
                      subtitle: `Đã góp ${e.snowflakesDonated.toLocaleString("vi-VN")} bông tuyết · Ném trúng ${e.snowballsHit.toLocaleString("vi-VN")}`,
                      vipBadge: e.vipFrostFrame ? "Khung Tuyết VIP" : undefined,
                      metricNode: (
                        <span
                          style={{
                            color: "#EDEDEF",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                          }}
                        >
                          <Snowflake size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                          <AnimatedNumber value={e.snowflakes} />
                        </span>
                      ),
                    }));

  const ownerEntries = data.ownerEntries ?? [];
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const maxFiniteMetric = Math.max(
    1,
    ...entries.filter((e) => !e.isInfinite).map((e) => e.numericValue ?? 0),
  );

  return (
    <div>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 14,
          marginBottom: 22,
        }}
      >
        <div>
          <span className="eyebrow">BẢNG XẾP HẠNG MÁY CHỦ</span>
          <h1 style={{ fontSize: 26, margin: "6px 0 6px" }}>Bảng xếp hạng Moonys</h1>
          <p className="muted" style={{ margin: 0 }}>
            Số liệu lấy trực tiếp từ cơ sở dữ liệu máy chủ Discord Moonys.
          </p>
        </div>

        <button
          type="button"
          className="mapp-btn mapp-btn-ghost"
          onClick={refreshBoard}
          disabled={refreshing}
        >
          <RefreshCw
            size={14}
            strokeWidth={1.5}
            aria-hidden="true"
            style={refreshing ? { animation: "spin 0.8s linear infinite" } : undefined}
          />
          <span>{refreshing ? "Đang tải..." : "Làm mới"}</span>
        </button>
      </header>

      <div className="mapp-segmented" role="tablist" aria-label="Danh mục bảng xếp hạng">
        {tabs.map((item) => {
          const selected = tab === item.key;
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={selected}
              className="mapp-seg-btn"
              onClick={() => setTab(item.key)}
            >
              {selected ? (
                <motion.span
                  layoutId={prefersReduced ? undefined : "moonys-lb-tab"}
                  className="mapp-seg-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 30 }}
                />
              ) : null}
              <Icon size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {tab === "mooncoin" ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-xl border border-purple-300/30 bg-purple-500/15 text-purple-200">
              <Trophy size={14} strokeWidth={1.7} aria-hidden="true" />
            </span>
            <h2 className="m-0 text-base font-bold tracking-tight text-white">
              Bảng Thành Viên
            </h2>
          </div>
          <span className="badge badge-neutral">
            Top {entries.length} thành viên
          </span>
        </div>
      ) : null}

      {entries.length === 0 ? (
        <SpotlightGlassCard>
          <p className="empty" style={{ textAlign: "center" }}>
            Chưa có bản ghi xếp hạng trong mục này.
          </p>
        </SpotlightGlassCard>
      ) : (
        <>
          <LeaderboardPodium3D entries={top3} tabKey={tab} />

          {rest.length > 0 ? (
            <SpotlightGlassCard style={{ padding: 18 }}>
              <div style={{ display: "grid", gap: 8 }}>
                {rest.map((entry) => {
                  const pct = entry.isInfinite
                    ? 100
                    : Math.max(
                        6,
                        Math.min(
                          100,
                          Math.round(((entry.numericValue ?? 0) / maxFiniteMetric) * 100),
                        ),
                      );
                  const rowInner = (
                    <div className="w-full min-w-0">
                      <div className="flex items-center justify-between gap-3">
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 12,
                          minWidth: 0,
                        }}
                      >
                        <strong
                          className="mapp-mono"
                          style={{
                            width: 36,
                            fontSize: 13,
                            color: "#B4A7C7",
                            textAlign: "center",
                            flexShrink: 0,
                          }}
                        >
                          #{entry.rank}
                        </strong>
                        <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={entry.avatarUrl}
                            alt=""
                            width={38}
                            height={38}
                            className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                          />
                          {entry.avatar2Url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={entry.avatar2Url}
                              alt=""
                              width={38}
                              height={38}
                              className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                              style={{ marginInlineStart: -10 }}
                            />
                          ) : null}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              flexWrap: "wrap",
                              gap: 7,
                            }}
                          >
                            <strong
                              style={{
                                fontSize: 14,
                                color: entry.isRoyalGold ? "#E2C375" : "#EDEDEF",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {entry.title}
                            </strong>
                            {entry.roleBadge ? (
                              <span className="mapp-role-pill" data-tone={entry.roleBadge.tone}>
                                <RoleTierIcon tier={entry.roleBadge.tier} size={11} />
                                <span>{stripEmoji(entry.roleBadge.label)}</span>
                              </span>
                            ) : null}
                            {entry.vipBadge ? (
                              <span className="badge badge-neutral">{entry.vipBadge}</span>
                            ) : null}
                          </div>
                          <span style={{ fontSize: 11.5, color: "#B4A7C7" }}>
                            {entry.subtitle}
                          </span>
                        </div>
                      </div>

                      <strong
                        style={{
                          fontSize: 14.5,
                          color: entry.isRoyalGold ? "#E2C375" : "#EDEDEF",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {entry.metricNode}
                      </strong>
                      </div>

                      {/* Slim Relative Progress Bar */}
                      <div
                        className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/10"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: entry.isInfinite
                              ? "linear-gradient(90deg, #f59e0b 0%, #fde047 100%)"
                              : "linear-gradient(90deg, #7c3aed 0%, #a855f7 55%, #e879f9 100%)",
                          }}
                        />
                      </div>
                    </div>
                  );

                  return entry.href ? (
                    <Link
                      key={entry.key}
                      href={entry.href}
                      className={`mapp-rank-row ${entry.isRoyalGold ? "mapp-royal-gold" : ""}`}
                    >
                      {rowInner}
                    </Link>
                  ) : (
                    <div
                      key={entry.key}
                      className={`mapp-rank-row ${entry.isRoyalGold ? "mapp-royal-gold" : ""}`}
                    >
                      {rowInner}
                    </div>
                  );
                })}
              </div>
            </SpotlightGlassCard>
          ) : null}
        </>
      )}

      {tab === "mooncoin" && ownerEntries.length > 0 ? (
        <section
          aria-label="Bảng Owner"
          className="mt-6 rounded-3xl border border-[#F1C40F]/35 bg-gradient-to-br from-[#F1C40F]/10 via-[#121629]/70 to-[#121629]/80 p-4 shadow-[0_18px_46px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(253,224,71,0.22)] backdrop-blur-xl sm:p-5"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-[#F1C40F]/45 bg-[#F1C40F]/15 text-[#FDE047]"
                style={{ boxShadow: "0 0 18px rgba(241, 196, 15, 0.25)" }}
              >
                <Crown size={15} strokeWidth={1.8} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="m-0 text-base font-bold tracking-tight text-[#FEF08A]">
                  Bảng Owner
                </h2>
                <p className="m-0 mt-0.5 text-xs text-amber-100/75">
                  Tài khoản vận hành &amp; Số dư vô cực — Tách riêng khỏi BXH thành viên
                </p>
              </div>
            </div>

            <span className="mapp-role-pill shrink-0" data-tone="gold">
              <Crown size={11} strokeWidth={1.8} aria-hidden="true" />
              <span>{ownerEntries.length} Owner</span>
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {ownerEntries.map((owner) => {
              const badgeLabel = owner.roleBadge
                ? stripEmoji(owner.roleBadge.label)
                : owner.roleLabel || "Owner";

              return (
                <Link
                  key={owner.userId}
                  href={`/moonys/u/${owner.userId}`}
                  className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[#F1C40F]/25 bg-[#0C0F1D]/65 px-3.5 py-3 transition hover:border-[#F1C40F]/55 hover:bg-[#141930]/80"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="mapp-avatar-ring shrink-0" data-gold="true">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={owner.avatarUrl}
                        alt={owner.displayName}
                        width={42}
                        height={42}
                        style={{ width: 42, height: 42 }}
                      />
                    </span>

                    <div className="min-w-0">
                      <strong className="block truncate text-sm font-semibold text-[#FEF08A] group-hover:text-white">
                        {owner.displayName}
                      </strong>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span
                          className="mapp-role-pill max-w-full truncate"
                          data-tone={owner.roleBadge?.tone ?? "gold"}
                          style={{ fontSize: 10.5, padding: "2px 7px" }}
                        >
                          {owner.roleBadge ? (
                            <RoleTierIcon tier={owner.roleBadge.tier} size={10.5} />
                          ) : (
                            <Crown size={10.5} strokeWidth={1.8} aria-hidden="true" />
                          )}
                          <span className="truncate">{badgeLabel}</span>
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="shrink-0 text-right">
                    {owner.infiniteBalance ? (
                      <span className="mapp-mono inline-flex items-center gap-1 rounded-full border border-[#F1C40F]/40 bg-[#F1C40F]/15 px-2.5 py-1 text-xs font-bold text-[#FDE047]">
                        <InfinityIcon size={14} strokeWidth={1.9} aria-hidden="true" />
                        <span>Vô hạn</span>
                      </span>
                    ) : (
                      <span className="mapp-mono inline-flex items-center gap-1 rounded-full border border-[#F1C40F]/35 bg-[#F1C40F]/12 px-2.5 py-1 text-xs font-semibold text-[#FEF08A]">
                        <span>{owner.wallet.toLocaleString("vi-VN")} MC</span>
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}
