"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import type { TetHubStatusResponse } from "@/src/lib/tet-events";

function formatCountdown(targetSec: number | null, nowMs: number): string {
  if (!targetSec) return "Chờ công bố từ Ban Tổ Chức";
  const diff = Math.max(0, Math.floor(targetSec - nowMs / 1000));
  if (diff <= 0) return "Đã đến giờ khai hội!";
  const d = Math.floor(diff / 86400);
  const h = Math.floor((diff % 86400) / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return `${d > 0 ? `${d} ngày ` : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function TetHub() {
  const [data, setData] = useState<TetHubStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  async function loadStatus() {
    try {
      const res = await fetch("/moonys/api/tet/status", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(body?.error || "Không thể tải dữ liệu Sự Kiện Tết.");
        return;
      }
      const json = (await res.json()) as TetHubStatusResponse;
      setData(json);
      setError(null);
    } catch {
      setError("Lỗi kết nối khi tải Sự Kiện Tết.");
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
          <p className="muted">Đang tải không gian Sự Kiện Tết Đinh Mùi 2027...</p>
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

  if (!data || !data.hasAccess) {
    return (
      <SpotlightGlassCard beam variant="crimson">
        <div style={{ textAlign: "center", padding: "28px 16px" }}>
          <span className="eyebrow" style={{ color: "#FCA5A5" }}>
            EVENTGATE TẾT NGUYÊN ĐÁN 2027
          </span>
          <h1 style={{ fontSize: 26, margin: "10px 0 10px" }}>
            🔒 Đại Sự Kiện Tết Đinh Mùi 2027 Sắp Khai Hội
          </h1>
          <p className="muted" style={{ maxWidth: 560, margin: "0 auto 18px" }}>
            Cổng sự kiện đang được niêm phong cho đến giờ G để đảm bảo công bằng cho toàn thể thành viên Moonys Community.
          </p>
          <div
            className="mapp-mono"
            style={{
              display: "inline-block",
              padding: "12px 22px",
              borderRadius: 14,
              background: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(252, 165, 165, 0.35)",
              fontSize: 20,
              fontWeight: 700,
              color: "#FDE68A",
            }}
          >
            ⏳ {formatCountdown(data?.tetUnlockAt ?? null, nowMs)}
          </div>
        </div>
      </SpotlightGlassCard>
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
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
            <span className="eyebrow" style={{ color: "#FDE68A" }}>
              MOONYS TẾT ĐINH MÙI 2027 • LIVE EVENT HUB
            </span>
            <h1 style={{ fontSize: 24, margin: "6px 0 4px" }}>
              🧧 Đại Tiệc Tết Moonys & Bếp Lửa Giao Thừa
            </h1>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Đồng bộ thời gian thực 2 chiều với Moonys BOT qua cơ sở dữ liệu MongoDB.
            </p>
          </div>
          {data.isOwnerPreview ? (
            <span
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                background: "rgba(245, 158, 11, 0.2)",
                border: "1px solid rgba(251, 191, 36, 0.5)",
                color: "#FDE68A",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              👑 Chế Độ Xem Trước Owner (Early Access)
            </span>
          ) : (
            <span
              style={{
                padding: "6px 12px",
                borderRadius: 999,
                background: "rgba(34, 197, 94, 0.18)",
                border: "1px solid rgba(74, 222, 128, 0.45)",
                color: "#86EFAC",
                fontSize: 12,
                fontWeight: 700,
              }}
            >
              🟢 Sự Kiện Đang Mở
            </span>
          )}
        </div>
      </SpotlightGlassCard>

      {/* 1. Event Schedule */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        <SpotlightGlassCard>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#FDE68A" }}>
            🎭 1. Phiên Chợ Túi Mù & Đấu Giá Ngược
          </div>
          <p className="muted" style={{ fontSize: 12, margin: "6px 0 0" }}>
            Lệnh Discord: <code>/tetevent daugia</code> (<code>mdaugia</code>) • Khui Túi Mù Live trên Voice.
          </p>
        </SpotlightGlassCard>
        <SpotlightGlassCard>
          <div style={{ fontSize: 13, fontWeight: 700, color: data.argActive ? "#FCA5A5" : "#C8B6FF" }}>
            🕵️ 2. Điệp Vụ Giải Cứu Giao Thừa
          </div>
          <p className="muted" style={{ fontSize: 12, margin: "6px 0 0" }}>
            {data.argActive ? `🔴 Đang diễn ra (${data.argWinnersCount}/10 đã giải)` : "⏳ Sắp diễn ra (23:00 – 00:00)"}
          </p>
        </SpotlightGlassCard>
        <SpotlightGlassCard>
          <div style={{ fontSize: 13, fontWeight: 700, color: data.xongdatActive ? "#86EFAC" : "#C8B6FF" }}>
            ✨ 3. Thần Tài Xông Đất (10 Phút)
          </div>
          <p className="muted" style={{ fontSize: 12, margin: "6px 0 0" }}>
            {data.xongdatActive
              ? `🟢 Đang đua (${data.xongdatWinners.length}/3) • Còn ${formatCountdown(data.xongdatEndsAt, nowMs)}`
              : `⏳ ${data.xongdatWinners.length}/3 Thần Tài 2027`}
          </p>
        </SpotlightGlassCard>
        <SpotlightGlassCard>
          <div style={{ fontSize: 13, fontWeight: 700, color: "#F9A8D4" }}>
            💘 4. Se Duyên & Giải Đấu UNO 2v2
          </div>
          <p className="muted" style={{ fontSize: 12, margin: "6px 0 0" }}>
            {data.seduyenFreeRingActive ? "💍 Đang tài trợ Nhẫn Cưới miễn phí" : "🃏 Đăng ký cặp đôi bằng /tetevent seduyen"}
          </p>
        </SpotlightGlassCard>
      </div>

      {/* 2. ARG Web Clue Zone */}
      <SpotlightGlassCard
        beam={data.argActive}
        variant={data.argActive ? "crimson" : "aurora"}
      >
        <span className="eyebrow" style={{ color: data.argActive ? "#FCA5A5" : undefined }}>
          🕵️ KHU VỰC MẬT MÃ WEB (ARG ZONE)
        </span>
        <h2 style={{ fontSize: 18, margin: "6px 0 8px" }}>
          Điệp Vụ Giải Cứu Đồng Hồ Giao Thừa
        </h2>
        {data.argActive && data.argWebClue ? (
          <div
            style={{
              padding: 16,
              borderRadius: 14,
              background: "rgba(239, 68, 68, 0.14)",
              border: "1px solid rgba(252, 165, 165, 0.4)",
            }}
          >
            <div style={{ fontSize: 12, color: "#FCA5A5", marginBottom: 6 }}>
              🚨 TÍN HIỆU GIẢI MÃ ĐƯỢC CHẶN BỞI MOONYS WEB:
            </div>
            <div
              className="mapp-mono"
              style={{ fontSize: 16, fontWeight: 700, color: "#FEF08A", wordBreak: "break-word" }}
            >
              {data.argWebClue}
            </div>
            {data.argNpcKeyword ? (
              <p className="muted" style={{ fontSize: 12, marginTop: 8, marginBottom: 10 }}>
                💡 Gợi ý NPC: Thử dùng lệnh <code>/ask</code> trên Discord và nhắc tới từ khóa bí mật{" "}
                <code>{data.argNpcKeyword}</code>!
              </p>
            ) : null}
            <Link href="/moonys/redeem" className="btn primary" style={{ display: "inline-flex" }}>
              🎁 Nhập Mật Mã Tại /redeem
            </Link>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Mảnh mật mã web sẽ phát sáng tại đây ngay khi Sự Cố Hacker được kích hoạt lúc Giao Thừa.
          </p>
        )}
      </SpotlightGlassCard>

      {/* 3. Thần Tài Xông Đất Checklist & Hall of Fame */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))", gap: 18 }}>
        <SpotlightGlassCard>
          <span className="eyebrow">✨ TIẾN ĐỘ THẦN TÀI XÔNG ĐẤT</span>
          <h2 style={{ fontSize: 18, margin: "6px 0 10px" }}>3 Nhiệm Vụ Solo Xông Đất</h2>
          {data.xongdatChecklist ? (
            <div style={{ display: "grid", gap: 8, fontSize: 13 }}>
              <div>
                {data.xongdatChecklist.chatDone ? "✅" : "⏳"} 1. Gửi lời chúc Tết trong kênh chat Discord
              </div>
              <div>
                {data.xongdatChecklist.dailyDone ? "✅" : "⏳"} 2. Nhận lộc <code>/daily</code> hôm nay
              </div>
              <div>
                {data.xongdatChecklist.miniappDone ? "✅" : "⏳"} 3. Mini App: 2048 ≥ 512 (hiện{" "}
                <b>{data.xongdatChecklist.best2048}</b>) hoặc thắng Nối 4 (hiện{" "}
                <b>{data.xongdatChecklist.connect4Wins}</b>)
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
                <Link href="/moonys/games/2048" className="btn" style={{ fontSize: 12 }}>
                  🔢 Chơi 2048
                </Link>
                <Link href="/moonys/games/connect4" className="btn" style={{ fontSize: 12 }}>
                  🔴🟡 Chơi Nối 4
                </Link>
              </div>
            </div>
          ) : (
            <p className="muted" style={{ fontSize: 13 }}>Đăng nhập để theo dõi tiến độ cá nhân.</p>
          )}

          <div style={{ marginTop: 14, borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: 12 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#FDE68A", marginBottom: 8 }}>
              👑 Bảng Vàng Top 3 Thần Tài 2027
            </div>
            {data.xongdatWinners.length > 0 ? (
              <div style={{ display: "grid", gap: 6 }}>
                {data.xongdatWinners.map((w) => (
                  <div key={w.userId} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                    <span className="mapp-mono">#{w.rank}</span>
                    {w.avatarUrl ? (
                      <img src={w.avatarUrl} alt="" width={22} height={22} style={{ borderRadius: "50%" }} />
                    ) : null}
                    <span>{w.displayName}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: 12 }}>Chưa có người về đích.</p>
            )}
          </div>
        </SpotlightGlassCard>

        {/* 4. UNO 2v2 Couple Teams */}
        <SpotlightGlassCard>
          <span className="eyebrow">💘 GIẢI ĐẤU UNO 2v2 CẶP ĐÔI</span>
          <h2 style={{ fontSize: 18, margin: "6px 0 8px" }}>
            Danh Sách Đội Thi Đấu ({data.uno2v2Teams.length})
          </h2>
          <p className="muted" style={{ fontSize: 12, margin: "0 0 10px" }}>
            🎙️ Luật Vui Voice: Không được đọc thẳng tên lá bài trên mic, chỉ được ra ám hiệu bóng gió!
          </p>
          {data.uno2v2Teams.length > 0 ? (
            <div style={{ display: "grid", gap: 8, marginBottom: 12 }}>
              {data.uno2v2Teams.map((team, idx) => (
                <div
                  key={team.teamId || idx}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 10,
                    background: "rgba(255,255,255,0.04)",
                    fontSize: 13,
                  }}
                >
                  <div style={{ fontWeight: 700, color: "#F9A8D4" }}>
                    #{idx + 1} {team.teamName}
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {team.captainName} &amp; {team.partnerName}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ fontSize: 12, marginBottom: 12 }}>
              Chưa có cặp đôi nào đăng ký. Dùng <code>/tetevent seduyen</code> trên Discord để ghi danh!
            </p>
          )}
          <Link href="/moonys/games/uno" className="btn primary" style={{ display: "inline-flex" }}>
            🃏 Vào Sảnh UNO 2v2
          </Link>
        </SpotlightGlassCard>
      </div>

      {/* 5. Top 10 Bếp Lửa Moonys */}
      <SpotlightGlassCard>
        <span className="eyebrow">🟩 BẾP LỬA MOONYS</span>
        <h2 style={{ fontSize: 18, margin: "6px 0 12px" }}>
          Top Đầu Bếp Ngày Tết
        </h2>
        {data.topChefs.length > 0 ? (
          <div style={{ display: "grid", gap: 8 }}>
            {data.topChefs.map((chef, idx) => (
              <div
                key={chef.userId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "8px 12px",
                  borderRadius: 10,
                  background: "rgba(255,255,255,0.04)",
                  fontSize: 13,
                  gap: 10,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="mapp-mono" style={{ width: 24 }}>#{idx + 1}</span>
                  {chef.avatarUrl ? (
                    <img src={chef.avatarUrl} alt="" width={24} height={24} style={{ borderRadius: "50%" }} />
                  ) : null}
                  <span>{chef.displayName}</span>
                </div>
                <div className="mapp-mono muted" style={{ fontSize: 12 }}>
                  🟩 {chef.banhChung} • 👑 {chef.mamCo} • 🎫 {chef.raffleTickets} •{" "}
                  <b style={{ color: "#FDE68A" }}>{chef.chefPoints.toLocaleString("en-US")}đ</b>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Chưa có đầu bếp nào gói bánh trong Bếp Lửa Moonys.
          </p>
        )}
      </SpotlightGlassCard>
    </div>
  );
}
