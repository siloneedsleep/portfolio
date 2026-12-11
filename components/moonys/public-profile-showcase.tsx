"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, Coins, Crown, Flame, Heart, Snowflake, Sparkles } from "lucide-react";
import Link from "next/link";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { Tilt3DCard } from "@/src/components/moonys/ui/tilt-3d-card";
import { CopyProfileButton } from "./copy-profile-button";

export function PublicProfileShowcase({ profile }: { profile: LiveUserProfile }) {
  const prefersReduced = useReducedMotion();
  const isOwnerBot = profile.role === "OWNER_BOT";
  const isGold = profile.roleBadge.tone === "gold";

  return (
    <main style={{ maxWidth: 860, marginInline: "auto", padding: "32px 18px 80px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 20,
          flexWrap: "wrap",
        }}
      >
        <Link href="/moonys" className="mapp-btn mapp-btn-ghost">
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Mở Moonys Hub</span>
        </Link>
        <CopyProfileButton userId={profile.userId} label="Copy Link Hồ Sơ" />
      </div>

      {/* Main Shareable Showcase Card with Aurora Header Banner */}
      <Tilt3DCard maxTilt={3.5} style={{ marginBottom: 18 }}>
        <SpotlightGlassCard
          beam
          beamDuration={10}
          variant={isOwnerBot ? "gold" : "flagship"}
          style={{ padding: 0 }}
        >
          {/* Aurora Header Banner */}
          <div
            style={{
              height: 126,
              padding: "18px 24px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              background: isOwnerBot
                ? "radial-gradient(ellipse at 80% 20%, rgba(241, 196, 15, 0.35), transparent 60%), linear-gradient(125deg, #241C38 0%, #162044 55%, #0E1734 100%)"
                : "radial-gradient(ellipse at 20% 0%, rgba(200, 182, 255, 0.36), transparent 58%), radial-gradient(ellipse at 88% 30%, rgba(56, 189, 248, 0.34), transparent 58%), linear-gradient(125deg, #1E1748 0%, #162352 55%, #0D1938 100%)",
              borderBottom: "1px solid rgba(165, 180, 252, 0.2)",
            }}
          >
            <span className="mapp-sync-pill" style={{ paddingLeft: 6 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/moonys/moonys-avatar.jpg"
                alt=""
                width={20}
                height={20}
                style={{
                  borderRadius: "50%",
                  border: "1px solid rgba(200, 182, 255, 0.55)",
                  boxShadow: "0 0 10px rgba(99, 102, 241, 0.5)",
                }}
              />
              <span>Moonys Discord Profile</span>
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {profile.winter.vipFrostFrame ? (
                <span className="badge badge-aurora">❄️ Khung Băng Giá VIP</span>
              ) : null}
              {profile.winter.boughtEventRole ? (
                <span className="badge badge-good">⛄ Huy Hiệu Mùa Đông</span>
              ) : null}
            </div>
          </div>

          <div style={{ padding: "0 26px 26px" }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-end",
                gap: 18,
                marginTop: -42,
              }}
            >
              <span className="mapp-avatar-ring" data-gold={isGold ? "true" : "false"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={profile.avatarUrl} alt="" width={88} height={88} />
              </span>

              <div style={{ minWidth: 0, flex: 1, paddingBottom: 4 }}>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <h1 style={{ fontSize: 26, margin: 0 }}>{profile.displayName}</h1>
                  <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                    {profile.roleBadge.label}
                  </span>
                </div>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                  @{profile.username} · Discord ID <code>{profile.userId}</code>
                </p>
              </div>
            </div>

            {/* Level & XP Bar */}
            <div
              style={{
                marginTop: 22,
                padding: "15px 17px",
                borderRadius: 16,
                background: "rgba(7, 11, 26, 0.66)",
                border: "1px solid rgba(165, 180, 252, 0.18)",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  fontSize: 13,
                  gap: 8,
                  flexWrap: "wrap",
                }}
              >
                <strong
                  style={{
                    color: "#EEF2FF",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Sparkles
                    size={15}
                    aria-hidden="true"
                    style={{ color: profile.infiniteExp ? "#FDE68A" : "#38BDF8" }}
                  />
                  <span>
                    Level{" "}
                    {profile.infiniteExp ? (
                      <span className="mapp-mono mapp-text-gold">∞</span>
                    ) : (
                      <AnimatedNumber value={profile.level} />
                    )}
                  </span>
                </strong>
                <span className="mapp-mono" style={{ color: "#A5B4FC", fontSize: 12 }}>
                  {profile.infiniteExp ? (
                    <span className="mapp-text-gold">∞ / ∞ EXP (100%)</span>
                  ) : (
                    <>
                      <AnimatedNumber value={profile.xp} /> /{" "}
                      {profile.xpRequired.toLocaleString("vi-VN")} EXP ({profile.xpProgressPercent}%)
                    </>
                  )}
                </span>
              </div>
              <div className="mapp-xp-track">
                <motion.div
                  className="mapp-xp-fill"
                  initial={prefersReduced ? false : { width: 0 }}
                  animate={{ width: `${profile.xpProgressPercent}%` }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>

            {/* 3 Stat Tiles */}
            <div className="mapp-grid-3" style={{ marginTop: 16 }}>
              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  background: "rgba(8, 12, 28, 0.6)",
                  border: "1px solid rgba(165, 180, 252, 0.16)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: "#9AA5CE",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Coins size={14} aria-hidden="true" style={{ color: "#C8B6FF" }} />
                  Ví MoonCoin
                </span>
                <strong
                  style={{
                    display: "block",
                    fontSize: 20,
                    marginTop: 8,
                    color: profile.infiniteBalance
                      ? "#FDE68A"
                      : profile.inDebt
                        ? "#FDA4AF"
                        : "#FFFFFF",
                  }}
                >
                  {profile.infiniteBalance ? (
                    <span className="mapp-mono mapp-text-gold">∞ Vô Cực</span>
                  ) : (
                    <AnimatedNumber value={profile.wallet} suffix=" MC" />
                  )}
                </strong>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  background: "rgba(8, 12, 28, 0.6)",
                  border: "1px solid rgba(165, 180, 252, 0.16)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: "#9AA5CE",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Flame size={14} aria-hidden="true" style={{ color: "#38BDF8" }} />
                  Chuỗi Điểm Danh
                </span>
                <strong style={{ display: "block", fontSize: 20, marginTop: 8 }}>
                  <AnimatedNumber value={profile.dailyStreak} suffix=" ngày" />
                </strong>
              </div>

              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  background: "rgba(8, 12, 28, 0.6)",
                  border: "1px solid rgba(165, 180, 252, 0.16)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: "#9AA5CE",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Snowflake size={14} aria-hidden="true" style={{ color: "#7DD3FC" }} />
                  Mùa Đông Moonys
                </span>
                <strong
                  style={{ display: "block", fontSize: 20, marginTop: 8, color: "#BAE6FD" }}
                >
                  <AnimatedNumber value={profile.winter.snowflakes} suffix=" ❄️" />
                </strong>
              </div>
            </div>

            <div className="uno-profile-strip" aria-label="Thành tích Game Hub">
              <span className="uno-profile-title">🎮 Thành Tích Game Hub</span>
              <span>
                ♟️ Elo Cờ Vua{" "}
                <strong className="mapp-mono" style={{ color: "#38BDF8" }}>
                  {profile.gameHub?.chessElo ?? 1200}
                </strong>
                {profile.gameHub && profile.gameHub.chessGames > 0 ? (
                  <span className="muted">
                    {" "}
                    ({profile.gameHub.chessWins}T/{profile.gameHub.chessLosses}B/{profile.gameHub.chessDraws}H)
                  </span>
                ) : null}
              </span>
              <span>
                🃏 Thắng UNO{" "}
                <strong className="mapp-mono">{(profile.uno?.wins ?? 0).toLocaleString("vi-VN")}</strong>
                {profile.uno && profile.uno.games > 0 ? (
                  <span className="muted"> ({profile.uno.winRatePercent}%)</span>
                ) : null}
              </span>
              <span>
                ❌⭕ Thắng Caro / Nối 4{" "}
                <strong className="mapp-mono">
                  {((profile.gameHub?.caroWins ?? 0) + (profile.gameHub?.connect4Wins ?? 0)).toLocaleString("vi-VN")}
                </strong>
              </span>
              <span>
                🔢 Kỷ lục 2048{" "}
                <strong className="mapp-mono" style={{ color: "#FDE68A" }}>
                  {(profile.gameHub?.best2048 ?? 0).toLocaleString("vi-VN")}
                </strong>
                {profile.gameHub && profile.gameHub.best2048Tile > 0 ? (
                  <span className="muted"> (Ngọc {profile.gameHub.best2048Tile})</span>
                ) : null}
              </span>
            </div>
          </div>
        </SpotlightGlassCard>
      </Tilt3DCard>

      {/* Public Marriage Card */}
      <SpotlightGlassCard
        beam={Boolean(profile.marriage)}
        beamDuration={12}
        variant={profile.marriage?.isRoyalGold ? "gold" : "aurora"}
      >
        <span
          className="eyebrow"
          style={{ color: profile.marriage?.isRoyalGold ? "#FDE68A" : undefined }}
        >
          {profile.marriage?.isRoyalGold
            ? "HOÀNG GIA MOONYS • ĐẶC QUYỀN OWNER BOT"
            : "CHỨNG NHẬN HÔN NHÂN"}
        </span>
        <h2 style={{ fontSize: 20, margin: "6px 0 14px" }}>
          {profile.marriage?.isRoyalGold ? (
            <span className="mapp-text-gold">👑 Tổ Ấm Hoàng Gia</span>
          ) : (
            <>
              Tổ Ấm & <span className="mapp-text-gradient">Bạn Đời</span>
            </>
          )}
        </h2>

        {profile.marriage ? (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <span
                className="mapp-avatar-ring"
                data-gold={profile.marriage.isRoyalGold ? "true" : "false"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={profile.marriage.partnerAvatarUrl} alt="" width={56} height={56} />
              </span>
              <div>
                <Link
                  href={`/moonys/u/${profile.marriage.partnerId}`}
                  style={{
                    fontSize: 19,
                    fontWeight: 800,
                    color: profile.marriage.isRoyalGold ? "#FDE68A" : "#F5F7FF",
                  }}
                >
                  {profile.marriage.partnerName}
                </Link>
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    color: profile.marriage.isRoyalGold ? "#F1C40F" : "#C8B6FF",
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {profile.marriage.isRoyalGold ? (
                    <Crown size={14} aria-hidden="true" />
                  ) : (
                    <Heart size={14} aria-hidden="true" />
                  )}
                  <span>
                    {profile.marriage.ringIcon} {profile.marriage.ringName} ·{" "}
                    {profile.marriage.houseName}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 13 }}>
              <div>
                <span style={{ color: "#9AA5CE", display: "block", fontSize: 11 }}>
                  Gắn bó
                </span>
                <strong>
                  <AnimatedNumber value={profile.marriage.daysTogether} suffix=" ngày" />
                </strong>
              </div>
              <div>
                <span style={{ color: "#9AA5CE", display: "block", fontSize: 11 }}>
                  Ngân hàng chung
                </span>
                <strong>
                  <AnimatedNumber value={profile.marriage.coupleBank} suffix=" MC" />
                </strong>
              </div>
              <div>
                <span style={{ color: "#9AA5CE", display: "block", fontSize: 11 }}>
                  Điểm yêu thương
                </span>
                <strong style={{ color: "#F9A8D4" }}>
                  💖 <AnimatedNumber value={profile.marriage.lovePoints} />
                </strong>
              </div>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            🌙 Thành viên này hiện chưa kết hôn trên máy chủ Moonys.
          </p>
        )}
      </SpotlightGlassCard>
    </main>
  );
}
