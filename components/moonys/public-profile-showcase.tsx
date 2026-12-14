"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Grid3x3,
  Hash,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  Moon,
  Snowflake,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { RingTierIcon, RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { Tilt3DCard } from "@/src/components/moonys/ui/tilt-3d-card";
import { CopyProfileButton } from "./copy-profile-button";

export function PublicProfileShowcase({ profile }: { profile: LiveUserProfile }) {
  const prefersReduced = useReducedMotion();
  const isOwnerBot = profile.role === "OWNER_BOT";
  const isGold = profile.roleBadge.tone === "gold";
  const isCyan = profile.roleBadge.tone === "cyan";

  return (
    <main style={{ maxWidth: 860, marginInline: "auto", padding: "36px 18px 88px" }}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          marginBottom: 22,
          flexWrap: "wrap",
        }}
      >
        <Link href="/moonys" className="mapp-btn mapp-btn-ghost">
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Về sảnh Moonys</span>
        </Link>
        <CopyProfileButton userId={profile.userId} label="Chép link hồ sơ" />
      </div>

      <Tilt3DCard maxTilt={2} style={{ marginBottom: 20 }}>
        <SpotlightGlassCard
          beam
          variant={isOwnerBot ? "gold" : "flagship"}
          style={{ padding: 0 }}
        >
          <div
            style={{
              height: 118,
              padding: "18px 26px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              background: isOwnerBot
                ? "radial-gradient(ellipse at 85% 0%, rgba(226, 195, 117, 0.14), transparent 62%), #0E1017"
                : "radial-gradient(ellipse at 20% 0%, rgba(184, 169, 255, 0.12), transparent 60%), #0E1017",
              borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <span className="mapp-sync-pill" style={{ paddingLeft: 6 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/moonys/moonys-avatar.jpg"
                alt=""
                width={18}
                height={18}
                style={{
                  borderRadius: "50%",
                  border: "1px solid rgba(255, 255, 255, 0.18)",
                }}
              />
              <span>Hồ sơ Moonys</span>
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {profile.winter.vipFrostFrame ? (
                <span className="badge badge-aurora">
                  <Snowflake size={11} strokeWidth={1.5} aria-hidden="true" />
                  <span>Khung Tuyết VIP</span>
                </span>
              ) : null}
              {profile.winter.boughtEventRole ? (
                <span className="badge badge-good">
                  <Award size={11} strokeWidth={1.5} aria-hidden="true" />
                  <span>Huy hiệu Mùa Đông</span>
                </span>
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
                marginTop: -40,
              }}
            >
              <span
                className="mapp-avatar-ring"
                data-gold={isGold ? "true" : "false"}
                data-cyan={isCyan ? "true" : "false"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={profile.avatarUrl} alt="" width={84} height={84} />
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
                  <h1 style={{ fontSize: 25, margin: 0 }}>{profile.displayName}</h1>
                  <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                    <RoleTierIcon tier={profile.roleBadge.tier} size={12} />
                    <span>{stripEmoji(profile.roleBadge.label)}</span>
                  </span>
                </div>
                <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                  @{profile.username} · Discord ID <code>{profile.userId}</code>
                </p>
              </div>
            </div>

            <div
              style={{
                marginTop: 22,
                padding: "14px 16px",
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px solid rgba(255, 255, 255, 0.07)",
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
                    color: "#EDEDEF",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Sparkles
                    size={14}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    style={{ color: profile.infiniteExp ? "#E2C375" : "#B8A9FF" }}
                  />
                  <span>
                    Cấp{" "}
                    {profile.infiniteExp ? (
                      <InfinityIcon
                        size={15}
                        strokeWidth={1.5}
                        aria-label="Vô cực"
                        style={{ display: "inline", verticalAlign: -2, color: "#E2C375" }}
                      />
                    ) : (
                      <AnimatedNumber value={profile.level} />
                    )}
                  </span>
                </strong>
                <span className="mapp-mono" style={{ color: "#8A8F98", fontSize: 12 }}>
                  {profile.infiniteExp ? (
                    <span className="mapp-text-gold">EXP Vô hạn (100%)</span>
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
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            </div>

            <div className="mapp-grid-3" style={{ marginTop: 16 }}>
              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: "#0C0E14",
                  border: "1px solid rgba(255, 255, 255, 0.07)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: "#8A8F98",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Coins size={14} strokeWidth={1.5} aria-hidden="true" />
                  Số dư ví
                </span>
                <strong
                  style={{
                    display: "block",
                    fontSize: 20,
                    marginTop: 8,
                    color: profile.infiniteBalance
                      ? "#E2C375"
                      : profile.inDebt
                        ? "#FDA4AF"
                        : "#EDEDEF",
                  }}
                >
                  {profile.infiniteBalance ? (
                    <span className="mapp-mono mapp-text-gold inline-flex items-center gap-1.5">
                      <InfinityIcon size={18} strokeWidth={1.5} aria-hidden="true" />
                      <span>Vô hạn</span>
                    </span>
                  ) : (
                    <AnimatedNumber value={profile.wallet} suffix=" MC" />
                  )}
                </strong>
              </div>

              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: "#0C0E14",
                  border: "1px solid rgba(255, 255, 255, 0.07)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: "#8A8F98",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Flame size={14} strokeWidth={1.5} aria-hidden="true" />
                  Chuỗi điểm danh
                </span>
                <strong style={{ display: "block", fontSize: 20, marginTop: 8 }}>
                  <AnimatedNumber value={profile.dailyStreak} suffix=" ngày" />
                </strong>
              </div>

              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  background: "#0C0E14",
                  border: "1px solid rgba(255, 255, 255, 0.07)",
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    color: "#8A8F98",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <Snowflake size={14} strokeWidth={1.5} aria-hidden="true" />
                  Bông tuyết Mùa Đông
                </span>
                <strong style={{ display: "block", fontSize: 20, marginTop: 8 }}>
                  <AnimatedNumber value={profile.winter.snowflakes} />
                </strong>
              </div>
            </div>

            <div
              className="uno-profile-strip"
              aria-label="Thống kê bàn chơi"
              style={{
                background: "#0C0E14",
                border: "1px solid rgba(255, 255, 255, 0.07)",
                borderRadius: 12,
              }}
            >
              <span
                className="uno-profile-title"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#EDEDEF" }}
              >
                <Gamepad2 size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span>Thành tích bàn chơi</span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Crown size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">Elo Cờ Vua</span>
                <strong className="mapp-mono">{profile.gameHub?.chessElo ?? 1200}</strong>
                {profile.gameHub && profile.gameHub.chessGames > 0 ? (
                  <span className="muted">
                    ({profile.gameHub.chessWins}T/{profile.gameHub.chessLosses}B/{profile.gameHub.chessDraws}H)
                  </span>
                ) : null}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Layers size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">UNO</span>
                <strong className="mapp-mono">{(profile.uno?.wins ?? 0).toLocaleString("vi-VN")}</strong>
                {profile.uno && profile.uno.games > 0 ? (
                  <span className="muted">({profile.uno.winRatePercent}%)</span>
                ) : null}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Grid3x3 size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">Caro / Nối 4</span>
                <strong className="mapp-mono">
                  {((profile.gameHub?.caroWins ?? 0) + (profile.gameHub?.connect4Wins ?? 0)).toLocaleString("vi-VN")}
                </strong>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Hash size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">2048</span>
                <strong className="mapp-mono">
                  {(profile.gameHub?.best2048 ?? 0).toLocaleString("vi-VN")}
                </strong>
                {profile.gameHub && profile.gameHub.best2048Tile > 0 ? (
                  <span className="muted">(Ô {profile.gameHub.best2048Tile})</span>
                ) : null}
              </span>
            </div>
          </div>
        </SpotlightGlassCard>
      </Tilt3DCard>

      <SpotlightGlassCard
        beam={Boolean(profile.marriage)}
        variant={profile.marriage?.isRoyalGold ? "gold" : "aurora"}
      >
        <span
          className="eyebrow"
          style={{ color: profile.marriage?.isRoyalGold ? "#E2C375" : undefined }}
        >
          {profile.marriage?.isRoyalGold
            ? "NHẪN OWNER BOT · HỒ SƠ ĐÔI"
            : "CHỨNG NHẬN KẾT HÔN"}
        </span>
        <h2 style={{ fontSize: 19, margin: "6px 0 14px" }}>
          {profile.marriage?.isRoyalGold ? (
            <span className="mapp-text-gold">Tổ ấm Owner BOT</span>
          ) : (
            "Tổ ấm & Bạn đời"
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
                <img src={profile.marriage.partnerAvatarUrl} alt="" width={54} height={54} />
              </span>
              <div>
                <Link
                  href={`/moonys/u/${profile.marriage.partnerId}`}
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    color: profile.marriage.isRoyalGold ? "#E2C375" : "#EDEDEF",
                  }}
                >
                  {profile.marriage.partnerName}
                </Link>
                <div
                  style={{
                    marginTop: 4,
                    fontSize: 13,
                    color: profile.marriage.isRoyalGold ? "#E2C375" : "#C4C7CE",
                    fontWeight: 500,
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <RingTierIcon ringKey={profile.marriage.ringKey} size={13} />
                  <span>
                    {stripEmoji(profile.marriage.ringName)} · {stripEmoji(profile.marriage.houseName)}
                  </span>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: 22, flexWrap: "wrap", fontSize: 13 }}>
              <div>
                <span style={{ color: "#8A8F98", display: "block", fontSize: 11 }}>
                  Gắn bó
                </span>
                <strong>
                  <AnimatedNumber value={profile.marriage.daysTogether} suffix=" ngày" />
                </strong>
              </div>
              <div>
                <span style={{ color: "#8A8F98", display: "block", fontSize: 11 }}>
                  Quỹ chung
                </span>
                <strong>
                  <AnimatedNumber value={profile.marriage.coupleBank} suffix=" MC" />
                </strong>
              </div>
              <div>
                <span style={{ color: "#8A8F98", display: "block", fontSize: 11 }}>
                  Điểm gắn kết
                </span>
                <strong style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                  <Heart size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FDA4AF" }} />
                  <AnimatedNumber value={profile.marriage.lovePoints} />
                </strong>
              </div>
            </div>
          </div>
        ) : (
          <p
            className="muted"
            style={{ margin: 0, display: "flex", alignItems: "center", gap: 7 }}
          >
            <Moon size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>Thành viên này hiện chưa kết hôn trên máy chủ Moonys.</span>
          </p>
        )}
      </SpotlightGlassCard>
    </main>
  );
}
