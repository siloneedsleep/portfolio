"use client";

import {
  ArrowRight,
  CircleDot,
  Coins,
  Crown,
  Gamepad2,
  Grid3x3,
  Hash,
  Layers,
  Lock,
  ShieldCheck,
  Swords,
  Trophy,
  Users,
} from "lucide-react";
import Link from "next/link";
import { stripEmoji } from "@/components/nocturne";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { VoiceChannelRoomsBanner } from "@/src/components/moonys/games/VoiceChannelRoomsBanner";
import { EditorialHeadline } from "@/src/components/moonys/ui/EditorialHeadline";
import { ShiftRevealCard } from "@/src/components/moonys/ui/ShiftRevealCard";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { Tilt3DCard } from "@/src/components/moonys/ui/tilt-3d-card";

type GameSpec = {
  id: "uno" | "chess" | "gomoku" | "connect4" | "2048";
  href: string;
  ctaLabel: string;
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
    ctaLabel: "Vào phòng UNO",
    title: "UNO Cổ Điển",
    subtitle: "Bộ 108 lá chuẩn · Thách +4 · Đấu đôi 2v2 & Bot",
    badge: "Đang mở",
    flagship: true,
    players: "2 – 4 người chơi · 2v2 & Bot",
    description:
      "Đầy đủ 108 lá bài chuẩn, cơ chế xét bài Thách +4 rõ ràng, nút Hô và Bắt lỗi UNO theo thời gian thực ngay trong kênh thoại Discord hoặc trình duyệt.",
    highlights: ["Bộ 108 lá chuẩn", "Thách +4 minh bạch", "Hô & Bắt lỗi UNO", "Đấu 2v2 & Máy"],
  },
  {
    id: "chess",
    href: "/moonys/games/chess",
    ctaLabel: "Vào bàn Cờ Vua",
    title: "Cờ Vua",
    subtitle: "Luật FIDE · Đồng hồ Blitz / Rapid & Elo",
    badge: "Đang mở",
    flagship: false,
    players: "Đấu người tính Elo · Đấu máy 3 cấp",
    description:
      "Đầy đủ luật FIDE (nhập thành, bắt tốt qua đường, phong cấp, đồng hồ 3 / 5 / 10 phút) kèm bảng điểm Elo chung toàn máy chủ.",
    highlights: ["Đủ luật FIDE", "Đồng hồ 3/5/10 phút", "Máy 3 mức khó", "Tính điểm Elo"],
  },
  {
    id: "gomoku",
    href: "/moonys/games/caro",
    ctaLabel: "Vào bàn Caro",
    title: "Cờ Caro 15×15",
    subtitle: "Bàn 15×15 · Tùy chọn luật chặn 2 đầu",
    badge: "Đang mở",
    flagship: false,
    players: "2 người chơi · Đấu máy & Đấu người",
    description:
      "Bàn cờ 15×15 có chế độ thu phóng dễ nhìn trên điện thoại, hỗ trợ bật/tắt luật chặn 2 đầu quen thuộc và cho phép bạn bè vào xem trực tiếp.",
    highlights: ["Bàn 15×15", "Luật chặn 2 đầu", "20 giây mỗi nước", "Cho phép xem trực tiếp"],
  },
  {
    id: "connect4",
    href: "/moonys/games/connect4",
    ctaLabel: "Vào bàn Nối 4",
    title: "Nối 4 (Connect 4)",
    subtitle: "Khung 7 cột × 6 hàng · Ván nhanh 2 phút",
    badge: "Đang mở",
    flagship: false,
    players: "2 người chơi · Đấu máy & Đấu người",
    description:
      "Thả quân theo cột trên bàn 7×6, nối 4 quân liên tiếp theo hàng ngang, dọc hoặc chéo để giành chiến thắng.",
    highlights: ["Khung 7×6", "Đấu máy 5-ply", "Kèo MoonCoin", "Giao hữu 0đ"],
  },
  {
    id: "2048",
    href: "/moonys/games/2048",
    ctaLabel: "Chơi 2048",
    title: "2048 Moonys",
    subtitle: "Ghép ô số · Nhận thưởng mốc 512 / 1024 / 2048",
    badge: "Đang mở",
    flagship: false,
    players: "1 người chơi · Tích điểm nhận MoonCoin",
    description:
      "Ghép các ô số chạm mốc 512, 1024 và 2048 để nhận MoonCoin cùng EXP mỗi ngày. Hỗ trợ phím mũi tên và thao tác vuốt trên màn hình cảm ứng.",
    highlights: ["Miễn phí hoàn toàn", "Thưởng MoonCoin & EXP", "Hỗ trợ phím & vuốt", "Mở khi đang âm ví"],
    freeOnly: true,
  },
];

