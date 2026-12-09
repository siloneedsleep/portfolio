"use client";

import { AlertOctagon, Clock, Coins, ShieldAlert, Unlock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { BotBanInfo } from "@/src/lib/bot-ban";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

export function formatBanCountdownVi(expiresAt: number | null, nowSec: number): string {
  if (expiresAt === null || expiresAt <= 0) {
    return "♾️ Vĩnh viễn";
  }
  const diff = Math.max(0, Math.floor(expiresAt - nowSec));
  if (diff <= 0) {
    return "00:00 (Đã hết hạn — đang mở khóa...)";
  }
  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return `${days}d ${pad(hours)}g ${pad(mins)}p ${pad(secs)}s`;
  }
  return `${pad(hours)}g ${pad(mins)}p ${pad(secs)}s`;
}

export function FullBotBanLockCard({
  ban,
  isAdmin = false,
}: {
  ban: BotBanInfo;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const refreshedRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = Math.floor(Date.now() / 1000);
      setNowSec(next);
      if (
        ban.expiresAt !== null &&
        ban.expiresAt > 0 &&
        next >= ban.expiresAt &&
        !refreshedRef.current
      ) {
        refreshedRef.current = true;
        router.refresh();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ban.expiresAt, router]);

  return (
    <div style={{ maxWidth: 680, marginInline: "auto", paddingTop: 28, paddingBottom: 32 }}>
      <SpotlightGlassCard
        variant="crimson"
        beam
        beamDuration={9}
        style={{
          padding: 28,
          border: "1px solid rgba(244, 63, 94, 0.55)",
          boxShadow:
            "0 0 42px rgba(225, 29, 72, 0.24), inset 0 1px 0 rgba(254, 205, 211, 0.2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
          <span
            aria-hidden="true"
            style={{
              width: 54,
              height: 54,
              borderRadius: 16,
              display: "grid",
              placeItems: "center",
              background:
                "linear-gradient(135deg, rgba(244, 63, 94, 0.32), rgba(139, 92, 246, 0.24))",
              border: "1px solid rgba(251, 113, 133, 0.55)",
              color: "#FDA4AF",
              flexShrink: 0,
            }}
          >
            <AlertOctagon size={28} />
          </span>
          <div>
            <span className="eyebrow" style={{ color: "#FDA4AF" }}>
              MOONYS GUARD • TÀI KHOẢN BỊ KHÓA TRUY CẬP
            </span>
            <h1 style={{ fontSize: 22, margin: "4px 0 0", color: "#FFF1F2" }}>
              🚫 Tài Khoản Đã Bị Cấm Sử Dụng Moonys BOT &amp; Mini App
            </h1>
          </div>
        </div>

        <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#FECDD3", lineHeight: 1.6 }}>
          Tài khoản Discord của bạn hiện đang chịu lệnh hạn chế đồng bộ trực tiếp từ hệ thống bảo vệ{" "}
          <strong>Moonys BOT</strong>. Toàn bộ thao tác lệnh Discord, nhận thưởng và sảnh trò chơi
          tạm thời bị vô hiệu hóa cho đến khi hết hạn cấm.
        </p>

        <div
          style={{
            display: "grid",
            gap: 12,
            padding: 18,
            borderRadius: 16,
            background: "rgba(15, 7, 24, 0.72)",
            border: "1px solid rgba(244, 63, 94, 0.35)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 12.5, color: "#F9A8D4" }}>Phạm vi hạn chế</span>
            <span className="badge badge-bad" style={{ fontSize: 12 }}>
              🚫 Ban Full (Toàn bộ Bot &amp; Mini App)
            </span>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(244, 63, 94, 0.18)",
              paddingTop: 11,
              display: "grid",
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12.5, color: "#F9A8D4" }}>Lý do ghi nhận</span>
            <strong style={{ fontSize: 14.5, color: "#FFF1F2" }}>{ban.reason}</strong>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(244, 63, 94, 0.18)",
              paddingTop: 11,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div>
              <span style={{ fontSize: 12.5, color: "#F9A8D4", display: "block" }}>
                Thời hạn mở khóa tự động
              </span>
              <span style={{ fontSize: 12, color: "#FDA4AF" }}>
                {ban.expiresAt
                  ? `Mở khóa lúc ${new Date(ban.expiresAt * 1000).toLocaleString("vi-VN")}`
                  : "Áp dụng không thời hạn cho đến khi Quản trị viên gỡ cấm"}
              </span>
            </div>

            <span
              className="mapp-mono"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "8px 13px",
                borderRadius: 12,
                background: "rgba(244, 63, 94, 0.2)",
                border: "1px solid rgba(251, 113, 133, 0.5)",
                color: "#FFE4E6",
                fontWeight: 700,
                fontSize: 14,
              }}
            >
              <Clock size={15} aria-hidden="true" />
              <span>{formatBanCountdownVi(ban.expiresAt, nowSec)}</span>
            </span>
          </div>
        </div>

        <div
          style={{
            marginTop: 18,
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <span style={{ fontSize: 12, color: "#F3D3DB" }}>
            Nếu bạn cho rằng đây là nhầm lẫn, vui lòng liên hệ đội ngũ Quản trị tại máy chủ Discord
            Moonys.
          </span>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="mapp-btn mapp-btn-ghost"
              onClick={() => router.refresh()}
              style={{ minBlockSize: 38, fontSize: 12.5 }}
            >
              <Unlock size={14} aria-hidden="true" />
              <span>Kiểm tra lại trạng thái</span>
            </button>
            {isAdmin ? (
              <Link
                href="/moonys/admin"
                className="mapp-btn mapp-btn-lav"
                style={{ minBlockSize: 38, fontSize: 12.5 }}
              >
                <span>Mở Trung Tâm Quản Trị</span>
              </Link>
            ) : null}
          </div>
        </div>
      </SpotlightGlassCard>
    </div>
  );
}

export function EconomyBotBanBanner({ ban }: { ban: BotBanInfo }) {
  const router = useRouter();
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));
  const refreshedRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = Math.floor(Date.now() / 1000);
      setNowSec(next);
      if (
        ban.expiresAt !== null &&
        ban.expiresAt > 0 &&
        next >= ban.expiresAt &&
        !refreshedRef.current
      ) {
        refreshedRef.current = true;
        router.refresh();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [ban.expiresAt, router]);

  return (
    <section
      className="mapp-debt-banner"
      role="alert"
      style={{
        marginBottom: 18,
        background:
          "linear-gradient(135deg, rgba(225, 29, 72, 0.2) 0%, rgba(88, 28, 135, 0.24) 100%)",
        border: "1px solid rgba(251, 113, 133, 0.5)",
      }}
    >
      <ShieldAlert
        size={22}
        aria-hidden="true"
        style={{ color: "#FB7185", flexShrink: 0, marginTop: 2 }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <strong style={{ color: "#FFE4E6", fontSize: 15 }}>
            🚫 Tài khoản đang bị Ban Economy (Khóa tính năng Kinh Tế &amp; Cược MoonCoin)
          </strong>
          <span
            className="badge badge-bad mapp-mono"
            style={{ fontSize: 12, padding: "5px 10px" }}
          >
            <Clock size={12} aria-hidden="true" />
            <span>{formatBanCountdownVi(ban.expiresAt, nowSec)}</span>
          </span>
        </div>

        <p className="muted" style={{ margin: "6px 0 0", color: "#FECDD3", fontSize: 13 }}>
          <strong>Lý do:</strong> {ban.reason}
          {ban.expiresAt
            ? ` · Mở khóa lúc ${new Date(ban.expiresAt * 1000).toLocaleString("vi-VN")}.`
            : " · Thời hạn: Vĩnh viễn."}{" "}
          Các thao tác <strong>Daily</strong>, <strong>Work</strong>, <strong>Giftcode</strong> và{" "}
          <strong>Kèo cược MoonCoin</strong> đang tạm khóa — bạn vẫn có thể chơi{" "}
          <strong style={{ color: "#A7F3D0" }}>
            <Coins size={12} style={{ verticalAlign: -1 }} /> Giao hữu miễn phí (0đ)
          </strong>{" "}
          và xem Bảng Xếp Hạng / Hồ Sơ bình thường.
        </p>
      </div>
    </section>
  );
}
