"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  Coins,
  Crown,
  ExternalLink,
  Flame,
  Gamepad2,
  Gift,
  Heart,
  Landmark,
  PartyPopper,
  Snowflake,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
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
    details: "Đang dạo Sảnh Moonys Hub",
    state: "Chọn trò chơi & nhiệm vụ",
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
          text: data.error || "Chưa thể thực hiện thao tác. Vui lòng thử lại.",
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
          text: `📅 Điểm danh thành công! +${added} MoonCoin · +${String(data.result.xpAdded ?? 100)} EXP · Chuỗi ${streak} ngày 🔥`,
          tone: "good",
        });
      } else if (kind === "work" && data.result) {
        const added = Number(data.result.totalCoinsAdded ?? 0).toLocaleString("vi-VN");
        const job = String(data.result.jobTitle ?? profile.workTierTitle);
        setFeedback({
          text: `💼 Hoàn thành ca làm (${job})! +${added} MoonCoin`,
          tone: "good",
        });
      }

      if (data.debt_cleared) {
        setDebtClearedOpen(true);
      }
    } catch {
      setFeedback({
        text: "Mất kết nối tạm thời với máy chủ Moonys. Vui lòng thử lại.",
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
        <p className="error" role="alert" style={{ marginBottom: 16 }}>
          🔒 Bạn không có quyền truy cập khu vực Quản Trị (chỉ dành cho Owner, Admin BOT hoặc Quản Lý Sự Kiện).
        </p>
      ) : null}

      {/* Debt Lockdown Banner */}
      {profile.inDebt ? (
        <section className="mapp-debt-banner" role="alert">
          <AlertTriangle
            size={22}
            aria-hidden="true"
            style={{ color: "#F43F5E", flexShrink: 0, marginTop: 2 }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ color: "#FECDD3", fontSize: 15 }}>
              🔴 Tài khoản đang mang khoản nợ{" "}
              <span className="mapp-mono">{profile.debtAmount.toLocaleString("vi-VN")}</span> MoonCoin
            </strong>
            <p className="muted" style={{ margin: "6px 0 12px", color: "#F3D3DB", fontSize: 13 }}>
              Các bàn chơi <strong>Giao hữu miễn phí (0đ)</strong>,{" "}
              <strong>Điểm Danh Ngày</strong>, <strong>Làm Việc Nhanh</strong> và{" "}
              <strong>Kho Giftcode</strong> vẫn mở hoàn toàn để bạn cày MoonCoin trả nợ. Kèo cược
              MoonCoin sẽ tự động mở khóa ngay khi ví đạt <code>&ge; 0</code>.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <a href="#moonys-quick-earn" className="mapp-btn mapp-btn-emerald" style={{ minBlockSize: 36, padding: "6px 12px", fontSize: 12 }}>
                <Briefcase size={14} aria-hidden="true" />
                <span>Cày trả nợ ngay</span>
              </a>
              <Link href="/moonys/redeem" className="mapp-btn mapp-btn-ghost" style={{ minBlockSize: 36, padding: "6px 12px", fontSize: 12 }}>
                <Gift size={14} aria-hidden="true" />
                <span>Nhập Giftcode trả nợ</span>
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      {/* Animated Toast / Reward Celebration */}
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
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontWeight: 600,
            }}
          >
            {feedback.tone === "good" ? <PartyPopper size={17} aria-hidden="true" /> : null}
            <span>{feedback.text}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main Bento Grid */}
      <div className="mapp-bento-home">
        {/* 1. Hero Profile Card (8 cols) */}
        <SpotlightGlassCard
          beam
          beamDuration={11}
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
                <img src={profile.avatarUrl} alt="" width={72} height={72} />
              </span>
              <div style={{ minWidth: 0 }}>
                <span className="eyebrow" style={{ color: isOwnerBot ? "#FDE68A" : undefined }}>
                  {isOwnerBot ? "MOONYS SUPREME CREATOR" : "HỒ SƠ ÁNH TRĂNG"}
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
                  <h1 style={{ fontSize: 24, margin: 0 }}>{profile.displayName}</h1>
                  <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                    {profile.roleBadge.label}
                  </span>
                </div>
                <p className="muted" style={{ margin: "5px 0 0", fontSize: 12 }}>
                  @{profile.username} · ID <code>{profile.userId}</code>
                </p>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
              <CopyProfileButton userId={profile.userId} label="Copy Link Hồ Sơ" />
              <Link
                href={`/moonys/u/${profile.userId}`}
                className="mapp-btn mapp-btn-ghost"
                style={{ minBlockSize: 38, padding: "8px 13px", fontSize: 12.5 }}
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>Trang công khai</span>
              </Link>
            </div>
          </div>

          {/* Animated Level & XP Progress */}
          <div
            style={{
              marginTop: 22,
              padding: "15px 17px",
              borderRadius: 16,
              background: "rgba(7, 11, 26, 0.64)",
              border: "1px solid rgba(165, 180, 252, 0.18)",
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
                  color: "#EEF2FF",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 7,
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
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>

          {/* 3 Compact Secondary Counters */}
          <div className="mapp-grid-3" style={{ marginTop: 14 }}>
            <div
              style={{
                padding: "13px 15px",
                borderRadius: 15,
                background: "rgba(8, 12, 28, 0.58)",
                border: "1px solid rgba(165, 180, 252, 0.14)",
              }}
            >
              <div className="metric-head">
                <span>Ngân Hàng</span>
                <Landmark size={15} aria-hidden="true" style={{ color: "#818CF8" }} />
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
                borderRadius: 15,
                background: "rgba(8, 12, 28, 0.58)",
                border: "1px solid rgba(165, 180, 252, 0.14)",
              }}
            >
              <div className="metric-head">
                <span>Chuỗi Daily</span>
                <Flame size={15} aria-hidden="true" style={{ color: "#38BDF8" }} />
              </div>
              <strong style={{ display: "block", fontSize: 18, marginTop: 6 }}>
                <AnimatedNumber value={profile.dailyStreak} suffix=" ngày" />
              </strong>
              <span className="metric-detail">Múi giờ Asia/Ho_Chi_Minh</span>
            </div>

            <div
              style={{
                padding: "13px 15px",
                borderRadius: 15,
                background: "rgba(8, 12, 28, 0.58)",
                border: "1px solid rgba(165, 180, 252, 0.14)",
              }}
            >
              <div className="metric-head">
                <span>Mùa Đông</span>
                <Snowflake size={15} aria-hidden="true" style={{ color: "#7DD3FC" }} />
              </div>
              <strong style={{ display: "block", fontSize: 18, marginTop: 6, color: "#BAE6FD" }}>
                <AnimatedNumber value={profile.winter.snowflakes} suffix=" ❄️" />
              </strong>
              <span className="metric-detail">
                Đã góp {profile.winter.snowflakesDonated.toLocaleString("vi-VN")} ❄️
              </span>
            </div>
          </div>
        </SpotlightGlassCard>

        {/* 2. Wallet & Debt Status Card (4 cols) */}
        <SpotlightGlassCard
          variant={profile.inDebt ? "crimson" : profile.infiniteBalance ? "gold" : "aurora"}
          className="mapp-col-4"
          style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
        >
          <div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span className="eyebrow">VÍ MOONCOIN TRỰC TUYẾN</span>
              <span className="metric-icon">
                <Coins size={17} aria-hidden="true" />
              </span>
            </div>

            <div style={{ marginTop: 18 }}>
              {profile.infiniteBalance ? (
                <div
                  className="mapp-mono mapp-text-gold"
                  style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.15 }}
                >
                  ∞ Vô Cực
                </div>
              ) : (
                <div
                  style={{
                    fontSize: 32,
                    fontWeight: 800,
                    lineHeight: 1.15,
                    color: profile.inDebt ? "#FDA4AF" : "#FFFFFF",
                  }}
                >
                  <AnimatedNumber value={profile.wallet} />
                  <span style={{ fontSize: 15, color: "#A5B4FC", marginInlineStart: 6 }}>
                    MoonCoin
                  </span>
                </div>
              )}

              <div style={{ marginTop: 10 }}>
                {profile.inDebt ? (
                  <span className="badge badge-bad">🔴 Đang Nợ — Ưu tiên cày trả nợ</span>
                ) : profile.infiniteBalance ? (
                  <span className="mapp-role-pill" data-tone="gold">
                    👑 Đặc quyền số dư vô hạn
                  </span>
                ) : (
                  <span className="mapp-sync-pill">
                    <span className="mapp-sync-dot" aria-hidden="true" />
                    Đồng bộ 2 chiều với /bal
                  </span>
                )}
              </div>
            </div>
          </div>

          <div
            style={{
              marginTop: 22,
              paddingTop: 16,
              borderTop: "1px solid rgba(165, 180, 252, 0.16)",
              display: "grid",
              gap: 8,
            }}
          >
            <div style={{ display: "flex", gap: 8 }}>
              <Link href="/moonys/redeem" className="mapp-btn mapp-btn-lav" style={{ flex: 1 }}>
                <Gift size={15} aria-hidden="true" />
                <span>Giftcode</span>
              </Link>
              <Link href="/moonys/games" className="mapp-btn mapp-btn-ghost" style={{ flex: 1 }}>
                <Gamepad2 size={15} aria-hidden="true" />
                <span>Game Hub</span>
              </Link>
            </div>
            <Link href="/moonys/leaderboard" className="mapp-btn mapp-btn-ghost">
              <Trophy size={15} aria-hidden="true" />
              <span>Xem Bảng Xếp Hạng Server</span>
            </Link>
          </div>
        </SpotlightGlassCard>

        {/* 3. Quick Earn Actions (6 cols) */}
        <SpotlightGlassCard className="mapp-col-6" as="section">
          <div id="moonys-quick-earn">
            <span className="eyebrow">THAO TÁC KIẾM TIỀN NHANH</span>
            <h2 style={{ fontSize: 20, margin: "6px 0 6px" }}>
              Nhận thưởng <span className="mapp-text-gradient">MoonCoin</span> tức thì
            </h2>
            <p className="muted" style={{ margin: "0 0 18px", fontSize: 13 }}>
              Chia sẻ chung cooldown thời gian thực với lệnh <code>/daily</code> và{" "}
              <code>/work</code> trên Discord.
            </p>

            <div style={{ display: "grid", gap: 12 }}>
              {/* Daily Card */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  border: "1px solid rgba(165, 180, 252, 0.2)",
                  background:
                    "linear-gradient(135deg, rgba(139, 92, 246, 0.11), rgba(8, 12, 28, 0.65))",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 14.5 }}>📅 Điểm Danh Ngày</strong>
                    <span
                      className={`badge ${dailyWaitSec > 0 ? "badge-neutral" : "badge-good"} mapp-mono`}
                    >
                      {dailyWaitSec > 0 ? `⏳ ${formatCountdown(dailyWaitSec)}` : "● Sẵn sàng"}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: "#9CA7D0", display: "block", marginTop: 4 }}>
                    {dailyWaitSec > 0
                      ? "Làm mới lúc 00:00 (Asia/Ho_Chi_Minh)"
                      : "Nhận 500+ MoonCoin, +100 EXP & Hộp quà chuỗi ngày"}
                  </span>
                </div>
                <button
                  type="button"
                  className="mapp-btn mapp-btn-lav"
                  disabled={busyAction !== null || dailyWaitSec > 0 || isEconomyBanned}
                  onClick={() => runQuickEarn("daily")}
                >
                  <CalendarCheck2 size={16} aria-hidden="true" />
                  <span>
                    {isEconomyBanned
                      ? "Đang khóa Economy"
                      : busyAction === "daily"
                        ? "Đang nhận..."
                        : dailyWaitSec > 0
                          ? "Đã điểm danh"
                          : "Điểm danh ngay"}
                  </span>
                </button>
              </div>

              {/* Work Card */}
              <div
                style={{
                  padding: 16,
                  borderRadius: 16,
                  border: "1px solid rgba(56, 189, 248, 0.22)",
                  background:
                    "linear-gradient(135deg, rgba(56, 189, 248, 0.1), rgba(8, 12, 28, 0.65))",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <strong style={{ fontSize: 14.5 }}>💼 Làm Việc Nhanh</strong>
                    <span
                      className={`badge ${workWaitSec > 0 ? "badge-neutral" : "badge-good"} mapp-mono`}
                    >
                      {workWaitSec > 0 ? `⏳ ${formatCountdown(workWaitSec)}` : "● Sẵn sàng"}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: "#9CA7D0", display: "block", marginTop: 4 }}>
                    {profile.workTierTitle} · Đã hoàn thành {profile.workJobs.toLocaleString("vi-VN")} ca
                  </span>
                </div>
                <button
                  type="button"
                  className="mapp-btn mapp-btn-emerald"
                  disabled={busyAction !== null || workWaitSec > 0 || isEconomyBanned}
                  onClick={() => runQuickEarn("work")}
                >
                  <Briefcase size={16} aria-hidden="true" />
                  <span>
                    {isEconomyBanned
                      ? "Đang khóa Economy"
                      : busyAction === "work"
                        ? "Đang làm..."
                        : workWaitSec > 0
                          ? formatCountdown(workWaitSec)
                          : "Nhận ca làm"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </SpotlightGlassCard>

        {/* 4. Marriage Certificate Card (6 cols) */}
        <SpotlightGlassCard
          beam={Boolean(profile.marriage)}
          beamDuration={12}
          variant={profile.marriage?.isRoyalGold ? "gold" : "aurora"}
          className="mapp-col-6"
        >
          <span
            className="eyebrow"
            style={{ color: profile.marriage?.isRoyalGold ? "#FDE68A" : undefined }}
          >
            {profile.marriage?.isRoyalGold
              ? "HOÀNG GIA MOONYS • ĐẶC QUYỀN OWNER BOT"
              : "GIẤY CHỨNG NHẬN KẾT HÔN"}
          </span>
          <h2 style={{ fontSize: 20, margin: "6px 0 12px" }}>
            {profile.marriage?.isRoyalGold ? (
              <span className="mapp-text-gold">👑 Thẻ Kết Hôn Hoàng Gia</span>
            ) : (
              <>
                Thẻ <span className="mapp-text-gradient">Kết Hôn</span> & Tổ Ấm
              </>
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
                  <img src={profile.marriage.partnerAvatarUrl} alt="" width={56} height={56} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 11.5, color: "#9CA7D0" }}>Bạn đời gắn kết</div>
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
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      fontSize: 12.5,
                      color: profile.marriage.isRoyalGold ? "#F1C40F" : "#C8B6FF",
                      fontWeight: 700,
                    }}
                  >
                    {profile.marriage.isRoyalGold ? (
                      <Crown size={14} aria-hidden="true" />
                    ) : (
                      <Heart size={14} aria-hidden="true" />
                    )}
                    <span>
                      {profile.marriage.ringIcon} {profile.marriage.ringName}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mapp-grid-2" style={{ gap: 10 }}>
                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 13,
                    background: "rgba(8, 12, 28, 0.58)",
                    border: "1px solid rgba(165, 180, 252, 0.14)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9AA5CE", display: "block" }}>
                    Số ngày bên nhau
                  </span>
                  <strong style={{ fontSize: 16 }}>
                    <AnimatedNumber value={profile.marriage.daysTogether} suffix=" ngày" />
                  </strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 13,
                    background: "rgba(8, 12, 28, 0.58)",
                    border: "1px solid rgba(165, 180, 252, 0.14)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9AA5CE", display: "block" }}>
                    Ngân hàng chung
                  </span>
                  <strong style={{ fontSize: 16 }}>
                    <AnimatedNumber value={profile.marriage.coupleBank} suffix=" MC" />
                  </strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 13,
                    background: "rgba(8, 12, 28, 0.58)",
                    border: "1px solid rgba(165, 180, 252, 0.14)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9AA5CE", display: "block" }}>
                    Tổ ấm hiện tại
                  </span>
                  <strong style={{ fontSize: 14 }}>{profile.marriage.houseName}</strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 13,
                    background: "rgba(8, 12, 28, 0.58)",
                    border: "1px solid rgba(165, 180, 252, 0.14)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9AA5CE", display: "block" }}>
                    Điểm yêu thương
                  </span>
                  <strong style={{ fontSize: 15, color: "#F9A8D4" }}>
                    💖 <AnimatedNumber value={profile.marriage.lovePoints} />
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: 22,
                borderRadius: 16,
                background: "rgba(8, 12, 28, 0.55)",
                border: "1px dashed rgba(165, 180, 252, 0.26)",
              }}
            >
              <p style={{ margin: 0, fontWeight: 700, color: "#E8ECFF" }}>
                🌙 Bạn hiện đang độc thân dưới ánh trăng
              </p>
              <p className="muted" style={{ margin: "7px 0 0", fontSize: 13 }}>
                Sắm nhẫn cưới tại <code>/shop</code> và cầu hôn bằng{" "}
                <code>/marry @người_ấy</code> trên Discord để mở khóa Ngân hàng chung, nâng cấp Tổ
                ấm và cộng thưởng Daily đôi!
              </p>
            </div>
          )}
        </SpotlightGlassCard>

        {/* 5. Game Hub Achievements Strip (12 cols) */}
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
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 18px" }}>
              <strong style={{ color: "#C8B6FF", fontSize: 14.5 }}>🎮 Thành Tích Game Hub</strong>
              <span style={{ fontSize: 13 }}>
                ♟️ Elo Cờ Vua:{" "}
                <strong className="mapp-mono" style={{ color: "#38BDF8" }}>
                  {profile.gameHub?.chessElo ?? 1200}
                </strong>
              </span>
              <span style={{ fontSize: 13 }}>
                🃏 Thắng UNO:{" "}
                <strong className="mapp-mono">{(profile.uno?.wins ?? 0).toLocaleString("vi-VN")}</strong>
              </span>
              <span style={{ fontSize: 13 }}>
                ❌⭕ Caro & Nối 4:{" "}
                <strong className="mapp-mono">
                  {((profile.gameHub?.caroWins ?? 0) + (profile.gameHub?.connect4Wins ?? 0)).toLocaleString("vi-VN")}
                </strong>{" "}
                thắng
              </span>
              <span style={{ fontSize: 13 }}>
                🔢 Kỷ lục 2048:{" "}
                <strong className="mapp-mono" style={{ color: "#FDE68A" }}>
                  {(profile.gameHub?.best2048 ?? 0).toLocaleString("vi-VN")}
                </strong>
              </span>
            </div>

            <Link href="/moonys/games" className="mapp-btn mapp-btn-lav" style={{ minBlockSize: 36 }}>
              <Gamepad2 size={15} aria-hidden="true" />
              <span>Vào Sảnh Game Hub</span>
            </Link>
          </div>
        </SpotlightGlassCard>
      </div>
    </div>
  );
}