function GameEmblem({ id }: { id: GameSpec["id"] }) {
  const Icon =
    id === "uno"
      ? Layers
      : id === "chess"
        ? Crown
        : id === "gomoku"
          ? Grid3x3
          : id === "connect4"
            ? CircleDot
            : Hash;

  return (
    <div
      aria-hidden="true"
      style={{
        width: 48,
        height: 48,
        borderRadius: 12,
        display: "grid",
        placeItems: "center",
        background: "rgba(255, 255, 255, 0.08)",
        border: "1px solid rgba(255, 255, 255, 0.16)",
        borderTopColor: "rgba(255, 255, 255, 0.26)",
        color: "#EDEDEF",
        flexShrink: 0,
      }}
    >
      <Icon size={22} strokeWidth={1.5} />
    </div>
  );
}

const PILL_CLASS =
  "inline-flex items-center gap-1.5 leading-none not-italic font-sans";
const PILL_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
  lineHeight: 1,
  fontStyle: "normal",
} as const;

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
    details: "Đang ở Kho Trò Chơi Moonys",
    state: "Chọn phòng chơi",
  });
  const flagship = LIVE_GAMES[0];
  const arcadeGrid = LIVE_GAMES.slice(1);
  const cleanWallet = stripEmoji(formattedWallet);

  const roomCountFor = (id: GameSpec["id"]): number => {
    if (id === "uno") return unoActiveRooms;
    if (id === "chess") return chessActiveRooms;
    if (id === "gomoku") return caroActiveRooms;
    if (id === "connect4") return connect4ActiveRooms;
    return 0;
  };

  return (
    <div>
      <header style={{ marginBottom: 24 }}>
        <EditorialHeadline
          eyebrow="KHO TRÒ CHƠI MOONYS · 5 PHÒNG ĐANG MỞ"
          icon={<Gamepad2 size={24} strokeWidth={1.6} aria-hidden="true" />}
          title="Kho Trò Chơi"
          subtitle={
            <>
              Hỗ trợ bàn <strong className="text-zinc-200">Giao hữu 0đ</strong> miễn phí và bàn{" "}
              <strong className="text-zinc-200">Kèo MoonCoin</strong> đồng bộ trực tiếp ví Moonys BOT.
            </>
          }
        />
      </header>

      <VoiceChannelRoomsBanner autoPollAllGames />

      <SpotlightGlassCard style={{ marginBottom: 20, padding: "15px 20px" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
            <span
              className={`badge badge-good ${PILL_CLASS}`}
              style={{ ...PILL_STYLE, fontSize: 11.5, padding: "6px 11px" }}
            >
              <ShieldCheck size={13} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
              <span>Giao hữu 0đ: Mở cho mọi thành viên</span>
            </span>

            {economyBanned ? (
              <span
                className={`badge badge-bad ${PILL_CLASS}`}
                style={{ ...PILL_STYLE, fontSize: 11.5, padding: "6px 11px" }}
              >
                <Lock size={13} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                <span>Kèo MoonCoin: Tạm khóa (Ban Economy)</span>
              </span>
            ) : inDebt ? (
              <span
                className={`badge badge-bad ${PILL_CLASS}`}
                style={{ ...PILL_STYLE, fontSize: 11.5, padding: "6px 11px" }}
              >
                <Lock size={13} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                <span>
                  Kèo MoonCoin: Tạm khóa do âm ví (<span className="mapp-mono">{cleanWallet}</span>)
                </span>
              </span>
            ) : (
              <span
                className={`badge badge-aurora ${PILL_CLASS}`}
                style={{ ...PILL_STYLE, fontSize: 11.5, padding: "6px 11px" }}
              >
                <Coins size={13} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                <span>
                  Ví khả dụng: <span className="mapp-mono">{cleanWallet}</span>
                </span>
              </span>
            )}
          </div>

          {inDebt && !economyBanned ? (
            <Link href="/moonys" className="mapp-btn mapp-btn-ghost" style={{ minBlockSize: 36 }}>
              Về sảnh chính nhận thưởng trả nợ
            </Link>
          ) : null}
        </div>
      </SpotlightGlassCard>

      <Tilt3DCard maxTilt={2} style={{ marginBottom: 20 }}>
        <SpotlightGlassCard beam variant="flagship" as="article">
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
              <GameEmblem id={flagship.id} />
              <div>
                <div className="flex flex-wrap items-center gap-2" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <h2 style={{ fontSize: 21, margin: 0, lineHeight: 1.2 }}>{flagship.title}</h2>
                  <span
                    className={`mapp-sync-pill ${PILL_CLASS}`}
                    style={{ ...PILL_STYLE, padding: "5px 10px" }}
                  >
                    <span className="mapp-sync-dot shrink-0" aria-hidden="true" />
                    <span>{flagship.badge}</span>
                  </span>
                </div>
                <div style={{ fontSize: 13, color: "#C4C7CE", fontWeight: 500, marginTop: 4 }}>
                  {flagship.subtitle}
                </div>
                <span
                  className={PILL_CLASS}
                  style={{
                    ...PILL_STYLE,
                    fontSize: 12,
                    color: "#8A8F98",
                    marginTop: 6,
                  }}
                >
                  <Users size={13} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                  <span>{flagship.players}</span>
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <span
                className={`badge badge-neutral ${PILL_CLASS}`}
                style={{ ...PILL_STYLE, padding: "6px 10px" }}
              >
                Giao hữu 0đ
              </span>
              <span
                className={`badge ${inDebt ? "badge-bad" : "badge-aurora"} ${PILL_CLASS}`}
                style={{ ...PILL_STYLE, padding: "6px 10px" }}
              >
                <Swords size={12} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
                <span>{inDebt ? "Kèo MoonCoin (Tạm khóa)" : "Kèo MoonCoin"}</span>
              </span>
            </div>
          </div>

          <p className="muted" style={{ margin: "16px 0 0", fontSize: 13.5, maxWidth: 800 }}>
            {flagship.description}
          </p>

          <div className="chip-list">
            {flagship.highlights.map((chip) => (
              <span
                key={chip}
                className={`badge badge-neutral ${PILL_CLASS}`}
                style={{ ...PILL_STYLE, padding: "6px 10px", fontSize: 11.5 }}
              >
                {chip}
              </span>
            ))}
          </div>

          <div
            className="uno-hub-cta flex flex-wrap items-center gap-3"
            style={{
              marginTop: 20,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Link href={flagship.href} className="mapp-btn mapp-cta-btn">
              <span>{flagship.ctaLabel}</span>
              <ArrowRight size={15} strokeWidth={1.5} aria-hidden="true" />
            </Link>
            <span
              className={`badge badge-neutral ${PILL_CLASS}`}
              style={{ ...PILL_STYLE, padding: "7px 11px" }}
            >
              <Users size={12} strokeWidth={1.5} aria-hidden="true" className="shrink-0" />
              <span>{unoActiveRooms.toLocaleString("vi-VN")} bàn đang mở</span>
            </span>
          </div>
        </SpotlightGlassCard>
      </Tilt3DCard>

      <section className="mapp-games-bento">
        {arcadeGrid.map((game) => {
          const activeRooms = roomCountFor(game.id);
          return (
            <ShiftRevealCard
              key={game.id}
              topContent={
                <>
                  <div className="flex flex-wrap items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3.5">
                      <GameEmblem id={game.id} />
                      <div>
                        <h2 className="m-0 text-[18px] font-semibold leading-tight tracking-[-0.015em] text-[#F4F5F7]">
                          {game.title}
                        </h2>
                        <span
                          className={`${PILL_CLASS} mt-1.5 text-xs text-[#8A8F98]`}
                          style={PILL_STYLE}
                        >
                          <Users size={13} strokeWidth={1.6} aria-hidden="true" className="shrink-0" />
                          <span>{game.players}</span>
                        </span>
                      </div>
                    </div>
                    <span
                      className={`mapp-sync-pill ${PILL_CLASS}`}
                      style={{ ...PILL_STYLE, padding: "5px 10px" }}
                    >
                      <span className="mapp-sync-dot shrink-0" aria-hidden="true" />
                      <span>{game.badge}</span>
                    </span>
                  </div>

                  <p className="m-0 text-[13px] leading-relaxed text-[#8A8F98]">
                    {game.description}
                  </p>
                </>
              }
              revealContent={
                <div className="flex flex-wrap items-center gap-1.5">
                  {game.highlights.map((chip) => (
                    <span
                      key={chip}
                      className={`badge badge-neutral ${PILL_CLASS}`}
                      style={{ ...PILL_STYLE, padding: "5px 9px", fontSize: 11 }}
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              }
              footerContent={
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
                  <Link href={game.href} className="mapp-btn mapp-btn-ghost">
                    <span>{game.ctaLabel}</span>
                    <ArrowRight size={14} strokeWidth={1.6} aria-hidden="true" />
                  </Link>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {game.id === "2048" ? (
                      <span
                        className={`badge badge-neutral ${PILL_CLASS}`}
                        style={{ ...PILL_STYLE, padding: "6px 10px" }}
                      >
                        <Trophy size={12} strokeWidth={1.6} aria-hidden="true" className="shrink-0" />
                        <span>
                          Cao nhất:{" "}
                          <span className="mapp-mono tabular-nums">
                            {best2048.toLocaleString("vi-VN")}
                          </span>
                        </span>
                      </span>
                    ) : (
                      <>
                        {game.id === "chess" ? (
                          <span
                            className={`badge badge-aurora ${PILL_CLASS}`}
                            style={{ ...PILL_STYLE, padding: "6px 10px" }}
                          >
                            <span>
                              Elo <span className="mapp-mono tabular-nums">{chessElo}</span>
                            </span>
                          </span>
                        ) : null}
                        <span
                          className={`badge badge-neutral ${PILL_CLASS}`}
                          style={{ ...PILL_STYLE, padding: "6px 10px" }}
                        >
                          <Users size={12} strokeWidth={1.6} aria-hidden="true" className="shrink-0" />
                          <span className="tabular-nums">{activeRooms} bàn mở</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              }
            />
          );
        })}
      </section>
    </div>
  );
}
