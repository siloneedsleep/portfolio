"use client";

import { Mic, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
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
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <span
            aria-hidden="true"
            style={{
              width: 34,
              height: 34,
              borderRadius: 11,
              display: "grid",
              placeItems: "center",
              background: "rgba(56, 189, 248, 0.18)",
              border: "1px solid rgba(56, 189, 248, 0.45)",
              color: "#7DD3FC",
            }}
          >
            <Mic size={17} />
          </span>
          <div>
            <strong style={{ display: "block", fontSize: 15, color: "#F0F9FF" }}>
              🎙️ Phòng Đang Mở Trong Kênh Voice Này
            </strong>
            <span className="muted" style={{ fontSize: 12 }}>
              Bạn bè cùng kênh thoại đang mở {rooms.length} bàn — bấm vào chơi chung ngay!
            </span>
          </div>
        </div>
        <span className="badge badge-good">Voice Sync</span>
      </div>

      <div className="mapp-voice-room-list">
        {rooms.map((r) => {
          const isFullOrPlaying = r.status !== "waiting" || r.seatedCount >= r.maxPlayers;
          return (
            <div key={`${r.gameLabel}-${r.roomId}`} className="mapp-voice-room-item">
              <div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <strong>
                    {r.gameIcon} {r.gameLabel}
                  </strong>
                  <code style={{ fontSize: 12 }}>{r.roomId}</code>
                  <span className={`badge ${r.wager > 0 ? "badge-aurora" : "badge-good"}`}>
                    {r.wager > 0 ? `${r.wager.toLocaleString("vi-VN")} MC` : "Giao hữu 0đ"}
                  </span>
                </div>
                <span className="muted" style={{ fontSize: 12, display: "block", marginTop: 3 }}>
                  Chủ bàn: <strong>{r.hostName}</strong> · {r.seatedCount}/{r.maxPlayers} chỗ ·{" "}
                  {r.status === "waiting" ? "Đang chờ bạn vào" : "Đang thi đấu"}
                </span>
              </div>

              <button
                type="button"
                className="mapp-btn mapp-cta-btn"
                disabled={joiningId !== null}
                onClick={() => void quickJoin(r)}
                style={{ minBlockSize: 38, paddingInline: 14 }}
              >
                <Zap size={15} aria-hidden="true" />
                <span>
                  {joiningId === r.roomId
                    ? "Đang vào…"
                    : isFullOrPlaying
                      ? "👀 Vào Xem Cùng Bạn"
                      : "⚡ Vào Bàn Cùng Bạn"}
                </span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
