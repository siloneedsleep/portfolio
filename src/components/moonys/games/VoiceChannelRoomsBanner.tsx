"use client";

import { ArrowRight, Eye, Gamepad2, Mic } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { stripEmoji } from "@/components/nocturne";
import type { VoiceChannelRoomEntry } from "@/app/moonys/api/games/voice-rooms/route";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";

export type InlineVoiceRoomItem = {
  roomId: string;
  hostName: string;
  wager: number;
  status: string;
  seatedCount: number;
  maxPlayers: number;
  gameLabel: string;
  gameIcon: string;
  joinHref: string;
  joinApi: string;
};

export function VoiceChannelRoomsBanner({
  inlineRooms,
  autoPollAllGames = false,
}: {
  inlineRooms?: InlineVoiceRoomItem[];
  autoPollAllGames?: boolean;
}) {
  const router = useRouter();
  const activity = useDiscordActivity();
  const channelId = activity.channelId;

  const [polledRooms, setPolledRooms] = useState<VoiceChannelRoomEntry[]>([]);
  const [joiningId, setJoiningId] = useState<string | null>(null);

  const loadVoiceRooms = useCallback(async () => {
    if (!autoPollAllGames || !channelId) return;
    try {
      const res = await fetch(
        `/moonys/api/games/voice-rooms?channelId=${encodeURIComponent(channelId)}`,
        { cache: "no-store" },
      );
      if (!res.ok) return;
      const body = (await res.json()) as { rooms?: VoiceChannelRoomEntry[] };
      if (Array.isArray(body.rooms)) {
        setPolledRooms(body.rooms);
      }
    } catch {
      // Ignore transient poll errors
    }
  }, [autoPollAllGames, channelId]);

  useEffect(() => {
    if (!autoPollAllGames || !channelId) return;
    void loadVoiceRooms();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadVoiceRooms();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoPollAllGames, channelId, loadVoiceRooms]);

  const rooms: InlineVoiceRoomItem[] = inlineRooms ?? polledRooms;
  if (!channelId || rooms.length === 0) return null;

  async function quickJoin(room: InlineVoiceRoomItem) {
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

  return (
    <section className="mapp-voice-pin-card" aria-label="Phòng trong kênh Voice hiện tại">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span
            aria-hidden="true"
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
              background: "rgba(184, 169, 255, 0.1)",
              border: "1px solid rgba(184, 169, 255, 0.25)",
              color: "#B8A9FF",
            }}
          >
            <Mic size={16} strokeWidth={1.5} />
          </span>
          <div>
            <strong style={{ display: "block", fontSize: 14.5, color: "#EDEDEF" }}>
              Bàn đang mở trong kênh thoại hiện tại
            </strong>
            <span className="muted" style={{ fontSize: 12 }}>
              Có {rooms.length} bàn đang hoạt động cùng kênh thoại Discord của bạn.
            </span>
          </div>
        </div>
        <span className="mapp-sync-pill">
          <span className="mapp-sync-dot" aria-hidden="true" />
          <span>Voice Sync</span>
        </span>
      </div>

      <div className="mapp-voice-room-list">
        {rooms.map((r) => {
          const isFullOrPlaying = r.status !== "waiting" || r.seatedCount >= r.maxPlayers;
          return (
            <div key={`${r.gameLabel}-${r.roomId}`} className="mapp-voice-room-item">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                    <Gamepad2 size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                    <span>{stripEmoji(r.gameLabel)}</span>
                  </strong>
                  <code style={{ fontSize: 12 }}>{r.roomId}</code>
                  <span className={`badge ${r.wager > 0 ? "badge-aurora" : "badge-neutral"}`}>
                    {r.wager > 0 ? `${r.wager.toLocaleString("vi-VN")} MC` : "Giao hữu 0đ"}
                  </span>
                </div>
                <span className="muted" style={{ fontSize: 12, display: "block", marginTop: 3 }}>
                  Chủ bàn: <strong>{r.hostName}</strong> · {r.seatedCount}/{r.maxPlayers} chỗ ·{" "}
                  {r.status === "waiting" ? "Đang chờ người chơi" : "Đang diễn ra"}
                </span>
              </div>

              <button
                type="button"
                className="mapp-btn mapp-btn-ghost"
                disabled={joiningId !== null}
                onClick={() => void quickJoin(r)}
                style={{ minBlockSize: 36, paddingInline: 13 }}
              >
                {isFullOrPlaying ? (
                  <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
                ) : (
                  <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                )}
                <span>
                  {joiningId === r.roomId
                    ? "Đang vào…"
                    : isFullOrPlaying
                      ? "Vào xem"
                      : "Vào bàn"}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
