"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CircleDot,
  Clock,
  Crown,
  Flame,
  Gift,
  Hash,
  Heart,
  Layers,
  Lightbulb,
  Lock,
  Mic,
  Search,
  Sparkles,
  Ticket,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { stripEmoji } from "@/components/nocturne";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { TetCountdownSection } from "@/components/moonys/tet-countdown";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import type { TetHubStatusResponse } from "@/src/lib/tet-events";
import type { TetScheduleRow } from "@/src/lib/tet-schedule";

type TetStatusWithSchedule = TetHubStatusResponse & {
  schedules?: TetScheduleRow[];
  serverNow?: number;
};

function formatCountdown(targetSec: number | null, nowMs: number): string {
  if (!targetSec) return "Chờ công bố lịch từ Quản trị viên";
  const diff = Math.max(0, Math.floor(targetSec - nowMs / 1000));
  if (diff <= 0) return "Đã đến giờ mở cổng";
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `${d > 0 ? `${d} ngày ` : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TetHub() {
  useDiscordPresence({
    details: "Hội Xuân Moonys 2027",
    state: "Xem lịch sự kiện Tết",
  });
  const [data, setData] = useState<TetStatusWithSchedule | null>(null);
  const [schedules, setSchedules] = useState<TetScheduleRow[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  async function loadStatus() {
    try {
      const res = await fetch("/moonys/api/tet/status", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error || "Chưa tải được dữ liệu Sự Kiện Tết.");
        return;
      }
      const json = (await res.json()) as TetStatusWithSchedule;
      setData(json);
      if (Array.isArray(json.schedules)) {
        setSchedules(json.schedules);
      }
      if (typeof json.serverNow === "number" && Number.isFinite(json.serverNow)) {
        setServerOffsetMs(json.serverNow * 1000 - Date.now());
      }
      setError(null);
    } catch {
      setError("Kết nối gián đoạn khi tải Sự Kiện Tết.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStatus();
    const poll = setInterval(() => void loadStatus(), 20000);
    const tick = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
    };
  }, []);

  if (loading) {
    return (
      <SpotlightGlassCard beam>
        <div style={{ padding: "24px 8px", textAlign: "center" }}>
          <p className="muted">Đang tải lịch trình Sự Kiện Tết Đinh Mùi 2027...</p>
        </div>
      </SpotlightGlassCard>
    );
  }

  if (error) {
    return (
      <SpotlightGlassCard>
        <p className="error" role="alert">{error}</p>
      </SpotlightGlassCard>
    );
  }

  const syncedNowSec = (nowMs + serverOffsetMs) / 1000;

  if (!data || !data.hasAccess) {
    return (
      <div style={{ display: "grid", gap: 20 }}>
        <SpotlightGlassCard beam variant="flagship">
          <div style={{ textAlign: "center", padding: "28px 16px" }}>
            <span className="eyebrow">CỔNG SỰ KIỆN TẾT ĐINH MÙI 2027</span>
            <h1
              style={{
                fontSize: 25,
                margin: "10px 0 10px",
                display: "inline-flex",
                alignItems: "center",
                gap: 10,
                justifyContent: "center",
              }}
            >
              <Lock size={21} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
              <span>Cổng sự kiện Tết đang chờ giờ khai mở</span>
            </h1>
            <p className="muted" style={{ maxWidth: 560, margin: "0 auto 20px" }}>
              Các trò chơi Tết sẽ tự động mở đúng thời điểm bên dưới. Bạn có thể xem lịch trước và
              đăng ký nhận tin nhắn nhắc từ Moonys BOT trước 5 phút.
            </p>
            <div
              className="mapp-mono"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                padding: "11px 20px",
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px solid rgba(255, 255, 255, 0.1)",
                borderTopColor: "rgba(255, 255, 255, 0.2)",
                fontSize: 18,
                fontWeight: 600,
                color: "#EDEDEF",
              }}
            >
              <Clock size={17} strokeWidth={1.5} aria-hidden="true" style={{ color: "#B8A9FF" }} />
              <span>{formatCountdown(data?.tetUnlockAt ?? null, nowMs + serverOffsetMs)}</span>
            </div>
          </div>
        </SpotlightGlassCard>

        {schedules.length > 0 ? (
          <TetCountdownSection
            schedules={schedules}
            nowSec={syncedNowSec}
            canSubscribe={Boolean(data)}
            onSchedulesChange={setSchedules}
          />
        ) : null}
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 20 }}>
      <SpotlightGlassCard beam variant="gold">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div>
            <span className="eyebrow" style={{ color: "#E2C375" }}>
              SỰ KIỆN TẾT ĐINH MÙI 2027 · TRỰC TIẾP
            </span>
            <h1
              style={{
                fontSize: 24,
                margin: "6px 0 4px",
                display: "flex",
                alignItems: "center",
                gap: 9,
              }}
            >
              <Sparkles size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E2C375" }} />
              <span>Hội Xuân Moonys &amp; Bếp Lửa Giao Thừa</span>
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Đồng bộ tiến độ nhiệm vụ, mật mã giao thừa và bảng điểm đầu bếp với Moonys BOT.
            </p>
          </div>
          {data.isOwnerPreview ? (
            <span className="mapp-role-pill" data-tone="gold">
              <Crown size={12} strokeWidth={1.5} aria-hidden="true" />
              <span>Chế độ xem trước Owner</span>
            </span>
          ) : (
            <span className="mapp-sync-pill">
              <span className="mapp-sync-dot" aria-hidden="true" />
              <span>Sự kiện đang mở</span>
            </span>
          )}
        </div>
      </SpotlightGlassCard>

      {schedules.length > 0 ? (
        <TetCountdownSection
          schedules={schedules}
          nowSec={syncedNowSec}
          canSubscribe={true}
          onSchedulesChange={setSchedules}
        />
      ) : null}

      <SpotlightGlassCard
        beam={data.argActive}
        variant={data.argActive ? "crimson" : "aurora"}
      >
        <span className="eyebrow" style={{ color: data.argActive ? "#FDA4AF" : undefined }}>
          <Search size={12} strokeWidth={1.5} aria-hidden="true" />
          <span>KHU VỰC MẬT MÃ GIAO THỪA (ARG)</span>
        </span>
        <h2 style={{ fontSize: 18, margin: "6px 0 8px" }}>
          Giải mã tín hiệu Đồng Hồ Giao Thừa
        </h2>
        {data.argActive && data.argWebClue ? (
          <div
            style={{
              padding: 16,
              borderRadius: 12,
              background: "#0C0E14",
              border: "1px solid rgba(244, 63, 94, 0.28)",
            }}
          >
            <div
              style={{
                fontSize: 12,
                color: "#FDA4AF",
                marginBottom: 6,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <AlertTriangle size={13} strokeWidth={1.5} aria-hidden="true" />
              <span>Mảnh tín hiệu thu được trên web:</span>
            </div>
            <div
              className="mapp-mono"
              style={{ fontSize: 16, fontWeight: 600, color: "#E2C375", wordBreak: "break-word" }}
            >
              {stripEmoji(data.argWebClue)}
            </div>
            {data.argNpcKeyword ? (
              <p
                className="muted"
                style={{
                  fontSize: 12.5,
                  marginTop: 8,
                  marginBottom: 12,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  flexWrap: "wrap",
                }}
              >
                <Lightbulb size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E2C375" }} />
                <span>
                  Gợi ý: Thử dùng lệnh <code>/ask</code> trên Discord kèm từ khóa{" "}
                  <code>{stripEmoji(data.argNpcKeyword)}</code>.
                </span>
              </p>
            ) : null}
            <Link href="/moonys/redeem" className="mapp-btn mapp-btn-ghost">
              <Gift size={14} strokeWidth={1.5} aria-hidden="true" />
              <span>Nhập mật mã tại trang Giftcode</span>
            </Link>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Mảnh mật mã trên web sẽ hiển thị tại đây khi nhiệm vụ Giao Thừa được kích hoạt.
          </p>
        )}
      </SpotlightGlassCard>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: 20,
        }}
      >
        <SpotlightGlassCard>
          <span className="eyebrow">TIẾN ĐỘ XÔNG ĐẤT ĐẦU NĂM</span>
          <h2 style={{ fontSize: 18, margin: "6px 0 12px" }}>3 nhiệm vụ cá nhân</h2>
          {data.xongdatChecklist ? (
            <div style={{ display: "grid", gap: 10, fontSize: 13 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {data.xongdatChecklist.chatDone ? (
                  <CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#34D399", flexShrink: 0 }} />
                ) : (
                  <Clock size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98", flexShrink: 0 }} />
                )}
                <span>1. Gửi lời chúc năm mới trong kênh chat Discord</span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {data.xongdatChecklist.dailyDone ? (
                  <CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#34D399", flexShrink: 0 }} />
                ) : (
                  <Clock size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98", flexShrink: 0 }} />
                )}
                <span>2. Điểm danh <code>/daily</code> trong ngày</span>
              </div>
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                {data.xongdatChecklist.miniappDone ? (
                  <CheckCircle2 size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#34D399", flexShrink: 0, marginTop: 2 }} />
                ) : (
                  <Clock size={15} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98", flexShrink: 0, marginTop: 2 }} />
                )}
                <span>
                  3. Đạt 2048 &ge; 512 điểm (hiện <b>{data.xongdatChecklist.best2048}</b>) hoặc thắng
                  1 ván Nối 4 Bot AI Thường/Khó (hiện <b>{data.xongdatChecklist.connect4Wins}</b>)
                </span>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 6, flexWrap: "wrap" }}>
                <Link href="/moonys/games/2048" className="mapp-btn mapp-btn-ghost" style={{ fontSize: 12, minBlockSize: 34 }}>
                  <Hash size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Chơi 2048</span>
                </Link>
                <Link href="/moonys/games/connect4" className="mapp-btn mapp-btn-ghost" style={{ fontSize: 12, minBlockSize: 34 }}>
                  <CircleDot size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Chơi Nối 4</span>
                </Link>
              </div>
            </div>
          ) : (
            <p className="muted" style={{ fontSize: 13 }}>Đăng nhập để xem tiến độ của bạn.</p>
          )}

          <div
            style={{
              marginTop: 16,
              borderTop: "1px solid rgba(255,255,255,0.08)",
              paddingTop: 14,
            }}
          >
            <div
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: "#E2C375",
                marginBottom: 8,
                display: "flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Crown size={13} strokeWidth={1.5} aria-hidden="true" />
              <span>Top 3 Xông Đất Sớm Nhất</span>
            </div>
            {data.xongdatWinners.length > 0 ? (
              <div style={{ display: "grid", gap: 6 }}>
                {data.xongdatWinners.map((w) => (
                  <div
                    key={w.userId}
                    style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}
                  >
                    <span className="mapp-mono muted">#{w.rank}</span>
                    {w.avatarUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={w.avatarUrl}
                        alt=""
                        width={22}
                        height={22}
                        style={{ borderRadius: "50%" }}
                      />
                    ) : null}
                    <span>{w.displayName}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>Chưa có thành viên hoàn tất.</p>
            )}
          </div>
        </SpotlightGlassCard>

        <SpotlightGlassCard>
          <span className="eyebrow">
            <Heart size={12} strokeWidth={1.5} aria-hidden="true" />
            <span>GIẢI ĐẤU UNO 2V2 CẶP ĐÔI</span>
          </span>
          <h2 style={{ fontSize: 18, margin: "6px 0 8px" }}>
            Đội đã ghi danh ({data.uno2v2Teams.length})
          </h2>
          <p
            className="muted"
            style={{
              fontSize: 12.5,
              margin: "0 0 12px",
              display: "flex",
              alignItems: "flex-start",
              gap: 6,
            }}
          >
            <Mic size={13} strokeWidth={1.5} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
            <span>Luật kênh thoại: Không đọc trực tiếp màu hoặc số lá bài trên mic.</span>
          </p>
          {data.uno2v2Teams.length > 0 ? (
            <div style={{ display: "grid", gap: 8, marginBottom: 14 }}>
              {data.uno2v2Teams.map((team, idx) => (
                <div
                  key={team.teamId || idx}
                  style={{
                    padding: "9px 11px",
                    borderRadius: 10,
                    background: "#0C0E14",
                    border: "1px solid rgba(255,255,255,0.06)",
                    fontSize: 13,
                  }}
                >
                  <div style={{ fontWeight: 600, color: "#EDEDEF" }}>
                    #{idx + 1} {stripEmoji(team.teamName)}
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {team.captainName} &amp; {team.partnerName}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ fontSize: 12.5, marginBottom: 14 }}>
              Chưa có đội đăng ký. Dùng lệnh <code>/tetevent seduyen</code> trên Discord để ghi danh.
            </p>
          )}
          <Link href="/moonys/games/uno" className="mapp-btn mapp-btn-ghost">
            <Layers size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Mở sảnh UNO 2v2</span>
          </Link>
        </SpotlightGlassCard>
      </div>

      <SpotlightGlassCard>
        <span className="eyebrow">
          <Flame size={12} strokeWidth={1.5} aria-hidden="true" />
          <span>BẾP LỬA GIAO THỪA</span>
        </span>
        <h2 style={{ fontSize: 18, margin: "6px 0 12px" }}>Bảng xếp hạng Đầu Bếp Ngày Tết</h2>
        {data.topChefs.length > 0 ? (
          <div style={{ display: "grid", gap: 8 }}>
            {data.topChefs.map((chef, idx) => (
              <div
                key={chef.userId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "9px 13px",
                  borderRadius: 10,
                  background: "#0C0E14",
                  border: "1px solid rgba(255,255,255,0.06)",
                  fontSize: 13,
                  gap: 10,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
                  <span className="mapp-mono muted" style={{ width: 26 }}>#{idx + 1}</span>
                  {chef.avatarUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={chef.avatarUrl}
                      alt=""
                      width={24}
                      height={24}
                      style={{ borderRadius: "50%" }}
                    />
                  ) : null}
                  <span>{chef.displayName}</span>
                </div>
                <div
                  className="mapp-mono muted"
                  style={{
                    fontSize: 12,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <span>Bánh chưng: {chef.banhChung}</span>
                  <span>Mâm cỗ: {chef.mamCo}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <Ticket size={12} strokeWidth={1.5} aria-hidden="true" />
                    {chef.raffleTickets}
                  </span>
                  <strong style={{ color: "#E2C375" }}>
                    {chef.chefPoints.toLocaleString("vi-VN")} điểm
                  </strong>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Chưa có thành viên nào nấu bánh trong Bếp Lửa Giao Thừa.
          </p>
        )}
      </SpotlightGlassCard>
    </div>
  );
}
