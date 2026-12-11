"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  ExternalLink,
  Flame,
  Gamepad2,
  Gift,
  Grid3x3,
  Hash,
  Heart,
  Infinity as InfinityIcon,
  Landmark,
  Layers,
  Lock,
  Moon,
  Snowflake,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  RingTierIcon,
  RoleTierIcon,
  stripEmoji,
} from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { CopyProfileButton } from "./copy-profile-button";
import { DebtClearedDialog } from "./debt-cleared-dialog";
import { useDiscordPresence } from "./discord-activity-provider";

function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "Sẵn sàng";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}g ${mins}p`;
  if (mins > 0) return `${mins}p ${secs}s`;
  return `${secs}s`;
}

export function HomeHub({
  initialProfile,
  adminDenied = false,
}: {
  initialProfile: LiveUserProfile;
  adminDenied?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  useDiscordPresence({
    details: "Đang ở Sảnh Moonys",
    state: "Xem ví MoonCoin & phòng game",
  });
  const [profile, setProfile] = useState<LiveUserProfile>(initialProfile);
  const [busyAction, setBusyAction] = useState<"daily" | "work" | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: "good" | "error" } | null>(
    null,
  );
  const [debtClearedOpen, setDebtClearedOpen] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    setProfile(initialProfile);
  }, [initialProfile]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const workWaitSec = Math.max(0, profile.workReadyAtTs - nowSec);
  const dailyWaitSec = profile.dailyClaimedToday
    ? Math.max(0, profile.dailyNextResetTs - nowSec)
    : 0;

  async function runQuickEarn(kind: "daily" | "work") {
    setBusyAction(kind);
    setFeedback(null);
    try {
      const response = await fetch(`/moonys/api/economy/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        debt_cleared?: boolean;
        profile?: LiveUserProfile;
        result?: Record<string, unknown>;
      };

      if (!response.ok || !data.ok) {
        setFeedback({
          text: data.error || "Chưa thực hiện được thao tác lúc này. Bạn thử lại sau nhé.",
          tone: "error",
        });
        return;
      }

      if (data.profile) {
        setProfile(data.profile);
      }

      if (kind === "daily" && data.result) {
        const added = Number(data.result.totalCoinsAdded ?? 0).toLocaleString("vi-VN");
        const streak = Number(data.result.streak ?? 1);
        setFeedback({
          text: `Đã điểm danh ngày: +${added} MoonCoin · +${String(data.result.xpAdded ?? 100)} EXP · Chuỗi ${streak} ngày`,
          tone: "good",
        });
      } else if (kind === "work" && data.result) {
        const added = Number(data.result.totalCoinsAdded ?? 0).toLocaleString("vi-VN");
        const job = stripEmoji(String(data.result.jobTitle ?? profile.workTierTitle));
        setFeedback({
          text: `Hoàn thành ca làm (${job}): +${added} MoonCoin`,
          tone: "good",
        });
      }

      if (data.debt_cleared) {
        setDebtClearedOpen(true);
      }
    } catch {
      setFeedback({
        text: "Kết nối tới máy chủ tạm gián đoạn. Bạn thử lại nhé.",
        tone: "error",
      });
    } finally {
      setBusyAction(null);
    }
  }

  const isOwnerBot = profile.role === "OWNER_BOT";
  const isGoldAvatar = profile.roleBadge.tone === "gold";
  const isEconomyBanned = profile.botBan?.scope === "economy";

  return (
    <div>
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      {adminDenied ? (
        <p
          className="error"
          role="alert"
          style={{ marginBottom: 18, display: "flex", alignItems: "center", gap: 8 }}
        >
          <Lock size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Khu vực Quản trị chỉ mở cho Owner, Admin BOT và Quản lý Sự kiện.</span>
        </p>
      ) : null}

      {profile.inDebt ? (
        <section className="mapp-debt-banner" role="alert">
          <AlertTriangle
            size={20}
            strokeWidth={1.5}
            aria-hidden="true"
            style={{ color: "#FDA4AF", flexShrink: 0, marginTop: 2 }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ color: "#EDEDEF", fontSize: 14.5 }}>
              Tài khoản đang âm{" "}
              <span className="mapp-mono" style={{ color: "#FDA4AF" }}>
                {profile.debtAmount.toLocaleString("vi-VN")}
              </span>{" "}
              MoonCoin
            </strong>
            <p className="muted" style={{ margin: "6px 0 12px", fontSize: 13 }}>
              Các bàn chơi <strong>giao hữu 0đ</strong>, <strong>Điểm danh ngày</strong>,{" "}
              <strong>Làm việc</strong> và <strong>Đổi Giftcode</strong> vẫn hoạt động để bạn cày bù
              khoản âm. Phòng cược sẽ tự mở lại ngay khi số dư đạt <code>&ge; 0</code>.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <a
                href="#moonys-quick-earn"
                className="mapp-btn mapp-btn-emerald"
                style={{ minBlockSize: 36, padding: "6px 12px", fontSize: 12 }}
              >
                <Briefcase size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Nhận thưởng trả nợ</span>
              </a>
              <Link
                href="/moonys/redeem"
                className="mapp-btn mapp-btn-ghost"
                style={{ minBlockSize: 36, padding: "6px 12px", fontSize: 12 }}
              >
                <Gift size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Đổi Giftcode</span>
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <AnimatePresence>
        {feedback ? (
          <motion.div
            key={feedback.text}
            initial={prefersReduced ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className={feedback.tone === "good" ? "success" : "error"}
            style={{
              marginBottom: 18,
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontWeight: 500,
            }}
          >
            {feedback.tone === "good" ? (
              <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <div className="mapp-bento-home">
        {/* 1. Profile Overview Card (8 cols) */}
        <SpotlightGlassCard
          beam
          variant={isOwnerBot ? "gold" : "flagship"}
          className="mapp-col-8"
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 18,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0 }}>
              <span className="mapp-avatar-ring" data-gold={isGoldAvatar ? "true" : "false"}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={profile.avatarUrl} alt="" width={68} height={68} />
              </span>
              <div style={{ minWidth: 0 }}>
                <span className="eyebrow" style={{ color: isOwnerBot ? "#E2C375" : undefined }}>
                  {isOwnerBot ? "OWNER BOT · MOONYS" : "HỒ SƠ THÀNH VIÊN"}
                </span>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 10,
                    marginTop: 4,
                  }}
                >
                  <h1 style={{ fontSize: 23, margin: 0 }}>{profile.displayName}</h1>
                  <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                    <RoleTierIcon tier={profile.roleBadge.tier} size={12} />
                    <span>{stripEmoji(profile.roleBadge.label)}</span>
                  </span>
                </div>
                <p className="muted" style={{ margin: "5px 0 0", fontSize: 12 }}>
                  @{profile.username} · ID <code>{profile.userId}</code>
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <CopyProfileButton userId={profile.userId} label="Chép link hồ sơ" />
              <Link
                href={`/moonys/u/${profile.userId}`}
                className="mapp-btn mapp-btn-ghost"
                style={{ minBlockSize: 36, padding: "7px 12px", fontSize: 12.5 }}
              >
                <ExternalLink size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Hồ sơ công khai</span>
              </Link>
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
                gap: 8,
                flexWrap: "wrap",
                fontSize: 13,
              }}
            >
              <strong
                style={{
                  color: "#EDEDEF",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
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
            <div
              className="mapp-xp-track"
              role="progressbar"
              aria-label="Tiến độ cấp độ"
              aria-valuenow={profile.infiniteExp ? 100 : profile.xp}
              aria-valuemin={0}
              aria-valuemax={profile.infiniteExp ? 100 : profile.xpRequired}
            >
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
                padding: "13px 15px",
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px solid rgba(255, 255, 255, 0.07)",
              }}
            >
              <div className="metric-head">
                <span>Ngân hàng</span>
                <Landmark size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
              </div>
              <strong style={{ display: "block", fontSize: 18, marginTop: 6 }}>
                <AnimatedNumber value={profile.bank} suffix=" MC" />
              </strong>
              <span className="metric-detail">
                {profile.lootboxes} Hộp thú · {profile.weaponCrates} Hộp VK
              </span>
            </div>

            <div
              style={{
                padding: "13px 15px",
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px solid rgba(255, 255, 255, 0.07)",
              }}
            >
              <div className="metric-head">
                <span>Chuỗi điểm danh</span>
                <Flame size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
              </div>
              <strong style={{ display: "block", fontSize: 18, marginTop: 6 }}>
                <AnimatedNumber value={profile.dailyStreak} suffix=" ngày" />
              </strong>
              <span className="metric-detail">Làm mới 00:00 (UTC+7)</span>
            </div>

            <div
              style={{
                padding: "13px 15px",
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px solid rgba(255, 255, 255, 0.07)",
              }}
            >
              <div className="metric-head">
                <span>Bông tuyết tích lũy</span>
                <Snowflake size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
              </div>
              <strong style={{ display: "block", fontSize: 18, marginTop: 6 }}>
                <AnimatedNumber value={profile.winter.snowflakes} />
              </strong>
              <span className="metric-detail">
                Đã góp {profile.winter.snowflakesDonated.toLocaleString("vi-VN")} bông tuyết
              </span>
            </div>
          </div>
        </SpotlightGlassCard>

        {/* 2. Wallet & Single Primary CTA Card (4 cols) */}
        <SpotlightGlassCard
          variant={profile.inDebt ? "crimson" : profile.infiniteBalance ? "gold" : "aurora"}
          className="mapp-col-4"
          style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow">SỐ DƯ VÍ MOONCOIN</span>
              <span className="metric-icon">
                <Coins size={16} strokeWidth={1.5} aria-hidden="true" />
              </span>
            </div>

            <div style={{ marginTop: 20 }}>
              {profile.infiniteBalance ? (
                <div
                  className="mapp-mono mapp-text-gold"
                  style={{
                    fontSize: 30,
                    fontWeight: 600,
                    lineHeight: 1.2,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <InfinityIcon size={28} strokeWidth={1.5} aria-hidden="true" />
                  <span>Vô hạn</span>
                </div>
              ) : (
                <div
                  style={{
                    fontSize: 30,
                    fontWeight: 600,
                    lineHeight: 1.15,
                    color: profile.inDebt ? "#FDA4AF" : "#EDEDEF",
                  }}
                >
                  <AnimatedNumber value={profile.wallet} />
                  <span
                    className="mapp-mono"
                    style={{ fontSize: 13, color: "#8A8F98", marginInlineStart: 7, fontWeight: 500 }}
                  >
                    MoonCoin
                  </span>
                </div>
              )}

              <div style={{ marginTop: 12 }}>
                {profile.inDebt ? (
                  <span className="badge badge-bad">Đang âm số dư</span>
                ) : profile.infiniteBalance ? (
                  <span className="mapp-role-pill" data-tone="gold">
                    <Crown size={12} strokeWidth={1.5} aria-hidden="true" />
                    <span>Số dư không giới hạn</span>
                  </span>
                ) : (
                  <span className="mapp-sync-pill">
                    <span className="mapp-sync-dot" aria-hidden="true" />
                    <span>Đồng bộ trực tiếp với /bal</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 24,
              paddingTop: 18,
              borderTop: "1px solid rgba(255, 255, 255, 0.08)",
              display: "grid",
              gap: 8,
            }}
          >
            <Link href="/moonys/games" className="mapp-btn mapp-cta-btn">
              <Gamepad2 size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Mở Kho Trò Chơi</span>
            </Link>
            <div style={{ display: "flex", gap: 8 }}>
              <Link href="/moonys/redeem" className="mapp-btn mapp-btn-ghost" style={{ flex: 1 }}>
                <Gift size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Giftcode</span>
              </Link>
              <Link href="/moonys/leaderboard" className="mapp-btn mapp-btn-ghost" style={{ flex: 1 }}>
                <Trophy size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Xếp hạng</span>
              </Link>
            </div>
          </div>
        </SpotlightGlassCard>

        {/* 3. Quick Earn Actions (6 cols) */}
        <SpotlightGlassCard className="mapp-col-6" as="section">
          <div id="moonys-quick-earn">
            <span className="eyebrow">NHẬN THƯỞNG HÀNG NGÀY</span>
            <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>Điểm danh &amp; Nhận ca làm</h2>
            <p className="muted" style={{ margin: "0 0 18px", fontSize: 13 }}>
              Dùng chung thời gian hồi với lệnh <code>/daily</code> và <code>/work</code> trên Discord.
            </p>

            <div style={{ display: "grid", gap: 12 }}>
              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  background: "#0C0E14",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <CalendarCheck2 size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                    <strong style={{ fontSize: 14 }}>Điểm danh ngày</strong>
                    <span
                      className={`badge ${dailyWaitSec > 0 ? "badge-neutral" : "badge-good"} mapp-mono`}
                    >
                      {dailyWaitSec > 0 ? (
                        <>
                          <Clock size={11} strokeWidth={1.5} aria-hidden="true" />
                          <span>{formatCountdown(dailyWaitSec)}</span>
                        </>
                      ) : (
                        <span>Sẵn sàng</span>
                      )}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: "#8A8F98", display: "block", marginTop: 5 }}>
                    {dailyWaitSec > 0
                      ? "Đặt lại lúc 00:00 theo giờ Việt Nam"
                      : "Cộng từ 500 MoonCoin, 100 EXP và thưởng nối chuỗi"}
                  </span>
                </div>
                <button
                  type="button"
                  className="mapp-btn mapp-btn-ghost"
                  disabled={busyAction !== null || dailyWaitSec > 0 || isEconomyBanned}
                  onClick={() => runQuickEarn("daily")}
                >
                  <CalendarCheck2 size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {isEconomyBanned
                      ? "Tạm khóa"
                      : busyAction === "daily"
                        ? "Đang nhận..."
                        : dailyWaitSec > 0
                          ? "Đã nhận"
                          : "Điểm danh"}
                  </span>
                </button>
              </div>

              <div
                style={{
                  padding: 15,
                  borderRadius: 12,
                  border: "1px solid rgba(255, 255, 255, 0.08)",
                  background: "#0C0E14",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <Briefcase size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                    <strong style={{ fontSize: 14 }}>Nhận ca làm</strong>
                    <span
                      className={`badge ${workWaitSec > 0 ? "badge-neutral" : "badge-good"} mapp-mono`}
                    >
                      {workWaitSec > 0 ? (
                        <>
                          <Clock size={11} strokeWidth={1.5} aria-hidden="true" />
                          <span>{formatCountdown(workWaitSec)}</span>
                        </>
                      ) : (
                        <span>Sẵn sàng</span>
                      )}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: "#8A8F98", display: "block", marginTop: 5 }}>
                    {stripEmoji(profile.workTierTitle)} · Đã làm {profile.workJobs.toLocaleString("vi-VN")} ca
                  </span>
                </div>
                <button
                  type="button"
                  className="mapp-btn mapp-btn-ghost"
                  disabled={busyAction !== null || workWaitSec > 0 || isEconomyBanned}
                  onClick={() => runQuickEarn("work")}
                >
                  <Briefcase size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {isEconomyBanned
                      ? "Tạm khóa"
                      : busyAction === "work"
                        ? "Đang làm..."
                        : workWaitSec > 0
                          ? formatCountdown(workWaitSec)
                          : "Làm việc"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </SpotlightGlassCard>

        {/* 4. Marriage Certificate Card (6 cols) */}
        <SpotlightGlassCard
          beam={Boolean(profile.marriage)}
          variant={profile.marriage?.isRoyalGold ? "gold" : "aurora"}
          className="mapp-col-6"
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
              <span className="mapp-text-gold">Thẻ Kết Hôn Owner BOT</span>
            ) : (
              "Tổ ấm & Bạn đời"
            )}
          </h2>

          {profile.marriage ? (
            <div style={{ display: "grid", gap: 15 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <span
                  className="mapp-avatar-ring"
                  data-gold={profile.marriage.isRoyalGold ? "true" : "false"}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={profile.marriage.partnerAvatarUrl} alt="" width={54} height={54} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11.5, color: "#8A8F98" }}>Bạn đời</div>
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
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12.5,
                      color: profile.marriage.isRoyalGold ? "#E2C375" : "#C4C7CE",
                      fontWeight: 500,
                    }}
                  >
                    <RingTierIcon ringKey={profile.marriage.ringKey} size={13} />
                    <span>{stripEmoji(profile.marriage.ringName)}</span>
                  </div>
                </div>
              </div>

              <div className="mapp-grid-2" style={{ gap: 10 }}>
                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "#0C0E14",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#8A8F98", display: "block" }}>
                    Số ngày gắn bó
                  </span>
                  <strong style={{ fontSize: 15.5 }}>
                    <AnimatedNumber value={profile.marriage.daysTogether} suffix=" ngày" />
                  </strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "#0C0E14",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#8A8F98", display: "block" }}>
                    Quỹ chung cặp đôi
                  </span>
                  <strong style={{ fontSize: 15.5 }}>
                    <AnimatedNumber value={profile.marriage.coupleBank} suffix=" MC" />
                  </strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "#0C0E14",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#8A8F98", display: "block" }}>
                    Cấp nhà hiện tại
                  </span>
                  <strong style={{ fontSize: 14 }}>{stripEmoji(profile.marriage.houseName)}</strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "#0C0E14",
                    border: "1px solid rgba(255, 255, 255, 0.07)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#8A8F98", display: "block" }}>
                    Điểm gắn kết
                  </span>
                  <strong
                    style={{
                      fontSize: 15,
                      color: "#EDEDEF",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                    }}
                  >
                    <Heart size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FDA4AF" }} />
                    <AnimatedNumber value={profile.marriage.lovePoints} />
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: 20,
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px dashed rgba(255, 255, 255, 0.12)",
              }}
            >
              <p
                style={{
                  margin: 0,
                  fontWeight: 600,
                  color: "#EDEDEF",
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                }}
              >
                <Moon size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span>Chưa đăng ký kết hôn trên server</span>
              </p>
              <p className="muted" style={{ margin: "7px 0 0", fontSize: 13 }}>
                Mua nhẫn tại <code>/shop</code> và dùng lệnh <code>/marry @người_ấy</code> trên
                Discord để mở quỹ chung, nâng cấp nhà và nhận thưởng điểm danh đôi.
              </p>
            </div>
          )}
        </SpotlightGlassCard>

        {/* 5. Game Hub Stats Strip (12 cols) */}
        <SpotlightGlassCard style={{ gridColumn: "1 / -1", padding: "16px 20px" }} as="section">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 20px" }}>
              <strong
                style={{
                  color: "#EDEDEF",
                  fontSize: 13.5,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
                }}
              >
                <Gamepad2 size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span>Thống kê bàn chơi</span>
              </strong>
              <span style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Crown size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">Elo Cờ Vua:</span>
                <strong className="mapp-mono">{profile.gameHub?.chessElo ?? 1200}</strong>
              </span>
              <span style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Layers size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">Thắng UNO:</span>
                <strong className="mapp-mono">{(profile.uno?.wins ?? 0).toLocaleString("vi-VN")}</strong>
              </span>
              <span style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Grid3x3 size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">Caro &amp; Nối 4:</span>
                <strong className="mapp-mono">
                  {((profile.gameHub?.caroWins ?? 0) + (profile.gameHub?.connect4Wins ?? 0)).toLocaleString("vi-VN")}
                </strong>
              </span>
              <span style={{ fontSize: 13, display: "inline-flex", alignItems: "center", gap: 5 }}>
                <Hash size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                <span className="muted">Điểm 2048:</span>
                <strong className="mapp-mono">
                  {(profile.gameHub?.best2048 ?? 0).toLocaleString("vi-VN")}
                </strong>
              </span>
            </div>

            <Link href="/moonys/games" className="mapp-btn mapp-btn-ghost" style={{ minBlockSize: 36 }}>
              <Gamepad2 size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Danh sách phòng chơi</span>
            </Link>
          </div>
        </SpotlightGlassCard>
      </div>
    </div>
  );
}
