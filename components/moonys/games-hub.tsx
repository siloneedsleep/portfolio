"use client";

import { Coins, Lock, ShieldCheck, Sparkles, Swords, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { VoiceChannelRoomsBanner } from "@/src/components/moonys/games/VoiceChannelRoomsBanner";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { Tilt3DCard } from "@/src/components/moonys/ui/tilt-3d-card";

type GameSpec = {
  id: "uno" | "chess" | "gomoku" | "connect4" | "2048";
  href: string;
  ctaLabel: string;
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

const LIVE_GAMES: readonly GameSpec[] = [
  {
    id: "uno",
    href: "/moonys/games/uno",
    ctaLabel: "🃏 Chơi UNO Ngay",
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
    href: "/moonys/games/chess",
    ctaLabel: "♟️ Vào Sảnh Cờ Vua",
    icon: "♟️",
    title: "Cờ Vua (Chess)",
    subtitle: "Chuẩn FIDE • Blitz / Rapid & Elo",
    badge: "🟢 Đang Hoạt Động — Chơi Ngay!",
    flagship: false,
    players: "PvP tính Elo • Đấu Bot AI 3 cấp",
    description:
      "Chuẩn luật FIDE quốc tế (nhập thành, bắt tốt qua đường, phong cấp, đồng hồ 3/5/10 phút) kèm hệ thống xếp hạng Elo toàn server.",
    highlights: ["Chuẩn luật FIDE", "Đồng hồ 3/5/10 phút", "PvP & AI 3 cấp", "Bảng xếp hạng Elo"],
  },
  {
    id: "gomoku",
    href: "/moonys/games/caro",
    ctaLabel: "❌⭕ Vào Sảnh Caro",
    icon: "❌⭕",
    title: "Cờ Caro 15×15",
    subtitle: "Bàn 15×15 sắc nét • Luật Chặn 2 Đầu",
    badge: "🟢 Đang Hoạt Động — Chơi Ngay!",
    flagship: false,
    players: "2 người chơi • Đấu Bot AI & PvP",
    description:
      "Bàn cờ 15×15 sắc nét hỗ trợ phóng to mượt trên di động, tùy chọn Luật Chặn 2 Đầu chuẩn Caro Việt Nam và thách đấu trực tiếp.",
    highlights: ["Bàn chuẩn 15×15", "Luật Chặn 2 Đầu", "Đồng hồ 20 giây", "Khán giả xem trực tiếp"],
  },
  {
    id: "connect4",
    href: "/moonys/games/connect4",
    ctaLabel: "🔴🟡 Vào Sảnh Nối 4",
    icon: "🔴🟡",
    title: "Nối 4 (Connect 4)",
    subtitle: "7 cột × 6 hàng • Vật lý rơi mượt mà",
    badge: "🟢 Đang Hoạt Động — Chơi Ngay!",
    flagship: false,
    players: "2 người chơi • Đấu Bot AI & PvP",
    description:
      "Thả quân chiến thuật 7 cột × 6 hàng với hiệu ứng vật lý rơi mượt mà, kết nối 4 quân thẳng hàng để ăn trọn kèo MoonCoin.",
    highlights: ["Khung 7×6 chuẩn", "Vật lý rơi lò xo", "Bot AI 5-ply", "Kèo MoonCoin"],
  },
  {
    id: "2048",
    href: "/moonys/games/2048",
    ctaLabel: "🔢 Chơi 2048 Ngay",
    icon: "🔢",
    title: "2048 Moonys",
    subtitle: "Ghép ngọc Ánh Trăng • Thưởng mốc mỗi ngày",
    badge: "🟢 Đang Hoạt Động — Chơi Ngay!",
    flagship: false,
    players: "1 người chơi • Đua kỷ lục & Mốc thưởng",
    description:
      "Ghép ngọc Ánh Trăng chạm mốc 512 / 1024 / 2048 nhận MoonCoin + EXP mỗi ngày, hỗ trợ vuốt mượt không cuộn trang và cày trả nợ miễn phí.",
    highlights: ["Miễn phí 100%", "Thưởng MoonCoin + EXP", "Hỗ trợ phím & vuốt", "Mở ngay cả khi đang nợ"],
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
          <circle cx="11.5" cy="12.5" r="2.4" fill="#F43F5E" />
          <circle cx="20.5" cy="12.5" r="2.4" fill="#FACC15" />
          <circle cx="11.5" cy="19.5" r="2.4" fill="#FACC15" />
          <circle cx="20.5" cy="19.5" r="2.4" fill="#F43F5E" />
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
  economyBanned = false,
  formattedWallet,
  unoActiveRooms = 0,
  chessActiveRooms = 0,
  caroActiveRooms = 0,
  connect4ActiveRooms = 0,
  best2048 = 0,
  chessElo = 1200,
}: {
  inDebt: boolean;
  economyBanned?: boolean;
  formattedWallet: string;
  unoActiveRooms?: number;
  chessActiveRooms?: number;
  caroActiveRooms?: number;
  connect4ActiveRooms?: number;
  best2048?: number;
  chessElo?: number;
}) {
  useDiscordPresence({
    details: "Đang dạo Sảnh Moonys Hub",
    state: "Chọn trò chơi & nhiệm vụ",
  });
  const flagship = LIVE_GAMES[0];
  const arcadeGrid = LIVE_GAMES.slice(1);

  const roomCountFor = (id: GameSpec["id"]): number => {
    if (id === "uno") return unoActiveRooms;
    if (id === "chess") return chessActiveRooms;
    if (id === "gomoku") return caroActiveRooms;
    if (id === "connect4") return connect4ActiveRooms;
    return 0;
  };

  return (
    <div>
      <header style={{ marginBottom: 22 }}>
        <span className="eyebrow">MOONYS ARCADE LOBBY • 5 TRÒ CHƠI ĐANG MỞ CỬA</span>
        <h1 style={{ fontSize: 28, margin: "6px 0 8px" }}>
          🎮 Sảnh <span className="mapp-text-gradient">Game Hub</span>
        </h1>
        <p className="muted" style={{ margin: 0, maxWidth: 740 }}>
          Toàn bộ 5 trò chơi đã mở cửa 100%! Hỗ trợ song song chế độ{" "}
          <strong style={{ color: "#A7F3D0" }}>Giao hữu 0đ</strong> mở tự do cho mọi thành viên và{" "}
          <strong style={{ color: "#C8B6FF" }}>Kèo MoonCoin</strong> đồng bộ trực tiếp với ví
          Moonys BOT.
        </p>
      </header>

      <VoiceChannelRoomsBanner autoPollAllGames />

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

            {economyBanned ? (
              <span className="badge badge-bad" style={{ fontSize: 12, padding: "7px 13px" }}>
                <Lock size={14} aria-hidden="true" />
                Kèo MoonCoin: Đang khóa do Ban Economy (Chỉ mở Giao hữu 0đ)
              </span>
            ) : inDebt ? (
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

          {inDebt && !economyBanned ? (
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
                  <span className="badge badge-good">
                    <Sparkles size={12} aria-hidden="true" />
                    {flagship.badge}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: "#A5B4FC", fontWeight: 600, marginTop: 4 }}>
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
            <Link href={flagship.href} className="mapp-btn mapp-cta-btn">
              {flagship.ctaLabel}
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
        {arcadeGrid.map((game) => {
          const activeRooms = roomCountFor(game.id);
          return (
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
                    <span className="badge badge-good" style={{ fontSize: 11.5 }}>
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
                    gap: 10,
                  }}
                >
                  <Link href={game.href} className="mapp-btn mapp-btn-lav">
                    {game.ctaLabel}
                  </Link>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
                    {game.id === "2048" ? (
                      <span className="badge badge-aurora mapp-mono">
                        <Trophy size={12} aria-hidden="true" />
                        Kỷ lục: {best2048.toLocaleString("vi-VN")}
                      </span>
                    ) : (
                      <>
                        {game.id === "chess" ? (
                          <span className="badge badge-aurora mapp-mono">Elo {chessElo}</span>
                        ) : null}
                        <span className="badge badge-neutral">
                          <Users size={12} aria-hidden="true" />
                          {activeRooms} phòng mở
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </SpotlightGlassCard>
            </Tilt3DCard>
          );
        })}
      </section>
    </div>
  );
}
