import Link from "next/link";
import { ArrowLeft, Coins, Crown, Flame, Heart, Snowflake, Sparkles } from "lucide-react";
import { CopyProfileButton } from "@/components/moonys/copy-profile-button";
import {
  getLiveUserProfile,
  isValidSnowflake,
  type LiveUserProfile,
} from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ userId: string }>;
}) {
  const { userId } = await params;

  if (!isValidSnowflake(userId)) {
    return (
      <main className="login-wrap">
        <section className="mapp-glass-card" style={{ maxWidth: 460, textAlign: "center" }}>
          <span className="eyebrow">HỒ SƠ MOONYS</span>
          <h1 style={{ fontSize: 23, marginTop: 8 }}>Không tìm thấy hồ sơ thành viên</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            Discord ID <code>{userId}</code> không đúng định dạng Snowflake 64-bit.
          </p>
          <Link href="/moonys" className="mapp-btn mapp-btn-lav" style={{ marginTop: 16 }}>
            Mở Moonys Mini App
          </Link>
        </section>
      </main>
    );
  }

  let profile: LiveUserProfile | null = null;
  try {
    profile = await getLiveUserProfile({ userId });
  } catch {
    profile = null;
  }

  if (!profile) {
    return (
      <main className="login-wrap">
        <section className="mapp-glass-card" style={{ maxWidth: 460, textAlign: "center" }}>
          <span className="eyebrow">HỒ SƠ MOONYS</span>
          <h1 style={{ fontSize: 23, marginTop: 8 }}>Tạm thời chưa thể tải hồ sơ</h1>
          <p className="muted" style={{ marginTop: 10 }}>
            Máy chủ dữ liệu đang bận. Vui lòng thử tải lại sau giây lát.
          </p>
          <Link href="/moonys" className="mapp-btn mapp-btn-lav" style={{ marginTop: 16 }}>
            Về Moonys Hub
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main style={{ maxWidth: 820, marginInline: "auto", padding: "32px 18px 72px" }}>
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
          <span>Mở Moonys Mini App</span>
        </Link>
        <CopyProfileButton userId={profile.userId} label="Sao chép liên kết hồ sơ" />
      </div>

      <section
        className={`mapp-glass-card ${profile.role === "OWNER_BOT" ? "mapp-royal-gold" : ""}`}
        style={{ marginBottom: 18 }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 18 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={profile.avatarUrl}
            alt=""
            width={84}
            height={84}
            className={`mapp-avatar ${profile.roleBadge.tone === "gold" ? "mapp-avatar-gold" : ""}`}
          />
          <div style={{ minWidth: 0, flex: 1 }}>
            <span className="eyebrow">HỒ SƠ CÔNG KHAI MOONYS</span>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 10,
                marginTop: 4,
              }}
            >
              <h1 style={{ fontSize: 26, margin: 0 }}>{profile.displayName}</h1>
              <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                {profile.roleBadge.label}
              </span>
              {profile.winter.vipFrostFrame ? (
                <span className="badge badge-good">❄️ Khung Băng Giá VIP</span>
              ) : null}
              {profile.winter.boughtEventRole ? (
                <span className="badge badge-neutral">⛄ Huy Hiệu Mùa Đông</span>
              ) : null}
            </div>
            <p className="muted" style={{ margin: "5px 0 0", fontSize: 12 }}>
              Discord ID: <code>{profile.userId}</code>
            </p>
          </div>
        </div>

        {/* Level Bar */}
        <div
          style={{
            marginTop: 22,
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
              {profile.xp.toLocaleString("vi-VN")} / {profile.xpRequired.toLocaleString("vi-VN")} EXP
            </span>
          </div>
          <div className="mapp-xp-track">
            <div
              className="mapp-xp-fill"
              style={{ width: `${profile.xpProgressPercent}%` }}
            />
          </div>
        </div>

        <div className="mapp-grid-3" style={{ marginTop: 16 }}>
          <div
            style={{
              padding: 16,
              borderRadius: 15,
              background: "rgba(15, 17, 26, 0.55)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "#9f9cb8",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Coins size={14} aria-hidden="true" />
              Trạng thái MoonCoin
            </span>
            <strong
              style={{
                display: "block",
                fontSize: 19,
                marginTop: 8,
                color: profile.infiniteBalance
                  ? "#ffe074"
                  : profile.inDebt
                    ? "#ff8f85"
                    : "#f5f3ff",
              }}
            >
              {profile.infiniteBalance
                ? "∞ Vô Cực"
                : `${profile.wallet.toLocaleString("vi-VN")} MC`}
            </strong>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 15,
              background: "rgba(15, 17, 26, 0.55)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "#9f9cb8",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Flame size={14} aria-hidden="true" />
              Chuỗi Điểm Danh
            </span>
            <strong style={{ display: "block", fontSize: 19, marginTop: 8 }}>
              {profile.dailyStreak.toLocaleString("vi-VN")} ngày
            </strong>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 15,
              background: "rgba(15, 17, 26, 0.55)",
              border: "1px solid rgba(255, 255, 255, 0.08)",
            }}
          >
            <span
              style={{
                fontSize: 12,
                color: "#9f9cb8",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Snowflake size={14} aria-hidden="true" />
              Mùa Đông Moonys
            </span>
            <strong style={{ display: "block", fontSize: 19, marginTop: 8, color: "#8bd3ff" }}>
              {profile.winter.snowflakes.toLocaleString("vi-VN")} ❄️
            </strong>
          </div>
        </div>
      </section>

      {/* Public Marriage Card */}
      <section
        className={`mapp-glass-card ${profile.marriage?.isRoyalGold ? "mapp-royal-gold" : ""}`}
      >
        <span
          className="eyebrow"
          style={{ color: profile.marriage?.isRoyalGold ? "#F1C40F" : undefined }}
        >
          {profile.marriage?.isRoyalGold ? "HOÀNG GIA MOONYS" : "CHỨNG NHẬN HÔN NHÂN"}
        </span>
        <h2 style={{ fontSize: 19, margin: "6px 0 14px" }}>Tổ Ấm & Bạn Đời</h2>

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
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={profile.marriage.partnerAvatarUrl}
                alt=""
                width={56}
                height={56}
                className={`mapp-avatar ${profile.marriage.isRoyalGold ? "mapp-avatar-gold" : ""}`}
              />
              <div>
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

            <div style={{ display: "flex", gap: 18, flexWrap: "wrap", fontSize: 13 }}>
              <div>
                <span style={{ color: "#9c99b6", display: "block", fontSize: 11 }}>
                  Gắn bó
                </span>
                <strong>{profile.marriage.daysTogether.toLocaleString("vi-VN")} ngày</strong>
              </div>
              <div>
                <span style={{ color: "#9c99b6", display: "block", fontSize: 11 }}>
                  Ngân hàng chung
                </span>
                <strong>{profile.marriage.coupleBank.toLocaleString("vi-VN")} MC</strong>
              </div>
              <div>
                <span style={{ color: "#9c99b6", display: "block", fontSize: 11 }}>
                  Điểm yêu thương
                </span>
                <strong>💖 {profile.marriage.lovePoints.toLocaleString("vi-VN")}</strong>
              </div>
            </div>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            🌙 Thành viên này hiện chưa kết hôn trên máy chủ Moonys.
          </p>
        )}
      </section>
    </main>
  );
}
