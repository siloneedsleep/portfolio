"use client";

import { Bell, BellOff, CheckCircle2, Clock, Radio } from "lucide-react";
import { useState } from "react";
import { stripEmoji } from "@/components/nocturne";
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
  if (phase === "disabled") return "Tạm tắt";
  if (phase === "ended") return "Đã khép lại";
  if (phase === "live") return "Đang diễn ra";
  const c = splitCountdown(row.startAt - nowSec);
  if (phase === "soon") return `Sắp mở · ${pad(c.minutes)}:${pad(c.seconds)}`;
  return `Còn ${c.days} ngày ${c.hours} giờ ${c.minutes} phút`;
}

const PHASE_COLOR: Record<Phase, string> = {
  upcoming: "#C4C7CE",
  soon: "#E2C375",
  live: "#34D399",
  ended: "#8A8F98",
  disabled: "#6E737D",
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
      setNotice({ text: "Vui lòng đăng nhập bằng Discord để bật nhắc hẹn qua DM.", error: true });
      return;
    }
    const previous = schedules;
    const optimistic = schedules.map((s) => {
      const affected =
        eventKey === "all"
          ? subscribe
            ? s.enabled && s.startAt > nowSec
            : true
          : s.eventKey === eventKey;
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
        setNotice({ text: json?.error || "Chưa cập nhật được nhắc hẹn DM.", error: true });
        return;
      }
      onSchedulesChange(json.schedules);
      setNotice({
        text: subscribe
          ? "Đã bật nhắc hẹn. Moonys BOT sẽ gửi tin nhắn DM trên Discord trước giờ mở 5 phút."
          : "Đã tắt nhắc hẹn qua DM.",
      });
    } catch {
      onSchedulesChange(previous);
      setNotice({ text: "Kết nối tạm gián đoạn, bạn thử lại nhé.", error: true });
    } finally {
      setBusyKey(null);
    }
  }

  const heroCountdown = next ? splitCountdown(next.startAt - nowSec) : null;
  const heroLive = next ? nowSec >= next.startAt : false;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <SpotlightGlassCard beam variant={heroLive ? "flagship" : "gold"}>
        <div style={{ textAlign: "center", padding: "8px 4px" }}>
          <span className="eyebrow" style={{ color: "#E2C375" }}>
            LỊCH SỰ KIỆN TẾT ĐINH MÙI 2027 · GIỜ VIỆT NAM (UTC+7)
          </span>
          {next ? (
            <>
              <h2 style={{ fontSize: 21, margin: "8px 0 4px" }}>{stripEmoji(next.title)}</h2>
              <p className="muted" style={{ margin: "0 0 16px", fontSize: 13 }}>
                {stripEmoji(next.lunarLabel)} · {formatSolar(next.startAt)}
              </p>
              {heroLive ? (
                <div
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    color: "#34D399",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <Radio size={18} strokeWidth={1.5} aria-hidden="true" />
                  <span>Sự kiện đang diễn ra</span>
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
                        minWidth: 68,
                        padding: "11px 10px",
                        borderRadius: 12,
                        background: "#0C0E14",
                        border: "1px solid rgba(255, 255, 255, 0.08)",
                        borderTopColor: "rgba(255, 255, 255, 0.16)",
                      }}
                    >
                      <div style={{ fontSize: 24, fontWeight: 600, color: "#EDEDEF" }}>
                        {pad(value)}
                      </div>
                      <div className="muted" style={{ fontSize: 11 }}>{label}</div>
                    </div>
                  ))}
                </div>
              ) : null}
            </>
          ) : (
            <h2 style={{ fontSize: 19, margin: "8px 0 4px" }}>
              Chuỗi sự kiện Tết Đinh Mùi 2027 đã hoàn tất
            </h2>
          )}
          {futureKeys.length > 0 ? (
            <div style={{ marginTop: 18 }}>
              <button
                type="button"
                className={allSubscribed ? "mapp-btn mapp-btn-ghost" : "mapp-btn mapp-cta-btn"}
                disabled={busyKey !== null}
                onClick={() => void toggle("all", !allSubscribed)}
              >
                {allSubscribed ? (
                  <>
                    <BellOff size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>Đã bật nhắc tất cả (bấm để tắt)</span>
                  </>
                ) : (
                  <>
                    <Bell size={15} strokeWidth={1.5} aria-hidden="true" />
                    <span>Nhắc tất cả qua DM Discord</span>
                  </>
                )}
              </button>
            </div>
          ) : null}
          {notice ? (
            <p
              className={notice.error ? "error" : "success"}
              role="status"
              style={{ marginTop: 12, marginBottom: 0, fontSize: 13 }}
            >
              {notice.text}
            </p>
          ) : null}
        </div>
      </SpotlightGlassCard>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 14,
        }}
      >
        {schedules.map((row) => {
          const phase = phaseOf(row, nowSec);
          const canToggle = phase === "upcoming" || phase === "soon";
          return (
            <SpotlightGlassCard key={row.eventKey}>
              <div style={{ fontSize: 14.5, fontWeight: 600, color: "#EDEDEF" }}>
                {stripEmoji(row.title)}
              </div>
              <div className="muted" style={{ fontSize: 12, margin: "4px 0 10px" }}>
                {stripEmoji(row.lunarLabel)} · {formatSolar(row.startAt)}
              </div>
              <div
                className="mapp-mono"
                style={{
                  fontSize: 12.5,
                  fontWeight: 500,
                  color: PHASE_COLOR[phase],
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                {phase === "ended" ? (
                  <CheckCircle2 size={13} strokeWidth={1.5} aria-hidden="true" />
                ) : phase === "live" ? (
                  <Radio size={13} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <Clock size={13} strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>{miniCountdown(row, nowSec)}</span>
              </div>
              <div
                className="muted"
                style={{
                  fontSize: 12,
                  margin: "8px 0 12px",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Bell size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>{row.subscriberCount} thành viên đăng ký nhận nhắc</span>
              </div>
              {canToggle ? (
                <button
                  type="button"
                  className="mapp-btn mapp-btn-ghost"
                  style={{ fontSize: 12, width: "100%" }}
                  disabled={busyKey !== null}
                  onClick={() => void toggle(row.eventKey, !row.viewerSubscribed)}
                >
                  {row.viewerSubscribed ? (
                    <>
                      <CheckCircle2 size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#34D399" }} />
                      <span>Đã bật nhắc DM</span>
                    </>
                  ) : (
                    <>
                      <Bell size={13} strokeWidth={1.5} aria-hidden="true" />
                      <span>Nhắc trước 5 phút</span>
                    </>
                  )}
                </button>
              ) : null}
            </SpotlightGlassCard>
          );
        })}
      </div>
    </div>
  );
}
