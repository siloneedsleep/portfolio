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
  Search,
  Snowflake,
  Sparkles,
  Trophy,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { PublicEquippedPetBadge } from "@/src/lib/astral-pets-catalog";
import type { MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { AstralPetEmblem } from "@/src/components/moonys/pets/AstralPetEmblem";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { EditorialHeadline } from "@/src/components/moonys/ui/EditorialHeadline";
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
  equippedPets?: Record<string, PublicEquippedPetBadge>;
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
  equippedPet?: PublicEquippedPetBadge | null;
  numericValue?: number;
  isInfinite?: boolean;
};

export function LeaderboardHub({ initialData }: { initialData: LeaderboardPayload }) {
  const prefersReduced = useReducedMotion();
  const [data, setData] = useState<LeaderboardPayload>(initialData);
  const [tab, setTab] = useState<TabKey>("mooncoin");
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState("");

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

  const petMap = data.equippedPets ?? {};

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
          equippedPet: petMap[e.userId] ?? null,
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
            equippedPet: petMap[e.userId] ?? null,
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
              equippedPet:
                petMap[e.partner1.userId] ?? petMap[e.partner2.userId] ?? null,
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
                equippedPet: petMap[e.userId] ?? null,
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
                  equippedPet: petMap[e.userId] ?? null,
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
                    equippedPet: petMap[e.userId] ?? null,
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
                      equippedPet: petMap[e.userId] ?? null,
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
                      equippedPet: petMap[e.userId] ?? null,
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
  const normalizedQuery = query.trim().toLowerCase();
  const rest = entries
    .slice(3)
    .filter((entry) =>
      normalizedQuery
        ? entry.title.toLowerCase().includes(normalizedQuery) ||
          entry.subtitle.toLowerCase().includes(normalizedQuery)
        : true,
    );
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
        <EditorialHeadline
          eyebrow="BẢNG XẾP HẠNG MÁY CHỦ"
          title="Bảng xếp hạng Moonys"
          subtitle="Số liệu đồng bộ trực tiếp từ cơ sở dữ liệu máy chủ Discord Moonys."
        />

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

          {entries.length > 3 ? (
            <div className="liquid-glass overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-white/12 bg-white/[0.04] px-4 py-3">
                <span className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                  Hạng #4 – #{entries.length}
                </span>
                <div className="relative flex w-full items-center sm:w-64">
                  <Search
                    size={13.5}
                    strokeWidth={1.6}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 text-zinc-500"
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Lọc theo tên thành viên..."
                    aria-label="Lọc thành viên trong bảng xếp hạng"
                    className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] py-1.5 pl-8 pr-7 text-xs text-[#EDEDEF] placeholder:text-zinc-500 focus:border-[#B8A9FF]/45 focus:outline-none"
                  />
                  {query ? (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Xóa bộ lọc"
                      className="absolute right-2 text-zinc-400 hover:text-white"
                    >
                      <X size={13} strokeWidth={1.6} />
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="sticky top-0 z-[2] grid grid-cols-[44px_1fr_auto] items-center gap-3 border-b border-white/12 bg-white/[0.05] px-4 py-2 text-[11px] font-medium uppercase tracking-wider text-zinc-300 backdrop-blur-xl">
                <span className="text-center">Hạng</span>
                <span>Thành viên</span>
                <span className="text-right">Chỉ số</span>
              </div>

              {rest.length === 0 ? (
                <p className="m-0 py-8 text-center text-xs text-zinc-400">
                  Không tìm thấy thành viên khớp từ khóa &ldquo;{query.trim()}&rdquo;.
                </p>
              ) : (
              <div className="divide-y divide-white/[0.06]">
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
                      <div className="grid grid-cols-[44px_1fr_auto] items-center gap-3">
                        <strong className="mapp-mono text-center text-[13px] tabular-nums text-zinc-400">
                          #{entry.rank}
                        </strong>
                        <div className="flex min-w-0 items-center gap-3">
                          <div style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={entry.avatarUrl}
                              alt=""
                              width={36}
                              height={36}
                              className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                            />
                            {entry.avatar2Url ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={entry.avatar2Url}
                                alt=""
                                width={36}
                                height={36}
                                className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                                style={{ marginInlineStart: -10 }}
                              />
                            ) : null}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <strong
                                className="truncate text-[13.5px] font-medium"
                                style={{
                                  color: entry.isRoyalGold ? "#E5C158" : "#EDEDEF",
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
                              {entry.equippedPet ? (
                                <span
                                  title={`Linh thú đồng hành: ${
                                    entry.equippedPet.nickname
                                      ? `${entry.equippedPet.nickname} (${entry.equippedPet.name})`
                                      : entry.equippedPet.name
                                  } · Lv.${entry.equippedPet.level} (${entry.equippedPet.stageLabel})`}
                                  className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] py-0.5 pl-0.5 pr-2 text-[10.5px] font-medium text-[#EDEDEF]"
                                >
                                  <AstralPetEmblem
                                    petId={entry.equippedPet.petId}
                                    level={entry.equippedPet.level}
                                    size="xs"
                                  />
                                  <span className="font-mono tabular-nums text-[#B8A9FF]">
                                    Lv.{entry.equippedPet.level}
                                  </span>
                                </span>
                              ) : null}
                              {entry.vipBadge ? (
                                <span className="badge badge-neutral">{entry.vipBadge}</span>
                              ) : null}
                            </div>
                            <span className="block truncate text-[11.5px] text-[#8A8F98]">
                              {entry.subtitle}
                            </span>
                          </div>
                        </div>

                        <strong
                          className="mapp-mono whitespace-nowrap text-right text-[13.5px] tabular-nums"
                          style={{
                            color: entry.isRoyalGold ? "#E5C158" : "#EDEDEF",
                          }}
                        >
                          {entry.metricNode}
                        </strong>
                      </div>

                      {/* Slim Relative Progress Bar */}
                      <div
                        className="mt-2 ml-[56px] h-1 overflow-hidden rounded-full bg-white/[0.06]"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            background: entry.isInfinite
                              ? "linear-gradient(90deg, #E5C158 0%, #FDE047 100%)"
                              : "linear-gradient(90deg, #8B7CF6 0%, #B8A9FF 100%)",
                          }}
                        />
                      </div>
                    </div>
                  );

                  return entry.href ? (
                    <Link
                      key={entry.key}
                      href={entry.href}
                      className={`block px-4 py-3 transition-colors duration-150 hover:bg-white/[0.025] ${entry.isRoyalGold ? "bg-[#E5C158]/[0.04]" : ""}`}
                    >
                      {rowInner}
                    </Link>
                  ) : (
                    <div
                      key={entry.key}
                      className={`px-4 py-3 transition-colors duration-150 hover:bg-white/[0.025] ${entry.isRoyalGold ? "bg-[#E5C158]/[0.04]" : ""}`}
                    >
                      {rowInner}
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          ) : null}
        </>
      )}

      {tab === "mooncoin" && ownerEntries.length > 0 ? (
        <section
          aria-label="Bảng Owner"
          className="liquid-glass mt-6 rounded-3xl border-[#F1C40F]/35 p-4 sm:p-5"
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
                  className="liquid-glass-subtle group flex min-w-0 items-center justify-between gap-3 rounded-2xl border-[#F1C40F]/25 px-3.5 py-3 transition hover:border-[#F1C40F]/55 hover:bg-white/[0.1]"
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
                        {petMap[owner.userId] ? (() => {
                          const ownerPet = petMap[owner.userId];
                          return (
                            <span
                              title={`Linh thú đồng hành: ${
                                ownerPet.nickname
                                  ? `${ownerPet.nickname} (${ownerPet.name})`
                                  : ownerPet.name
                              } · Lv.${ownerPet.level} (${ownerPet.stageLabel})`}
                              className="inline-flex items-center gap-1 rounded-full border border-[#F1C40F]/30 bg-white/[0.06] py-0.5 pl-0.5 pr-2 text-[10.5px] font-medium text-[#FEF08A]"
                            >
                              <AstralPetEmblem
                                petId={ownerPet.petId}
                                level={ownerPet.level}
                                size="xs"
                              />
                              <span className="font-mono tabular-nums">
                                Lv.{ownerPet.level}
                              </span>
                            </span>
                          );
                        })() : null}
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
