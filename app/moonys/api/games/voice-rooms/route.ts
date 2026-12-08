import { NextRequest, NextResponse } from "next/server";
import { GAME_NO_STORE, requireGamePlayer } from "@/lib/moonys/game-api";
import { listCaroRooms } from "@/src/lib/games/caro-store";
import { listChessRooms } from "@/src/lib/games/chess-store";
import { listConnect4Rooms } from "@/src/lib/games/connect4-store";
import { normalizeDiscordChannelId } from "@/src/lib/games/game-core";
import { listUnoRooms } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export type VoiceChannelRoomEntry = {
  game: "uno" | "chess" | "caro" | "connect4";
  gameLabel: string;
  gameIcon: string;
  roomId: string;
  hostName: string;
  wager: number;
  status: string;
  seatedCount: number;
  maxPlayers: number;
  joinHref: string;
  joinApi: string;
  updatedAt: number;
};

export async function GET(request: NextRequest) {
  const ctx = await requireGamePlayer(request, { mutate: false });
  if (ctx instanceof NextResponse) return ctx;

  const channelId = normalizeDiscordChannelId(request.nextUrl.searchParams.get("channelId"));
  if (!channelId) {
    return NextResponse.json(
      { ok: true, channelId: null, rooms: [] },
      { headers: GAME_NO_STORE },
    );
  }

  try {
    const viewerUserId = ctx.player.userId;
    const [uno, chess, caro, connect4] = await Promise.all([
      listUnoRooms({ viewerUserId, channelId }),
      listChessRooms({ viewerUserId, channelId }),
      listCaroRooms({ viewerUserId, channelId }),
      listConnect4Rooms({ viewerUserId, channelId }),
    ]);

    const rooms: VoiceChannelRoomEntry[] = [
      ...uno.rooms
        .filter((r) => r.discordChannelId === channelId)
        .map((r) => ({
          game: "uno" as const,
          gameLabel: "UNO Cổ Điển",
          gameIcon: "🃏",
          roomId: r.roomId,
          hostName: r.hostName,
          wager: r.wager,
          status: r.status,
          seatedCount: r.seatedCount,
          maxPlayers: r.maxPlayers,
          joinHref: `/moonys/games/uno/${r.roomId}`,
          joinApi: `/moonys/api/games/uno/${r.roomId}/join`,
          updatedAt: r.updatedAt,
        })),
      ...chess.rooms
        .filter((r) => r.discordChannelId === channelId)
        .map((r) => ({
          game: "chess" as const,
          gameLabel: "Cờ Vua FIDE",
          gameIcon: "♟️",
          roomId: r.roomId,
          hostName: r.hostName,
          wager: r.wager,
          status: r.status,
          seatedCount: r.seatedCount,
          maxPlayers: 2,
          joinHref: `/moonys/games/chess/${r.roomId}`,
          joinApi: `/moonys/api/games/chess/${r.roomId}/join`,
          updatedAt: r.updatedAt,
        })),
      ...caro.rooms
        .filter((r) => r.discordChannelId === channelId)
        .map((r) => ({
          game: "caro" as const,
          gameLabel: "Cờ Caro 15×15",
          gameIcon: "❌⭕",
          roomId: r.roomId,
          hostName: r.hostName,
          wager: r.wager,
          status: r.status,
          seatedCount: r.seatedCount,
          maxPlayers: 2,
          joinHref: `/moonys/games/caro/${r.roomId}`,
          joinApi: `/moonys/api/games/caro/${r.roomId}/join`,
          updatedAt: r.updatedAt,
        })),
      ...connect4.rooms
        .filter((r) => r.discordChannelId === channelId)
        .map((r) => ({
          game: "connect4" as const,
          gameLabel: "Nối 4",
          gameIcon: "🔴🟡",
          roomId: r.roomId,
          hostName: r.hostName,
          wager: r.wager,
          status: r.status,
          seatedCount: r.seatedCount,
          maxPlayers: 2,
          joinHref: `/moonys/games/connect4/${r.roomId}`,
          joinApi: `/moonys/api/games/connect4/${r.roomId}/join`,
          updatedAt: r.updatedAt,
        })),
    ].sort((a, b) => b.updatedAt - a.updatedAt);

    return NextResponse.json({ ok: true, channelId, rooms }, { headers: GAME_NO_STORE });
  } catch {
    return NextResponse.json({ ok: true, channelId, rooms: [] }, { headers: GAME_NO_STORE });
  }
}
