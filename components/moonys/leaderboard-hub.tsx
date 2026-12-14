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
import { RankMedalBadge, RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { BorderBeam } from "@/src/components/moonys/ui/border-beam";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

type LeaderboardRoleBadge = {
  tier: MoonysRole;
  label: string;
  tone: RoleBadgeTone;
} | null;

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

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const podiumOrder = top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;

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

      {entries.length === 0 ? (
        <SpotlightGlassCard>
          <p className="empty" style={{ textAlign: "center" }}>
            Chưa có bản ghi xếp hạng trong mục này.
          </p>
        </SpotlightGlassCard>
      ) : (
        <>
          <section
            className={top3.length === 3 ? "mapp-podium-grid" : "mapp-grid-3"}
            style={{ marginBottom: 20 }}
          >
            {podiumOrder.map((entry) => {
              const isFirst = entry.rank === 1;
              const podiumClass =
                entry.rank === 1
                  ? "mapp-podium-1"
                  : entry.rank === 2
                    ? "mapp-podium-2"
                    : "mapp-podium-3";
              const content = (
                <div
                  className={`mapp-podium-card ${podiumClass} ${entry.isRoyalGold ? "mapp-royal-gold" : ""}`}
                  style={{ position: "relative", overflow: "clip", height: "100%" }}
                >
                  {isFirst ? (
                    <BorderBeam
                      tone={entry.isRoyalGold ? "gold" : "aurora"}
                      durationSeconds={8}
                    />
                  ) : null}

                  <RankMedalBadge rank={entry.rank} />

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span
                      className="mapp-avatar-ring"
                      data-gold={entry.isRoyalGold ? "true" : "false"}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entry.avatarUrl}
                        alt=""
                        width={isFirst ? 64 : 52}
                        height={isFirst ? 64 : 52}
                      />
                    </span>
                    {entry.avatar2Url ? (
                      <span
                        className="mapp-avatar-ring"
                        data-gold={entry.isRoyalGold ? "true" : "false"}
                        style={{ marginInlineStart: -14 }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={entry.avatar2Url}
                          alt=""
                          width={isFirst ? 64 : 52}
                          height={isFirst ? 64 : 52}
                        />
                      </span>
                    ) : null}
                  </div>

                  <div style={{ minWidth: 0, width: "100%" }}>
                    <strong
                      style={{
                        display: "block",
                        fontSize: isFirst ? 16.5 : 15,
                        color: entry.isRoyalGold ? "#E2C375" : "#EDEDEF",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {entry.title}
                    </strong>
                    {entry.roleBadge ? (
                      <div style={{ marginTop: 5, display: "flex", justifyContent: "center" }}>
                        <span className="mapp-role-pill" data-tone={entry.roleBadge.tone}>
                          <RoleTierIcon tier={entry.roleBadge.tier} size={11} />
                          <span>{stripEmoji(entry.roleBadge.label)}</span>
                        </span>
                      </div>
                    ) : null}
                    {entry.vipBadge ? (
                      <span className="badge badge-neutral" style={{ marginTop: 4 }}>
                        {entry.vipBadge}
                      </span>
                    ) : null}
                    <span
                      style={{
                        display: "block",
                        fontSize: 11.5,
                        color: "#8A8F98",
                        marginTop: 4,
                      }}
                    >
                      {entry.subtitle}
                    </span>
                  </div>

                  <strong
                    style={{
                      fontSize: isFirst ? 18 : 15.5,
                      color: entry.isRoyalGold ? "#E2C375" : "#EDEDEF",
                      marginTop: "auto",
                    }}
                  >
                    {entry.metricNode}
                  </strong>
                </div>
              );

              return entry.href ? (
                <Link key={entry.key} href={entry.href} style={{ display: "block" }}>
                  {content}
                </Link>
              ) : (
                <div key={entry.key}>{content}</div>
              );
            })}
          </section>

          {rest.length > 0 ? (
            <SpotlightGlassCard style={{ padding: 18 }}>
              <div style={{ display: "grid", gap: 8 }}>
                {rest.map((entry) => {
                  const rowInner = (
                    <>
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
                            color: "#8A8F98",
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
                          <span style={{ fontSize: 11.5, color: "#8A8F98" }}>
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
                    </>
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
    </div>
  );
}
