"use client";

import {
  ArrowRight,
  CircleDot,
  Crown,
  Eye,
  Gamepad2,
  Grid3x3,
  Hash,
  Layers,
  Mic,
  Sparkles,
  Users,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useCallback, useEffect, useState } from "react";
import type { VoiceChannelRoomEntry } from "@/app/moonys/api/games/voice-rooms/route";
import {
  useDiscordActivity,
  useDiscordPresence,
} from "@/components/moonys/discord-activity-provider";
import type { LiveUserProfile } from "@/src/lib/moonys-db";

type ArcadeGameCard = {
  id: "uno" | "chess" | "caro" | "connect4" | "2048";
  href: string;
  emoji: string;
  title: string;
  tagline: string;
  players: string;
  accentFrom: string;
  accentTo: string;
  borderTint: string;
  glowTint: string;
  badgeText: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>;
};

const ARCADE_GAMES: readonly ArcadeGameCard[] = [
  {
    id: "uno",
    href: "/moonys/games/uno",
    emoji: "🃏",
    title: "UNO Cổ Điển",
    tagline: "108 lá chuẩn · Thách +4 · Đấu đôi 2v2",
    players: "2 – 4 người & Bot",
    accentFrom: "from-rose-500/25",
    accentTo: "to-amber-500/15",
    borderTint: "border-rose-400/35 hover:border-rose-300/65",
    glowTint: "hover:shadow-[0_12px_36px_-10px_rgba(244,63,94,0.45)]",
    badgeText: "HOT",
    icon: Layers,
  },
  {
    id: "chess",
    href: "/moonys/games/chess",
    emoji: "♟️",
    title: "Cờ Vua",
    tagline: "Luật FIDE · Blitz / Rapid & Elo",
    players: "PvP Elo · Bot 3 cấp",
    accentFrom: "from-violet-500/25",
    accentTo: "to-indigo-500/15",
    borderTint: "border-violet-400/35 hover:border-violet-300/65",
    glowTint: "hover:shadow-[0_12px_36px_-10px_rgba(139,92,246,0.45)]",
    badgeText: "ELO",
    icon: Crown,
  },
  {
    id: "caro",
    href: "/moonys/games/caro",
    emoji: "❌⭕",
    title: "Cờ Caro",
    tagline: "Bàn 15×15 · Chặn 2 đầu · 20s/nước",
    players: "2 người & Bot",
    accentFrom: "from-sky-500/25",
    accentTo: "to-cyan-500/15",
    borderTint: "border-sky-400/35 hover:border-sky-300/65",
    glowTint: "hover:shadow-[0_12px_36px_-10px_rgba(56,189,248,0.4)]",
    badgeText: "15×15",
    icon: Grid3x3,
  },
  {
    id: "connect4",
    href: "/moonys/games/connect4",
    emoji: "🔴🟡",
    title: "Nối 4",
    tagline: "Khung 7×6 · Ván nhanh 2 phút",
    players: "2 người & Bot",
    accentFrom: "from-amber-500/25",
    accentTo: "to-orange-500/15",
    borderTint: "border-amber-400/35 hover:border-amber-300/65",
    glowTint: "hover:shadow-[0_12px_36px_-10px_rgba(245,158,11,0.4)]",
    badgeText: "NHANH",
    icon: CircleDot,
  },
  {
    id: "2048",
    href: "/moonys/games/2048",
    emoji: "🔢",
    title: "2048",
    tagline: "Ghép số săn thưởng mốc 512–2048",
    players: "Solo · Miễn phí",
    accentFrom: "from-emerald-500/25",
    accentTo: "to-teal-500/15",
    borderTint: "border-emerald-400/35 hover:border-emerald-300/65",
    glowTint: "hover:shadow-[0_12px_36px_-10px_rgba(16,185,129,0.4)]",
    badgeText: "SOLO",
    icon: Hash,
  },
];

