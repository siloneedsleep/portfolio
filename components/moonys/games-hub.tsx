"use client";

import { Coins, Lock, ShieldCheck, Sparkles, Swords, Users } from "lucide-react";
import Link from "next/link";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { Tilt3DCard } from "@/src/components/moonys/ui/tilt-3d-card";

type GameSpec = {
  id: "uno" | "chess" | "gomoku" | "connect4" | "2048";
  icon: string;
  title: string;
  subtitle: string;
  badge: string;
  flagship: boolean;
  players: string;
  description: string;
  highlights: readonly string[];
  freeOnly?: boolean;
};

const PLANNED_GAMES: readonly GameSpec[] = [
  {
    id: "uno",
    icon: "🃏",
    title: "UNO Cổ Điển 1:1",
    subtitle: "108 lá chuẩn gốc • Thách thức +4 • 2v2 & AI",
    badge: "🟢 Đang Hoạt Động — Chơi Ngay!",
    flagship: true,
    players: "2 – 4 người chơi • 2v2 & Bot AI",
    description:
      "Bộ bài 108 lá chuẩn gốc, cơ chế Thách thức +4 minh bạch, nút Hô / Bắt lỗi UNO thời gian thực ngay trong Discord Voice Activity và trình duyệt.",
    highlights: ["108 lá chuẩn gốc", "Thách thức +4", "Hô / Bắt lỗi UNO", "Chế độ 2v2 & Bot AI"],
  },
  {
    id: "chess",
    icon: "♟️",
    title: "Cờ Vua (Chess)",
    subtitle: "Chuẩn FIDE • Blitz / Rapid & Elo",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "PvP trực tiếp • Đấu AI & Bảng Elo",
    description:
      "Chuẩn luật FIDE quốc tế (nhập thành, bắt tốt qua đường, phong cấp, đồng hồ blitz/rapid) kèm hệ thống xếp hạng Elo toàn server.",
    highlights: ["Chuẩn luật FIDE", "Đồng hồ Blitz / Rapid", "PvP & AI nhiều cấp", "Bảng xếp hạng Elo"],
  },
  {
    id: "gomoku",
    icon: "❌⭕",
    title: "Cờ Caro 15×15",
    subtitle: "Bàn 15×15 sắc nét • Thách đấu Voice",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "2 người chơi • Tạo phòng 1 chạm",
    description:
      "Bàn cờ 15×15 sắc nét hỗ trợ phóng to mượt trên di động, luật chặn 2 đầu tùy chọn và thách đấu trực tiếp cùng bạn bè trong kênh thoại.",
    highlights: ["Bàn chuẩn 15×15", "Luật chặn 2 đầu", "Thách đấu Voice", "Khán giả xem trực tiếp"],
  },
  {
    id: "connect4",
    icon: "🔴🟡",
    title: "Nối 4 (Connect 4)",
    subtitle: "7 cột × 6 hàng • Ván nhanh 90 giây",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "2 người chơi • Ván nhanh 90 giây",
    description:
      "Thả quân chiến thuật 7 cột × 6 hàng với hiệu ứng vật lý mượt mà, cực hợp giải trí nhanh trong lúc chờ đồng đội vào trận.",
    highlights: ["Ván nhanh 90 giây", "Đấu bạn bè / Bot AI", "Giao hữu 0đ", "Kèo MoonCoin"],
  },
  {
    id: "2048",
    icon: "🔢",
    title: "2048 Moonys",
    subtitle: "Ghép ngọc Ánh Trăng • Đua kỷ lục tuần",
    badge: "Sắp mở cửa — Phase 3",
    flagship: false,
    players: "1 người chơi • Đua điểm tuần",
    description:
      "Ghép ngọc Ánh Trăng chạm mốc 2048 & 4096, lưu kỷ lục trực tiếp lên hồ sơ Moonys hoàn toàn miễn phí ngay cả khi đang nợ.",
    highlights: ["Miễn phí 100%", "Lưu kỷ lục tuần", "Hỗ trợ phím & vuốt", "Mở ngay cả khi đang nợ"],
    freeOnly: true,
  },
];

