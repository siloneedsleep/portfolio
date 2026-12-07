"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import { useState } from "react";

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
  }>;
  level: Array<{
    rank: number;
    userId: string;
    displayName: string;
    avatarUrl: string;
    level: number;
    xp: number;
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
};

type TabKey = "mooncoin" | "level" | "couples" | "winter";

function rankMedal(rank: number): string {
  if (rank === 1) return "🥇";
  if (rank === 2) return "🥈";
  if (rank === 3) return "🥉";
  return `#${rank}`;
}

export function LeaderboardHub({ initialData }: { initialData: LeaderboardPayload }) {
  const [data, setData] = useState<LeaderboardPayload>(initialData);
  const [tab, setTab] = useState<TabKey>("mooncoin");
  const [refreshing, setRefreshing] = useState(false);

  async function refreshBoard() {
    setRefreshing(true);
    try {
      const res = await fetch("/moonys/api/leaderboard", { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as LeaderboardPayload;
        setData(next);
      }
    } finally {
      setRefreshing(false);
    }
  }

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "mooncoin", label: "💰 Đại Gia MoonCoin" },
    { key: "level", label: "⭐ Top Level & EXP" },
    { key: "couples", label: "💍 Top Cặp Đôi" },
    { key: "winter", label: "❄️ Top Mùa Đông" },
  ];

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
          <span className="eyebrow">HALL OF FAME</span>
          <h1 style={{ fontSize: 28, margin: "6px 0 6px" }}>🏆 Bảng Xếp Hạng Trực Tuyến</h1>
          <p className="muted" style={{ margin: 0 }}>
            Dữ liệu đồng bộ thời gian thực từ máy chủ Discord Moonys.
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

      <div className="tabs" role="tablist" aria-label="Danh mục bảng xếp hạng">
        {tabs.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={tab === item.key}
            className={tab === item.key ? "tab active" : "tab"}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="mapp-glass-card">
        {tab === "mooncoin" ? (
          data.mooncoin.length === 0 ? (
            <p className="empty">Chưa có dữ liệu xếp hạng MoonCoin.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.mooncoin.map((entry) => (
                <Link
                  key={entry.userId}
                  href={`/moonys/u/${entry.userId}`}
                  className={entry.infiniteBalance ? "mapp-royal-gold" : undefined}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "13px 15px",
                    borderRadius: 14,
                    background: "rgba(15, 17, 26, 0.58)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                    <strong style={{ width: 34, fontSize: 16, textAlign: "center", flexShrink: 0 }}>
                      {rankMedal(entry.rank)}
                    </strong>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={entry.avatarUrl}
                      alt=""
                      width={40}
                      height={40}
                      className={`mapp-avatar ${entry.infiniteBalance ? "mapp-avatar-gold" : ""}`}
                    />
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ display: "block", fontSize: 14 }}>
                        {entry.displayName}
                      </strong>
                      <span style={{ fontSize: 11, color: "#9c99b5" }}>
                        Level {entry.level} · Ngân hàng: {entry.bank.toLocaleString("vi-VN")} MC
                      </span>
                    </div>
                  </div>
                  <strong
                    style={{
                      fontSize: 15,
                      color: entry.infiniteBalance
                        ? "#F1C40F"
                        : entry.wallet < 0
                          ? "#ff8f85"
                          : "#C8B6FF",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {entry.infiniteBalance
                      ? "∞ MoonCoin"
                      : `${entry.wallet.toLocaleString("vi-VN")} MC`}
                  </strong>
                </Link>
              ))}
            </div>
          )
        ) : null}

        {tab === "level" ? (
          data.level.length === 0 ? (
            <p className="empty">Chưa có dữ liệu cấp độ thành viên.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.level.map((entry) => (
                <Link
                  key={entry.userId}
                  href={`/moonys/u/${entry.userId}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "13px 15px",
                    borderRadius: 14,
                    background: "rgba(15, 17, 26, 0.58)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                    <strong style={{ width: 34, fontSize: 16, textAlign: "center", flexShrink: 0 }}>
                      {rankMedal(entry.rank)}
                    </strong>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={entry.avatarUrl} alt="" width={40} height={40} className="mapp-avatar" />
                    <div>
                      <strong style={{ display: "block", fontSize: 14 }}>
                        {entry.displayName}
                      </strong>
                      <span style={{ fontSize: 11, color: "#9c99b5" }}>
                        {entry.totalMessages.toLocaleString("vi-VN")} tin nhắn ·{" "}
                        {entry.voiceMinutes.toLocaleString("vi-VN")} phút voice
                      </span>
                    </div>
                  </div>
                  <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <strong style={{ color: "#C8B6FF", fontSize: 15, display: "block" }}>
                      Level {entry.level.toLocaleString("vi-VN")}
                    </strong>
                    <span style={{ fontSize: 11, color: "#9c99b5" }}>
                      {entry.xp.toLocaleString("vi-VN")} EXP
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )
        ) : null}

        {tab === "couples" ? (
          data.couples.length === 0 ? (
            <p className="empty">Chưa có cặp đôi nào kết hôn trên máy chủ.</p>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {data.couples.map((entry) => (
                <div
                  key={entry.coupleId}
                  className={entry.isRoyalGold ? "mapp-royal-gold" : undefined}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "15px 16px",
                    borderRadius: 15,
                    background: "rgba(15, 17, 26, 0.58)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <strong style={{ width: 34, fontSize: 16, textAlign: "center" }}>
                      {rankMedal(entry.rank)}
                    </strong>
                    <div style={{ display: "flex", alignItems: "center" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entry.partner1.avatarUrl}
                        alt=""
                        width={38}
                        height={38}
                        className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                      />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={entry.partner2.avatarUrl}
                        alt=""
                        width={38}
                        height={38}
                        className={`mapp-avatar ${entry.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                        style={{ marginInlineStart: -10 }}
                      />
                    </div>
                    <div>
                      <strong
                        style={{
                          fontSize: 14,
                          color: entry.isRoyalGold ? "#ffe074" : "#f5f0ff",
                        }}
                      >
                        <Link href={`/moonys/u/${entry.partner1.userId}`}>
                          {entry.partner1.displayName}
                        </Link>{" "}
                        💞{" "}
                        <Link href={`/moonys/u/${entry.partner2.userId}`}>
                          {entry.partner2.displayName}
                        </Link>
                      </strong>
                      <div style={{ fontSize: 11, color: "#aaa6c4", marginTop: 2 }}>
                        {entry.ringIcon} {entry.ringName} · {entry.houseName} · Ngân hàng chung:{" "}
                        {entry.bank.toLocaleString("vi-VN")} MC
                      </div>
                    </div>
                  </div>
                  <strong
                    style={{
                      color: entry.isRoyalGold ? "#F1C40F" : "#ff96c5",
                      fontSize: 15,
                      whiteSpace: "nowrap",
                    }}
                  >
                    💖 {entry.lovePoints.toLocaleString("vi-VN")} điểm
                  </strong>
                </div>
              ))}
            </div>
          )
        ) : null}

        {tab === "winter" ? (
          data.winter.length === 0 ? (
            <p className="empty">Chưa có dữ liệu sự kiện Mùa Đông.</p>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {data.winter.map((entry) => (
                <Link
                  key={entry.userId}
                  href={`/moonys/u/${entry.userId}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    padding: "13px 15px",
                    borderRadius: 14,
                    background: "rgba(15, 17, 26, 0.58)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <strong style={{ width: 34, fontSize: 16, textAlign: "center" }}>
                      {rankMedal(entry.rank)}
                    </strong>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={entry.avatarUrl} alt="" width={40} height={40} className="mapp-avatar" />
                    <div>
                      <strong style={{ display: "block", fontSize: 14 }}>
                        {entry.displayName}{" "}
                        {entry.vipFrostFrame ? (
                          <span className="badge badge-good" style={{ marginLeft: 6 }}>
                            ❄️ Khung Băng VIP
                          </span>
                        ) : null}
                      </strong>
                      <span style={{ fontSize: 11, color: "#9c99b5" }}>
                        Đóng góp Người Tuyết: {entry.snowflakesDonated.toLocaleString("vi-VN")} ❄️ ·
                        Ném trúng: {entry.snowballsHit.toLocaleString("vi-VN")} 🎯
                      </span>
                    </div>
                  </div>
                  <strong style={{ color: "#8bd3ff", fontSize: 15, whiteSpace: "nowrap" }}>
                    ❄️ {entry.snowflakes.toLocaleString("vi-VN")}
                  </strong>
                </Link>
              ))}
            </div>
          )
        ) : null}
      </section>
    </div>
  );
}
