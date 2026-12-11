"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Crown, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { BorderBeam } from "@/src/components/moonys/ui/border-beam";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

type LeaderboardPayload = {
  guildId: string;
  mooncoin: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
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
};

function medalLabel(rank: number): string {
  if (rank === 1) return "🥇 #1";
  if (rank === 2) return "🥈 #2";
  if (rank === 3) return "🥉 #3";
  return `#${rank}`;
}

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

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "mooncoin", label: "💰 MoonCoin" },
    { key: "level", label: "⭐ Level" },
    { key: "couples", label: "💍 Cặp Đôi" },
    { key: "winter", label: "❄️ Mùa Đông" },
    { key: "uno", label: "🃏 Top UNO" },
    { key: "chess", label: "♟️ Top Elo Cờ Vua" },
    { key: "strategy", label: "❌⭕ Top Caro & Nối 4" },
    { key: "puzzle2048", label: "🔢 Top 2048" },
  ];

  const entries: NormalizedEntry[] =
    tab === "mooncoin"
      ? data.mooncoin.map((e) => ({
          key: e.userId,
          rank: e.rank,
          title: e.displayName,
          href: `/moonys/u/${e.userId}`,
          avatarUrl: e.avatarUrl,
          subtitle: `Level ${e.infiniteExp ? "∞" : e.level} · Bank ${e.bank.toLocaleString("vi-VN")} MC`,
          isRoyalGold: e.infiniteBalance,
          metricNode: e.infiniteBalance ? (
            <span className="mapp-mono mapp-text-gold">∞ MoonCoin</span>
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
            subtitle: `${e.totalMessages.toLocaleString("vi-VN")} tin nhắn · ${e.voiceMinutes.toLocaleString("vi-VN")}p voice`,
            isRoyalGold: Boolean(e.infiniteExp),
            metricNode: e.infiniteExp ? (
              <span className="mapp-mono mapp-text-gold">Lv. ∞ • ∞ EXP</span>
            ) : (
              <span>
                Lv.<AnimatedNumber value={e.level} /> ·{" "}
                <span style={{ fontSize: 12, color: "#9AA5CE" }}>
                  {e.xp.toLocaleString("vi-VN")} EXP
                </span>
              </span>
            ),
          }))
        : tab === "couples"
          ? data.couples.map((e) => ({
              key: e.coupleId,
              rank: e.rank,
              title: `${e.partner1.displayName} 💞 ${e.partner2.displayName}`,
              href: `/moonys/u/${e.partner1.userId}`,
              avatarUrl: e.partner1.avatarUrl,
              avatar2Url: e.partner2.avatarUrl,
              subtitle: `${e.ringIcon} ${e.ringName} · ${e.houseName} · Quỹ ${e.bank.toLocaleString("vi-VN")} MC`,
              isRoyalGold: e.isRoyalGold,
              metricNode: (
                <span style={{ color: e.isRoyalGold ? "#FDE68A" : "#F9A8D4" }}>
                  💖 <AnimatedNumber value={e.lovePoints} />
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
                subtitle: `${e.unoGames.toLocaleString("vi-VN")} trận · Tỉ lệ thắng ${e.winRatePercent}% · ${e.unoPoints.toLocaleString("vi-VN")} điểm · 🚨 ${e.unoCatches} · ⚔️ ${e.unoChallengesWon}`,
                metricNode: (
                  <span style={{ color: "#C8B6FF" }}>
                    🏆 <AnimatedNumber value={e.unoWins} /> thắng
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
                  subtitle: `${e.chessGames} ván · Thắng ${e.chessWins} / Thua ${e.chessLosses} / Hòa ${e.chessDraws}`,
                  metricNode: (
                    <span className="mapp-mono" style={{ color: "#38BDF8" }}>
                      ♟️ <AnimatedNumber value={e.chessElo} /> Elo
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
                    subtitle: `Caro: ${e.caroWins}/${e.caroGames} thắng · Nối 4: ${e.connect4Wins}/${e.connect4Games} thắng`,
                    metricNode: (
                      <span style={{ color: "#A7F3D0" }}>
                        🏆 <AnimatedNumber value={e.totalStrategyWins} /> thắng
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
                      subtitle: `Ngọc cao nhất: ${e.bestTile} · ${e.games2048} ván đã chơi`,
                      vipBadge: e.bestTile >= 2048 ? `👑 Ngọc ${e.bestTile}` : undefined,
                      metricNode: (
                        <span className="mapp-mono" style={{ color: "#FDE68A" }}>
                          🔢 <AnimatedNumber value={e.bestScore} />
                        </span>
                      ),
                    }))
                  : data.winter.map((e) => ({
              key: e.userId,
              rank: e.rank,
              title: e.displayName,
              href: `/moonys/u/${e.userId}`,
              avatarUrl: e.avatarUrl,
              subtitle: `Góp ${e.snowflakesDonated.toLocaleString("vi-VN")} ❄️ · Trúng ${e.snowballsHit.toLocaleString("vi-VN")} 🎯`,
              vipBadge: e.vipFrostFrame ? "❄️ Khung Băng VIP" : undefined,
              metricNode: (
                <span style={{ color: "#7DD3FC" }}>
                  ❄️ <AnimatedNumber value={e.snowflakes} />
                </span>
              ),
            }));

  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);

  // Place #2 left, #1 center elevated, #3 right on wide desktop when all 3 exist
  const podiumOrder =
    top3.length === 3 ? [top3[1], top3[0], top3[2]] : top3;

  return (
    <div>
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "flex-end",
          gap: 14,
          marginBottom: 20,
        }}
      >
        <div>
          <span className="eyebrow">MOONYS HALL OF FAME</span>
          <h1 style={{ fontSize: 28, margin: "6px 0 6px" }}>
            🏆 Bảng Xếp Hạng <span className="mapp-text-gradient">Ánh Trăng</span>
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Đồng bộ thời gian thực từ máy chủ Discord Moonys.
          </p>
        </div>

        <button
          type="button"
          className="mapp-btn mapp-btn-ghost"
          onClick={refreshBoard}
          disabled={refreshing}
        >
          <RefreshCw
            size={15}
            aria-hidden="true"
            style={refreshing ? { animation: "spin 0.8s linear infinite" } : undefined}
          />
          <span>{refreshing ? "Đang làm mới..." : "Làm mới"}</span>
        </button>
      </header>

      {/* Glowing Segmented Tab Switcher */}
      <div className="mapp-segmented" role="tablist" aria-label="Danh mục bảng xếp hạng">
        {tabs.map((item) => {
          const selected = tab === item.key;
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
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {entries.length === 0 ? (
        <SpotlightGlassCard>
          <p className="empty" style={{ textAlign: "center" }}>
            Chưa có dữ liệu xếp hạng trong danh mục này.
          </p>
        </SpotlightGlassCard>
      ) : (
        <>
          {/* Top 3 Podium Cards */}
          <section
            className={top3.length === 3 ? "mapp-podium-grid" : "mapp-grid-3"}
            style={{ marginBottom: 18 }}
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

                  <span
                    className={`badge ${isFirst ? "badge-aurora" : "badge-neutral"} mapp-mono`}
                    style={{
                      fontSize: isFirst ? 13 : 12,
                      padding: "5px 12px",
                    }}
                  >
                    {entry.isRoyalGold ? <Crown size={13} aria-hidden="true" style={{ color: "#F1C40F" }} /> : null}
                    {medalLabel(entry.rank)}
                  </span>

                  <div style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <span
                      className="mapp-avatar-ring"
                      data-gold={entry.isRoyalGold ? "true" : "false"}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entry.avatarUrl}
                        alt=""
                        width={isFirst ? 68 : 54}
                        height={isFirst ? 68 : 54}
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
                          width={isFirst ? 68 : 54}
                          height={isFirst ? 68 : 54}
                        />
                      </span>
                    ) : null}
                  </div>

                  <div style={{ minWidth: 0, width: "100%" }}>
                    <strong
                      style={{
                        display: "block",
                        fontSize: isFirst ? 17 : 15,
                        color: entry.isRoyalGold ? "#FDE68A" : "#F5F7FF",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {entry.title}
                    </strong>
                    {entry.vipBadge ? (
                      <span className="badge badge-good" style={{ marginTop: 4 }}>
                        {entry.vipBadge}
                      </span>
                    ) : null}
                    <span
                      style={{
                        display: "block",
                        fontSize: 11.5,
                        color: "#9AA5CE",
                        marginTop: 4,
                      }}
                    >
                      {entry.subtitle}
                    </span>
                  </div>

                  <strong
                    style={{
                      fontSize: isFirst ? 19 : 16,
                      color: entry.isRoyalGold ? "#F1C40F" : "#C8B6FF",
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

          {/* Remaining Frosted Glass Rank Rows (#4+) */}
          {rest.length > 0 ? (
            <SpotlightGlassCard style={{ padding: 18 }}>
              <div style={{ display: "grid", gap: 9 }}>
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
                            fontSize: 13.5,
                            color: "#9AA5CE",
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
                            width={40}
                            height={40}
                            className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                          />
                          {entry.avatar2Url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={entry.avatar2Url}
                              alt=""
                              width={40}
                              height={40}
                              className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                              style={{ marginInlineStart: -10 }}
                            />
                          ) : null}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <strong
                            style={{
                              display: "block",
                              fontSize: 14,
                              color: entry.isRoyalGold ? "#FDE68A" : "#F4F6FF",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {entry.title}
                            {entry.vipBadge ? (
                              <span className="badge badge-good" style={{ marginInlineStart: 8 }}>
                                {entry.vipBadge}
                              </span>
                            ) : null}
                          </strong>
                          <span style={{ fontSize: 11.5, color: "#93A0CB" }}>
                            {entry.subtitle}
                          </span>
                        </div>
                      </div>

                      <strong
                        style={{
                          fontSize: 15,
                          color: entry.isRoyalGold ? "#F1C40F" : "#C8B6FF",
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