function GameVectorEmblem({ id }: { id: GameSpec["id"] }) {
  return (
    <div
      aria-hidden="true"
      style={{
        width: 56,
        height: 56,
        borderRadius: 17,
        display: "grid",
        placeItems: "center",
        background:
          "linear-gradient(135deg, rgba(139, 92, 246, 0.26) 0%, rgba(99, 102, 241, 0.2) 50%, rgba(56, 189, 248, 0.24) 100%)",
        border: "1px solid rgba(165, 180, 252, 0.36)",
        boxShadow: "0 0 22px rgba(99, 102, 241, 0.26)",
        flexShrink: 0,
      }}
    >
      {id === "uno" ? (
        <svg width="30" height="30" viewBox="0 0 32 32" fill="none">
          <rect x="4" y="4" width="17" height="24" rx="4" fill="#6366F1" fillOpacity="0.45" stroke="#C8B6FF" strokeWidth="1.5" />
          <rect x="11" y="4" width="17" height="24" rx="4" fill="#0B1026" stroke="#38BDF8" strokeWidth="1.6" />
          <ellipse cx="19.5" cy="16" rx="5.5" ry="8" transform="rotate(22 19.5 16)" stroke="#C8B6FF" strokeWidth="1.6" />
          <text x="19.5" y="19" textAnchor="middle" fill="#7DD3FC" fontSize="8" fontWeight="800">
            +4
          </text>
        </svg>
      ) : id === "chess" ? (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <path
            d="M10 26H22M11 22H21L19.5 13.5L22 10.5L18.5 9.5L16 6L13.5 9.5L10 10.5L12.5 13.5L11 22Z"
            stroke="#C8B6FF"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="5" r="1.5" fill="#38BDF8" />
        </svg>
      ) : id === "gomoku" ? (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <path d="M7 11H25M7 21H25M11 7V25M21 7V25" stroke="#6366F1" strokeOpacity="0.7" strokeWidth="1.4" />
          <circle cx="16" cy="16" r="3.4" stroke="#38BDF8" strokeWidth="1.8" />
          <path d="M8.5 8.5L13.5 13.5M13.5 8.5L8.5 13.5" stroke="#C8B6FF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      ) : id === "connect4" ? (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <rect x="5" y="6" width="22" height="20" rx="4" stroke="#818CF8" strokeWidth="1.6" />
          <circle cx="11.5" cy="12.5" r="2.4" fill="#C8B6FF" />
          <circle cx="20.5" cy="12.5" r="2.4" fill="#38BDF8" />
          <circle cx="11.5" cy="19.5" r="2.4" fill="#38BDF8" />
          <circle cx="20.5" cy="19.5" r="2.4" fill="#C8B6FF" />
        </svg>
      ) : (
        <svg width="28" height="28" viewBox="0 0 32 32" fill="none">
          <rect x="5" y="5" width="22" height="22" rx="5" stroke="#38BDF8" strokeWidth="1.6" />
          <text x="16" y="19.5" textAnchor="middle" fill="#C8B6FF" fontSize="9.5" fontWeight="800">
            2048
          </text>
        </svg>
      )}
    </div>
  );
}

