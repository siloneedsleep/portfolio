"use client";

import { useState } from "react";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import type { TetEventKey, TetScheduleRow } from "@/src/lib/tet-schedule";

const LEAD_SECONDS = 300;

function splitCountdown(diffSec: number) {
  const s = Math.max(0, Math.floor(diffSec));
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function formatSolar(ts: number): string {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(ts * 1000));
}

type Phase = "upcoming" | "soon" | "live" | "ended" | "disabled";

function phaseOf(row: TetScheduleRow, nowSec: number): Phase {
  if (!row.enabled) return "disabled";
  if (nowSec >= row.endAt) return "ended";
  if (nowSec >= row.startAt) return "live";
  if (row.startAt - nowSec <= LEAD_SECONDS) return "soon";
  return "upcoming";
}

function miniCountdown(row: TetScheduleRow, nowSec: number): string {
  const phase = phaseOf(row, nowSec);
  if (phase === "disabled") return "⚪ Tạm tắt";
  if (phase === "ended") return "✅ Đã kết thúc";
  if (phase === "live") return "🔴 Đang diễn ra";
  const c = splitCountdown(row.startAt - nowSec);
  if (phase === "soon") return `🔔 Sắp bắt đầu • ${pad(c.minutes)}:${pad(c.seconds)}`;
  return `Còn ${c.days} ngày ${c.hours} giờ ${c.minutes} phút`;
}

const PHASE_COLOR: Record<Phase, string> = {
  upcoming: "#C8B6FF",
  soon: "#FACC15",
  live: "#F87171",
  ended: "#86EFAC",
  disabled: "#94A3B8",
};

