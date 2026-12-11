"use client";

import { AlertOctagon, Ban, Clock, Coins, ShieldAlert, Unlock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { stripEmoji } from "@/components/nocturne";
import type { BotBanInfo } from "@/src/lib/bot-ban";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";

export function formatBanCountdownVi(expiresAt: number | null, nowSec: number): string {
  if (expiresAt === null || expiresAt <= 0) {
    return "Vĩnh viễn";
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
          border: "1px solid rgba(244, 63, 94, 0.3)",
          borderTopColor: "rgba(244, 63, 94, 0.5)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
          <span
            aria-hidden="true"
            style={{
              width: 48,
              height: 48,
              borderRadius: 12,
              display: "grid",
              placeItems: "center",
              background: "rgba(244, 63, 94, 0.12)",
              border: "1px solid rgba(244, 63, 94, 0.28)",
              color: "#FDA4AF",
              flexShrink: 0,
            }}
          >
            <AlertOctagon size={24} strokeWidth={1.5} />
          </span>
          <div>
            <span className="eyebrow" style={{ color: "#FDA4AF" }}>
              MOONYS GUARD · TÀI KHOẢN TẠM KHÓA
            </span>
            <h1 style={{ fontSize: 21, margin: "4px 0 0", color: "#EDEDEF" }}>
              Tài khoản đang bị hạn chế truy cập Moonys
            </h1>
          </div>
        </div>

        <p style={{ margin: "0 0 18px", fontSize: 13.5, color: "#C4C7CE", lineHeight: 1.6 }}>
          Tài khoản Discord này đang chịu lệnh hạn chế đồng bộ từ hệ thống{" "}
          <strong>Moonys BOT</strong>. Các lệnh bot, thao tác nhận thưởng và sảnh trò chơi tạm dừng
          cho tới khi hết thời hạn.
        </p>

        <div
          style={{
            display: "grid",
            gap: 12,
            padding: 18,
            borderRadius: 12,
            background: "#0C0E14",
            border: "1px solid rgba(244, 63, 94, 0.22)",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
            <span style={{ fontSize: 12.5, color: "#8A8F98" }}>Phạm vi hạn chế</span>
            <span className="badge badge-bad" style={{ fontSize: 11.5 }}>
              <Ban size={12} strokeWidth={1.5} aria-hidden="true" />
              <span>Ban Full (Toàn bộ Bot &amp; Web)</span>
            </span>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
              paddingTop: 11,
              display: "grid",
              gap: 4,
            }}
          >
            <span style={{ fontSize: 12.5, color: "#8A8F98" }}>Lý do ghi nhận</span>
            <strong style={{ fontSize: 14, color: "#EDEDEF" }}>{stripEmoji(ban.reason)}</strong>
          </div>

          <div
            style={{
              borderTop: "1px solid rgba(255, 255, 255, 0.06)",
              paddingTop: 11,
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 10,
            }}
          >
            <div>
              <span style={{ fontSize: 12.5, color: "#8A8F98", display: "block" }}>
                Thời hạn mở khóa tự động
              </span>
              <span style={{ fontSize: 12, color: "#C4C7CE" }}>
                {ban.expiresAt
                  ? `Mở khóa lúc ${new Date(ban.expiresAt * 1000).toLocaleString("vi-VN")}`
                  : "Áp dụng đến khi Quản trị viên gỡ hạn chế"}
              </span>
            </div>

            <span
              className="mapp-mono"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "7px 12px",
                borderRadius: 10,
                background: "rgba(244, 63, 94, 0.12)",
                border: "1px solid rgba(244, 63, 94, 0.3)",
                color: "#FDA4AF",
                fontWeight: 600,
                fontSize: 13,
              }}
            >
              <Clock size={14} strokeWidth={1.5} aria-hidden="true" />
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
          <span style={{ fontSize: 12, color: "#8A8F98" }}>
            Nếu có nhầm lẫn, bạn có thể nhắn cho Quản trị viên tại máy chủ Discord Moonys.
          </span>

          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="mapp-btn mapp-btn-ghost"
              onClick={() => router.refresh()}
              style={{ minBlockSize: 38, fontSize: 12.5 }}
            >
              <Unlock size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Kiểm tra lại</span>
            </button>
            {isAdmin ? (
              <Link
                href="/moonys/admin"
                className="mapp-btn mapp-btn-lav"
                style={{ minBlockSize: 38, fontSize: 12.5 }}
              >
                <span>Mở Quản Trị</span>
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
      style={{ marginBottom: 20 }}
    >
      <ShieldAlert
        size={20}
        strokeWidth={1.5}
        aria-hidden="true"
        style={{ color: "#FDA4AF", flexShrink: 0, marginTop: 2 }}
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
          <strong style={{ color: "#EDEDEF", fontSize: 14.5 }}>
            Tài khoản đang bị khóa tính năng Kinh tế &amp; Cược MoonCoin
          </strong>
          <span
            className="badge badge-bad mapp-mono"
            style={{ fontSize: 11.5 }}
          >
            <Clock size={12} strokeWidth={1.5} aria-hidden="true" />
            <span>{formatBanCountdownVi(ban.expiresAt, nowSec)}</span>
          </span>
        </div>

        <p className="muted" style={{ margin: "6px 0 0", color: "#C4C7CE", fontSize: 13 }}>
          <strong>Lý do:</strong> {stripEmoji(ban.reason)}
          {ban.expiresAt
            ? ` · Mở khóa lúc ${new Date(ban.expiresAt * 1000).toLocaleString("vi-VN")}.`
            : " · Thời hạn: Vĩnh viễn."}{" "}
          Các thao tác nhận thưởng, Giftcode và kèo cược đang tạm dừng — bạn vẫn có thể vào bàn{" "}
          <strong style={{ color: "#A7F3D0" }}>
            <Coins size={12} strokeWidth={1.5} style={{ verticalAlign: -1 }} /> Giao hữu miễn phí (0đ)
          </strong>{" "}
          và xem Bảng Xếp Hạng bình thường.
        </p>
      </div>
    </section>
  );
}