export function GamesHub({
  inDebt,
  formattedWallet,
  unoActiveRooms = 0,
}: {
  inDebt: boolean;
  formattedWallet: string;
  unoActiveRooms?: number;
}) {
  const flagship = PLANNED_GAMES[0];
  const arcadeGrid = PLANNED_GAMES.slice(1);

  return (
    <div>
      <header style={{ marginBottom: 22 }}>
        <span className="eyebrow">MOONYS ARCADE LOBBY</span>
        <h1 style={{ fontSize: 28, margin: "6px 0 8px" }}>
          🎮 Sảnh <span className="mapp-text-gradient">Game Hub</span>
        </h1>
        <p className="muted" style={{ margin: 0, maxWidth: 740 }}>
          Mọi trò chơi hỗ trợ song song chế độ{" "}
          <strong style={{ color: "#A7F3D0" }}>Giao hữu 0đ</strong> mở tự do cho toàn bộ thành viên
          và <strong style={{ color: "#C8B6FF" }}>Kèo MoonCoin</strong> đồng bộ trực tiếp với ví
          Moonys BOT.
        </p>
      </header>

      {/* Stake & Debt Status Strip */}
      <SpotlightGlassCard style={{ marginBottom: 20, padding: "16px 20px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <span className="badge badge-good" style={{ fontSize: 12, padding: "7px 13px" }}>
              <ShieldCheck size={14} aria-hidden="true" />
              Giao hữu 0đ: Mở tự do cho mọi tài khoản
            </span>

            {inDebt ? (
              <span className="badge badge-bad" style={{ fontSize: 12, padding: "7px 13px" }}>
                <Lock size={14} aria-hidden="true" />
                Kèo MoonCoin: Đang khóa do nợ (<span className="mapp-mono">{formattedWallet}</span>)
              </span>
            ) : (
              <span className="badge badge-aurora" style={{ fontSize: 12, padding: "7px 13px" }}>
                <Coins size={14} aria-hidden="true" />
                Kèo MoonCoin: Sẵn sàng (<span className="mapp-mono">{formattedWallet}</span>)
              </span>
            )}
          </div>

          {inDebt ? (
            <Link href="/moonys" className="mapp-btn mapp-btn-emerald" style={{ minBlockSize: 38 }}>
              Về Trang Chủ cày trả nợ
            </Link>
          ) : null}
        </div>
      </SpotlightGlassCard>

      {/* Featured Full-Width Flagship UNO Card */}
      <Tilt3DCard maxTilt={3.5} style={{ marginBottom: 16 }}>
        <SpotlightGlassCard beam beamDuration={9} variant="flagship" as="article">
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 16,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 15 }}>
              <GameVectorEmblem id={flagship.id} />
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h2 style={{ fontSize: 22, margin: 0 }}>
                    {flagship.icon} {flagship.title}
                  </h2>
                  <span className="badge badge-aurora">
                    <Sparkles size={12} aria-hidden="true" />
                    {flagship.badge}
                  </span>
                </div>
                <div
                  style={{
                    fontSize: 13,
                    color: "#A5B4FC",
                    fontWeight: 600,
                    marginTop: 4,
                  }}
                >
                  {flagship.subtitle}
                </div>
                <span
                  style={{
                    fontSize: 12,
                    color: "#93A0CB",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 5,
                    marginTop: 4,
                  }}
                >
                  <Users size={13} aria-hidden="true" />
                  {flagship.players}
                </span>
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <span className="badge badge-good">Giao hữu 0đ</span>
              <span className={`badge ${inDebt ? "badge-bad" : "badge-aurora"}`}>
                <Swords size={12} aria-hidden="true" />
                {inDebt ? "Kèo MoonCoin (Khóa Nợ)" : "Kèo MoonCoin"}
              </span>
            </div>
          </div>

          <p className="muted" style={{ margin: "16px 0 0", fontSize: 13.5, maxWidth: 820 }}>
            {flagship.description}
          </p>

          <div className="chip-list">
            {flagship.highlights.map((chip) => (
              <span key={chip} className="chip">
                {chip}
              </span>
            ))}
          </div>

          <div className="uno-hub-cta">
            <Link href="/moonys/games/uno" className="mapp-btn mapp-cta-btn">
              🃏 Chơi UNO Ngay
            </Link>
            <span className="badge badge-good">
              <Users size={12} aria-hidden="true" />
              {unoActiveRooms.toLocaleString("vi-VN")} phòng đang hoạt động
            </span>
          </div>
        </SpotlightGlassCard>
      </Tilt3DCard>

      {/* 2x2 Bento Grid for Chess, Caro 15x15, Connect 4, and 2048 */}
      <section className="mapp-games-bento">
        {arcadeGrid.map((game) => (
          <Tilt3DCard key={game.id} maxTilt={5}>
            <SpotlightGlassCard
              as="article"
              className="h-full"
              style={{
                height: "100%",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: 10,
                    flexWrap: "wrap",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 13 }}>
                    <GameVectorEmblem id={game.id} />
                    <div>
                      <h2 style={{ fontSize: 18.5, margin: 0 }}>
                        {game.icon} {game.title}
                      </h2>
                      <span
                        style={{
                          fontSize: 12,
                          color: "#9AA5CE",
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          marginTop: 3,
                        }}
                      >
                        <Users size={13} aria-hidden="true" />
                        {game.players}
                      </span>
                    </div>
                  </div>
                  <span className="mapp-role-pill" data-tone="lavender">
                    <Sparkles size={11} aria-hidden="true" />
                    {game.badge}
                  </span>
                </div>

                <p className="muted" style={{ margin: "14px 0 0", fontSize: 13 }}>
                  {game.description}
                </p>

                <div className="chip-list">
                  {game.highlights.map((chip) => (
                    <span key={chip} className="chip">
                      {chip}
                    </span>
                  ))}
                </div>
              </div>

              <div
                style={{
                  marginTop: 18,
                  paddingTop: 14,
                  borderTop: "1px solid rgba(165, 180, 252, 0.14)",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                }}
              >
                <span className="badge badge-good">✓ Giao hữu 0đ</span>
                {game.freeOnly ? (
                  <span className="badge badge-aurora">Đua kỷ lục miễn phí</span>
                ) : (
                  <span className={`badge ${inDebt ? "badge-bad" : "badge-aurora"}`}>
                    <Swords size={12} aria-hidden="true" />
                    {inDebt ? "Kèo MoonCoin tạm khóa" : "Kèo MoonCoin"}
                  </span>
                )}
              </div>
            </SpotlightGlassCard>
          </Tilt3DCard>
        ))}
      </section>
    </div>
  );
}