export function DiscordActivityArcadeLobby({
  profile,
}: {
  profile: LiveUserProfile;
}) {
  const router = useRouter();
  const activity = useDiscordActivity();
  const channelId = activity.channelId;
  const instanceId = activity.instanceId;

  const [rooms, setRooms] = useState<VoiceChannelRoomEntry[]>([]);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  useDiscordPresence({
    details: "Sảnh Arcade Moonys",
    state: rooms.length > 0
      ? `${rooms.length} bàn đang mở trong kênh`
      : "Chọn trò chơi cùng bạn bè",
  });

  const fetchChannelRooms = useCallback(async () => {
    if (!channelId) return;
    try {
      const res = await fetch(
        `/moonys/api/games/voice-rooms?channelId=${encodeURIComponent(channelId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const body = (await res.json()) as { rooms?: VoiceChannelRoomEntry[] };
      if (Array.isArray(body.rooms)) {
        setRooms(body.rooms);
      }
    } catch {
      // Ignore transient network poll errors
    }
  }, [channelId]);

  useEffect(() => {
    if (!channelId) return;
    void fetchChannelRooms();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchChannelRooms();
      }
    }, 4000);
    return () => window.clearInterval(timer);
  }, [channelId, fetchChannelRooms]);

  async function quickJoin(room: VoiceChannelRoomEntry) {
    if (joiningId) return;
    setJoiningId(room.roomId);
    try {
      const asSpectator = room.status !== "waiting" || room.seatedCount >= room.maxPlayers;
      await fetch(room.joinApi, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asSpectator }),
      }).catch(() => undefined);
      router.push(room.joinHref);
    } finally {
      setJoiningId(null);
    }
  }

  const shortInstanceTag = instanceId
    ? `#${instanceId.slice(-6).toUpperCase()}`
    : channelId
      ? `Kênh …${channelId.slice(-4)}`
      : "Activity Sync";

  return (
    <div className="h-full w-full flex flex-col gap-3 min-h-0">
      {/* Live "Phòng đang mở trong kênh này" Quick-Join Strip */}
      <section
        aria-label="Phòng đang mở trong kênh này"
        className="shrink-0 rounded-2xl border border-purple-300/20 bg-[#170C2B]/80 backdrop-blur-xl px-3 py-2.5 sm:px-4 sm:py-3 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.65)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-lg bg-purple-500/20 border border-purple-300/30 text-purple-200 grid place-items-center shrink-0">
              <Mic size={13} strokeWidth={2} aria-hidden="true" />
            </span>
            <h2 className="text-xs sm:text-sm font-bold text-white tracking-tight truncate">
              Phòng đang mở trong kênh này
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 shrink-0">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {rooms.length > 0 ? `${rooms.length} bàn` : "Đồng bộ kênh"}
            </span>
          </div>

          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-mono text-purple-200/75 bg-white/[0.04] border border-white/10 rounded-full px-2.5 py-0.5">
            <Sparkles size={11} className="text-purple-300" aria-hidden="true" />
            <span>{shortInstanceTag}</span>
          </span>
        </div>

        {rooms.length > 0 ? (
          <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
            {rooms.map((room) => {
              const isFullOrPlaying =
                room.status !== "waiting" || room.seatedCount >= room.maxPlayers;
              return (
                <div
                  key={`${room.game}-${room.roomId}`}
                  className="shrink-0 flex items-center gap-2.5 rounded-xl bg-white/[0.05] border border-purple-200/15 px-3 py-2 hover:border-purple-300/40 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                      <span aria-hidden="true">{room.gameIcon}</span>
                      <span>{room.gameLabel}</span>
                      <code className="text-[10px] px-1.5 py-0.5 rounded bg-black/30 text-purple-200">
                        {room.roomId}
                      </code>
                    </div>
                    <div className="text-[11px] text-purple-200/75 mt-0.5 flex items-center gap-1.5">
                      <span className="truncate max-w-[110px]">{room.hostName}</span>
                      <span>·</span>
                      <span>
                        {room.seatedCount}/{room.maxPlayers}
                      </span>
                      <span>·</span>
                      <span className={room.wager > 0 ? "text-amber-300 font-medium" : ""}>
                        {room.wager > 0
                          ? `${room.wager.toLocaleString("vi-VN")} MC`
                          : "0đ"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={joiningId !== null}
                    onClick={() => void quickJoin(room)}
                    className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg text-xs font-semibold bg-purple-500/85 hover:bg-purple-400 text-white border border-purple-200/30 transition-all shrink-0"
                  >
                    {isFullOrPlaying ? (
                      <Eye size={13} strokeWidth={2} aria-hidden="true" />
                    ) : (
                      <ArrowRight size={13} strokeWidth={2} aria-hidden="true" />
                    )}
                    <span>
                      {joiningId === room.roomId
                        ? "Đang vào…"
                        : isFullOrPlaying
                          ? "Vào xem"
                          : "Vào ngay"}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-purple-200/80">
            <span>
              Chưa có phòng nào mở trong kênh này — chọn một trò chơi bên dưới để tạo bàn, bạn bè bấm{" "}
              <strong className="text-white">Chơi</strong> sẽ vào chung ngay!
            </span>
            <button
              type="button"
              onClick={() =>
                void activity.shareRoomInvite({
                  gameTitle: "Moonys Arcade",
                  roomId: instanceId ? instanceId.slice(0, 8).toUpperCase() : "LOBBY",
                  roomPath: "/moonys",
                })
              }
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-purple-100 hover:text-white bg-white/[0.07] hover:bg-white/[0.12] border border-white/15 rounded-lg px-2.5 py-1 transition-colors"
            >
              <Users size={12} aria-hidden="true" />
              <span>Gửi lời mời vào kênh</span>
            </button>
          </div>
        )}
      </section>

      {/* Instant Full-Screen Tactile Arcade Game Launcher Grid */}
      <section
        aria-label="Chọn trò chơi Moonys Arcade"
        className="flex-1 min-h-0 flex flex-col"
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-3.5 flex-1 min-h-0 auto-rows-fr">
          {ARCADE_GAMES.map((game) => {
            const Icon = game.icon;
            return (
              <Link
                key={game.id}
                href={game.href}
                className={`group relative flex flex-col justify-between rounded-2xl p-3.5 sm:p-4 border bg-gradient-to-br ${game.accentFrom} via-[#170C2B]/90 ${game.accentTo} backdrop-blur-xl ${game.borderTint} ${game.glowTint} transition-all duration-200 hover:-translate-y-1 active:scale-[0.985] overflow-hidden`}
              >
                {/* Top Row: Emoji + Badge */}
                <div className="flex items-start justify-between gap-2">
                  <div className="h-11 w-11 sm:h-12 sm:w-12 rounded-2xl bg-black/35 border border-white/15 grid place-items-center text-2xl sm:text-[26px] shadow-inner group-hover:scale-105 transition-transform">
                    <span aria-hidden="true">{game.emoji}</span>
                  </div>
                  <span className="rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wider bg-white/10 border border-white/15 text-white/90">
                    {game.badgeText}
                  </span>
                </div>

                {/* Middle: Title + Tagline */}
                <div className="my-2 sm:my-3">
                  <h3 className="text-base sm:text-lg font-extrabold text-white tracking-tight leading-snug group-hover:text-purple-100">
                    {game.title}
                  </h3>
                  <p className="text-[11px] sm:text-xs text-purple-100/75 mt-1 leading-snug line-clamp-2">
                    {game.tagline}
                  </p>
                </div>

                {/* Bottom: Players + CTA Pill */}
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                  <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] text-purple-200/80 truncate">
                    <Icon size={12} strokeWidth={1.8} className="shrink-0 opacity-80" />
                    <span className="truncate">{game.players}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/12 group-hover:bg-white/22 px-2 py-1 text-[11px] font-semibold text-white shrink-0 transition-colors">
                    <span>Chơi</span>
                    <ArrowRight
                      size={12}
                      strokeWidth={2.2}
                      className="group-hover:translate-x-0.5 transition-transform"
                      aria-hidden="true"
                    />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Micro Footer Status (hidden on compact PiP) */}
      {!activity.isPip ? (
        <footer className="shrink-0 flex items-center justify-between gap-2 px-1 text-[11px] text-purple-200/65">
          <span className="inline-flex items-center gap-1.5 truncate">
            <Gamepad2 size={13} className="text-purple-300 shrink-0" aria-hidden="true" />
            <span className="truncate">
              Xin chào <strong className="text-purple-100">{profile.displayName}</strong> · Cấp{" "}
              <strong className="text-purple-100">{profile.level}</strong>
              {profile.gameHub?.chessElo ? ` · Elo ${profile.gameHub.chessElo}` : ""}
            </span>
          </span>
          <span className="hidden sm:inline font-mono text-[10px] text-purple-200/55 shrink-0">
            Moonys Discord Activity · Đồng bộ trực tiếp
          </span>
        </footer>
      ) : null}
    </div>
  );
}
