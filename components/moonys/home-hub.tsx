"use client";

import Link from "next/link";
import {
  AlertTriangle,
  Briefcase,
  CalendarCheck2,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Gift,
  Heart,
  Landmark,
  Snowflake,
  Sparkles,
  Trophy,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { CopyProfileButton } from "./copy-profile-button";
import { DebtClearedDialog } from "./debt-cleared-dialog";

function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "Sẵn sàng ngay";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}g ${mins}p`;
  if (mins > 0) return `${mins}p ${secs}s`;
  return `${secs}s`;
}

export function HomeHub({ initialProfile }: { initialProfile: LiveUserProfile }) {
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

  return (
    <div>
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      {profile.inDebt ? (
        <section className="mapp-debt-banner" role="alert">
          <AlertTriangle
            size={22}
            aria-hidden="true"
            style={{ color: "#E74C3C", flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <strong style={{ color: "#ffb4ae", fontSize: 15 }}>
              🔴 Tài khoản đang ghi nhận khoản nợ {profile.debtAmount.toLocaleString("vi-VN")} MoonCoin
            </strong>
            <p className="muted" style={{ margin: "6px 0 0", color: "#e5ced0", fontSize: 13 }}>
              Các bàn chơi <strong>Giao hữu miễn phí (0 MoonCoin)</strong>,{" "}
              <strong>Điểm Danh Ngày (Daily)</strong>, <strong>Làm Việc Nhanh (Work)</strong> và{" "}
              <strong>Nhập Giftcode</strong> vẫn mở hoàn toàn để bạn cày MoonCoin trả nợ. Kèo cược
              MoonCoin sẽ tự động mở khóa ngay khi số dư ví đạt <code>&ge; 0</code>.
            </p>
          </div>
        </section>
      ) : null}

      {/* Hero Profile Card */}
      <section
        className={`mapp-glass-card ${profile.role === "OWNER_BOT" ? "mapp-royal-gold" : ""}`}
        style={{ marginBottom: 18 }}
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
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={profile.avatarUrl}
              alt=""
              width={72}
              height={72}
              className={`mapp-avatar ${profile.roleBadge.tone === "gold" ? "mapp-avatar-gold" : ""}`}
            />
            <div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
                <h1 style={{ fontSize: 24, margin: 0 }}>{profile.displayName}</h1>
                <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                  {profile.roleBadge.label}
                </span>
              </div>
              <p className="muted" style={{ margin: "4px 0 0", fontSize: 12 }}>
                @{profile.username} · ID <code>{profile.userId}</code>
              </p>
            </div>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <CopyProfileButton userId={profile.userId} label="Sao chép hồ sơ" />
            <Link href={`/moonys/u/${profile.userId}`} className="mapp-btn mapp-btn-ghost">
              Xem trang công khai
            </Link>
          </div>
        </div>

        {/* Level & XP Bar */}
        <div
          style={{
            marginTop: 20,
            padding: "14px 16px",
            borderRadius: 14,
            background: "rgba(15, 17, 26, 0.58)",
            border: "1px solid rgba(200, 182, 255, 0.12)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: 13,
            }}
          >
            <strong style={{ color: "#e8dfff", display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={15} aria-hidden="true" style={{ color: "#C8B6FF" }} />
              Level {profile.level.toLocaleString("vi-VN")}
            </strong>
            <span style={{ color: "#a9a6c2", fontSize: 12 }}>
              {profile.xp.toLocaleString("vi-VN")} / {profile.xpRequired.toLocaleString("vi-VN")} EXP (
              {profile.xpProgressPercent}%)
            </span>
          </div>
          <div
            className="mapp-xp-track"
            role="progressbar"
            aria-label="Tiến độ cấp độ"
            aria-valuenow={profile.xp}
            aria-valuemin={0}
            aria-valuemax={profile.xpRequired}
          >
            <div
              className="mapp-xp-fill"
              style={{ width: `${profile.xpProgressPercent}%` }}
            />
          </div>
        </div>

        {/* 4 Key Stats */}
        <div className="metrics" style={{ marginTop: 16 }}>
          <div
            className="card metric-card"
            style={{
              background: "rgba(15, 17, 26, 0.55)",
              borderColor: profile.inDebt
                ? "rgba(231, 76, 60, 0.4)"
                : profile.infiniteBalance
                  ? "rgba(241, 196, 15, 0.45)"
                  : undefined,
            }}
          >
            <div className="metric-head">
              <span>Ví MoonCoin</span>
              <span className="metric-icon">
                <Coins size={16} aria-hidden="true" />
              </span>
            </div>
            <p
              className="metric"
              style={{
                fontSize: 22,
                color: profile.inDebt
                  ? "#ff8f85"
                  : profile.infiniteBalance
                    ? "#ffe074"
                    : "#f5f3ff",
              }}
            >
              {profile.infiniteBalance
                ? "∞ Vô Cực"
                : `${profile.wallet.toLocaleString("vi-VN")} MC`}
            </p>
            <p className="metric-detail">
              {profile.inDebt
                ? "🔴 Đang nợ — mở cày trả nợ"
                : profile.infiniteBalance
                  ? "Đặc quyền số dư vô hạn"
                  : "Đồng bộ trực tiếp với /bal"}
            </p>
          </div>

          <div className="card metric-card" style={{ background: "rgba(15, 17, 26, 0.55)" }}>
            <div className="metric-head">
              <span>Ngân Hàng Cá Nhân</span>
              <span className="metric-icon">
                <Landmark size={16} aria-hidden="true" />
              </span>
            </div>
            <p className="metric" style={{ fontSize: 22 }}>
              {profile.bank.toLocaleString("vi-VN")} MC
            </p>
            <p className="metric-detail">
              {profile.lootboxes} Hộp thú · {profile.weaponCrates} Hộp vũ khí
            </p>
          </div>

          <div className="card metric-card" style={{ background: "rgba(15, 17, 26, 0.55)" }}>
            <div className="metric-head">
              <span>Chuỗi Điểm Danh</span>
              <span className="metric-icon">
                <Flame size={16} aria-hidden="true" />
              </span>
            </div>
            <p className="metric" style={{ fontSize: 22 }}>
              {profile.dailyStreak.toLocaleString("vi-VN")} ngày
            </p>
            <p className="metric-detail">Múi giờ chuẩn Asia/Ho_Chi_Minh</p>
          </div>

          <div className="card metric-card" style={{ background: "rgba(15, 17, 26, 0.55)" }}>
            <div className="metric-head">
              <span>Bông Tuyết Mùa Đông</span>
              <span className="metric-icon">
                <Snowflake size={16} aria-hidden="true" />
              </span>
            </div>
            <p className="metric" style={{ fontSize: 22 }}>
              {profile.winter.snowflakes.toLocaleString("vi-VN")} ❄️
            </p>
            <p className="metric-detail">
              Đã góp {profile.winter.snowflakesDonated.toLocaleString("vi-VN")} ❄️ xây Người Tuyết
            </p>
          </div>
        </div>
      </section>

      {feedback ? (
        <p
          className={feedback.tone === "good" ? "success" : "error"}
          role="status"
          style={{ marginBottom: 18 }}
        >
          {feedback.text}
        </p>
      ) : null}

      <div className="mapp-grid-2">
        {/* Quick Earn Actions */}
        <section className="mapp-glass-card">
          <span className="eyebrow">KIẾM MOONCOIN TỨC THÌ</span>
          <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>Hoạt động hằng ngày</h2>
          <p className="muted" style={{ margin: "0 0 18px", fontSize: 13 }}>
            Chia sẻ chung bộ đếm thời gian với lệnh <code>/daily</code> và <code>/work</code> trên
            Discord.
          </p>

          <div style={{ display: "grid", gap: 12 }}>
            <div
              style={{
                padding: 15,
                borderRadius: 14,
                border: "1px solid rgba(200, 182, 255, 0.14)",
                background: "rgba(15, 17, 26, 0.52)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>
                  📅 Điểm Danh Ngày (Daily)
                </strong>
                <span style={{ fontSize: 12, color: "#9c99b6" }}>
                  {dailyWaitSec > 0
                    ? `Làm mới sau ${formatCountdown(dailyWaitSec)} (00:00 UTC+7)`
                    : "Nhận 500+ MoonCoin, +100 EXP & Hộp quà ngẫu nhiên"}
                </span>
              </div>
              <button
                type="button"
                className="mapp-btn mapp-btn-lav"
                disabled={busyAction !== null || dailyWaitSec > 0}
                onClick={() => runQuickEarn("daily")}
              >
                <CalendarCheck2 size={16} aria-hidden="true" />
                <span>
                  {busyAction === "daily"
                    ? "Đang nhận..."
                    : dailyWaitSec > 0
                      ? "Đã nhận hôm nay"
                      : "Điểm danh ngay"}
                </span>
              </button>
            </div>

            <div
              style={{
                padding: 15,
                borderRadius: 14,
                border: "1px solid rgba(200, 182, 255, 0.14)",
                background: "rgba(15, 17, 26, 0.52)",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <strong style={{ display: "block", fontSize: 14 }}>
                  💼 Làm Việc Nhanh (Work)
                </strong>
                <span style={{ fontSize: 12, color: "#9c99b6" }}>
                  {workWaitSec > 0
                    ? `Nghỉ giữa ca: còn ${formatCountdown(workWaitSec)}`
                    : `${profile.workTierTitle} (${profile.workJobs} ca đã làm)`}
                </span>
              </div>
              <button
                type="button"
                className="mapp-btn mapp-btn-emerald"
                disabled={busyAction !== null || workWaitSec > 0}
                onClick={() => runQuickEarn("work")}
              >
                <Briefcase size={16} aria-hidden="true" />
                <span>
                  {busyAction === "work"
                    ? "Đang làm..."
                    : workWaitSec > 0
                      ? formatCountdown(workWaitSec)
                      : "Nhận ca làm"}
                </span>
              </button>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 10,
              marginTop: 16,
              paddingTop: 14,
              borderTop: "1px solid rgba(200, 182, 255, 0.1)",
            }}
          >
            <Link href="/moonys/redeem" className="mapp-btn mapp-btn-ghost" style={{ flex: 1 }}>
              <Gift size={15} aria-hidden="true" />
              <span>Nhập Giftcode</span>
            </Link>
            <Link href="/moonys/games" className="mapp-btn mapp-btn-ghost" style={{ flex: 1 }}>
              <Gamepad2 size={15} aria-hidden="true" />
              <span>Vào Sảnh Game</span>
            </Link>
            <Link href="/moonys/leaderboard" className="mapp-btn mapp-btn-ghost" style={{ flex: 1 }}>
              <Trophy size={15} aria-hidden="true" />
              <span>Bảng Xếp Hạng</span>
            </Link>
          </div>
        </section>

        {/* Marriage Card */}
        <section
          className={`mapp-glass-card ${profile.marriage?.isRoyalGold ? "mapp-royal-gold" : ""}`}
        >
          <span
            className="eyebrow"
            style={{ color: profile.marriage?.isRoyalGold ? "#F1C40F" : undefined }}
          >
            {profile.marriage?.isRoyalGold
              ? "HOÀNG GIA MOONYS • ĐẶC QUYỀN OWNER BOT"
              : "TỔ ẤM & HÔN NHÂN"}
          </span>
          <h2 style={{ fontSize: 19, margin: "6px 0 6px" }}>Thẻ Kết Hôn</h2>

          {profile.marriage ? (
            <div style={{ marginTop: 14, display: "grid", gap: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={profile.marriage.partnerAvatarUrl}
                  alt=""
                  width={56}
                  height={56}
                  className={`mapp-avatar ${profile.marriage.isRoyalGold ? "mapp-avatar-gold" : ""}`}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: "#b6b1ce" }}>Bạn đời gắn kết</div>
                  <Link
                    href={`/moonys/u/${profile.marriage.partnerId}`}
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: profile.marriage.isRoyalGold ? "#ffe074" : "#f5f0ff",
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
                      fontSize: 12,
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

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                  gap: 10,
                }}
              >
                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "rgba(15, 17, 26, 0.55)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9c99b6", display: "block" }}>
                    Số ngày bên nhau
                  </span>
                  <strong style={{ fontSize: 16 }}>
                    {profile.marriage.daysTogether.toLocaleString("vi-VN")} ngày
                  </strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "rgba(15, 17, 26, 0.55)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9c99b6", display: "block" }}>
                    Ngân hàng chung
                  </span>
                  <strong style={{ fontSize: 16 }}>
                    {profile.marriage.coupleBank.toLocaleString("vi-VN")} MC
                  </strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "rgba(15, 17, 26, 0.55)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9c99b6", display: "block" }}>
                    Tổ ấm hiện tại
                  </span>
                  <strong style={{ fontSize: 14 }}>{profile.marriage.houseName}</strong>
                </div>

                <div
                  style={{
                    padding: "11px 13px",
                    borderRadius: 12,
                    background: "rgba(15, 17, 26, 0.55)",
                    border: "1px solid rgba(255, 255, 255, 0.08)",
                  }}
                >
                  <span style={{ fontSize: 11, color: "#9c99b6", display: "block" }}>
                    Điểm yêu thương
                  </span>
                  <strong style={{ fontSize: 14 }}>
                    💖 {profile.marriage.lovePoints.toLocaleString("vi-VN")}
                  </strong>
                </div>
              </div>
            </div>
          ) : (
            <div
              style={{
                marginTop: 14,
                padding: 20,
                borderRadius: 15,
                background: "rgba(15, 17, 26, 0.5)",
                border: "1px dashed rgba(200, 182, 255, 0.22)",
              }}
            >
              <p style={{ margin: 0, fontWeight: 700, color: "#e6dfff" }}>
                🌙 Bạn hiện đang độc thân
              </p>
              <p className="muted" style={{ margin: "6px 0 0", fontSize: 13 }}>
                Mua nhẫn cưới tại <code>/shop</code> và dùng lệnh <code>/marry @người_ấy</code>{" "}
                trên Discord để mở khóa Ngân hàng chung, nâng cấp Tổ ấm và nhận thưởng Daily đôi!
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