export function TetCountdownSection({
  schedules,
  nowSec,
  canSubscribe,
  onSchedulesChange,
}: {
  schedules: TetScheduleRow[];
  nowSec: number;
  canSubscribe: boolean;
  onSchedulesChange: (rows: TetScheduleRow[]) => void;
}) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const upcoming = schedules
    .filter((s) => s.enabled && s.endAt > nowSec)
    .sort((a, b) => a.startAt - b.startAt);
  const next = upcoming[0] ?? null;
  const futureKeys = schedules.filter((s) => s.enabled && s.startAt > nowSec);
  const allSubscribed = futureKeys.length > 0 && futureKeys.every((s) => s.viewerSubscribed);

  async function toggle(eventKey: TetEventKey | "all", subscribe: boolean) {
    if (!canSubscribe) {
      setNotice({ text: "Vui lòng đăng nhập bằng Discord để nhận nhắc DM.", error: true });
      return;
    }
    const previous = schedules;
    const optimistic = schedules.map((s) => {
      const affected =
        eventKey === "all" ? (subscribe ? s.enabled && s.startAt > nowSec : true) : s.eventKey === eventKey;
      if (!affected || s.viewerSubscribed === subscribe) return s;
      return {
        ...s,
        viewerSubscribed: subscribe,
        subscriberCount: Math.max(0, s.subscriberCount + (subscribe ? 1 : -1)),
      };
    });
    onSchedulesChange(optimistic);
    setBusyKey(eventKey);
    setNotice(null);
    try {
      const res = await fetch("/moonys/api/tet/reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventKey, subscribe }),
      });
      const json = (await res.json().catch(() => null)) as
        | { schedules?: TetScheduleRow[]; error?: string }
        | null;
      if (!res.ok || !json?.schedules) {
        onSchedulesChange(previous);
        setNotice({ text: json?.error || "Không thể cập nhật nhắc DM.", error: true });
        return;
      }
      onSchedulesChange(json.schedules);
      setNotice({
        text: subscribe
          ? "🔔 Đã bật nhắc! Moonys BOT sẽ DM bạn trên Discord đúng 5 phút trước giờ G. Hãy bật \"Cho phép tin nhắn trực tiếp từ thành viên máy chủ\"."
          : "🔕 Đã tắt nhắc DM.",
      });
    } catch {
      onSchedulesChange(previous);
      setNotice({ text: "Lỗi kết nối, vui lòng thử lại.", error: true });
    } finally {
      setBusyKey(null);
    }
  }

  const heroCountdown = next ? splitCountdown(next.startAt - nowSec) : null;
  const heroLive = next ? nowSec >= next.startAt : false;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <SpotlightGlassCard beam variant={heroLive ? "crimson" : "gold"}>
        <div style={{ textAlign: "center", padding: "6px 4px" }}>
          <span className="eyebrow" style={{ color: "#FDE68A" }}>
            ĐẾM NGƯỢC TẾT ĐINH MÙI 2027 • GIỜ VIỆT NAM (UTC+7)
          </span>
          {next ? (
            <>
              <h2 style={{ fontSize: 20, margin: "8px 0 4px" }}>{next.title}</h2>
              <p className="muted" style={{ margin: "0 0 14px", fontSize: 13 }}>
                {next.lunarLabel} • {formatSolar(next.startAt)}
              </p>
              {heroLive ? (
                <div style={{ fontSize: 22, fontWeight: 800, color: "#F87171" }}>
                  🔴 SỰ KIỆN ĐANG DIỄN RA!
                </div>
              ) : heroCountdown ? (
                <div
                  className="mapp-mono"
                  aria-live="polite"
                  style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}
                >
                  {(
                    [
                      ["Ngày", heroCountdown.days],
                      ["Giờ", heroCountdown.hours],
                      ["Phút", heroCountdown.minutes],
                      ["Giây", heroCountdown.seconds],
                    ] as const
                  ).map(([label, value]) => (
                    <div
                      key={label}
                      style={{
                        minWidth: 64,
                        padding: "10px 8px",
                        borderRadius: 14,
                        background: "rgba(245, 183, 0, 0.12)",
                        border: "1px solid rgba(253, 230, 138, 0.35)",
                        boxShadow: "0 0 18px rgba(245, 183, 0, 0.18)",
                      }}
                    >
                      <div style={{ fontSize: 26, fontWeight: 800, color: "#FDE68A" }}>{pad(value)}</div>
                      <div className="muted" style={{ fontSize: 11 }}>{label}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <h2 style={{ fontSize: 20, margin: "8px 0 4px" }}>
              🎆 Chuỗi sự kiện Tết Đinh Mùi 2027 đã khép lại trọn vẹn!
            </h2>
          )}
          {futureKeys.length > 0 ? (
            <button
              type="button"
              className="btn primary"
              style={{ marginTop: 16 }}
              disabled={busyKey !== null}
              onClick={() => void toggle("all", !allSubscribed)}
            >
              {allSubscribed ? "✅ Đã Bật Nhắc Tất Cả (bấm để tắt)" : "🔔 Nhắc Tất Cả Qua DM Discord"}
            </button>
          ) : null}
          {notice ? (
            <p className={notice.error ? "error" : "success"} role="status" style={{ marginTop: 10, marginBottom: 0, fontSize: 13 }}>
              {notice.text}
            </p>
          ) : null}
        </div>
      </SpotlightGlassCard>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
        {schedules.map((row) => {
          const phase = phaseOf(row, nowSec);
          const canToggle = phase === "upcoming" || phase === "soon";
          return (
            <SpotlightGlassCard key={row.eventKey} variant={phase === "live" ? "crimson" : undefined}>
              <div style={{ fontSize: 14, fontWeight: 700 }}>{row.title}</div>
              <div className="muted" style={{ fontSize: 12, margin: "4px 0 8px" }}>
                {row.lunarLabel} • {formatSolar(row.startAt)}
              </div>
              <div
                className="mapp-mono"
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: PHASE_COLOR[phase],
                  animation: phase === "soon" || phase === "live" ? "pulse 1.6s ease-in-out infinite" : undefined,
                }}
              >
                {miniCountdown(row, nowSec)}
              </div>
              <div className="muted" style={{ fontSize: 12, margin: "6px 0 10px" }}>
                🔔 {row.subscriberCount} người đang chờ
              </div>
              {canToggle ? (
                <button
                  type="button"
                  className={row.viewerSubscribed ? "btn" : "btn primary"}
                  style={{ fontSize: 12, width: "100%" }}
                  disabled={busyKey !== null}
                  onClick={() => void toggle(row.eventKey, !row.viewerSubscribed)}
                >
                  {row.viewerSubscribed ? "✅ Đã Bật Nhắc DM" : "🔔 Nhắc Tôi Trước 5 Phút (DM)"}
                </button>
              ) : null}
            </SpotlightGlassCard>
          );
        })}
      </div>
    </div>
  );
}
