import { NextRequest, NextResponse } from "next/server";
import {
  GAME_NO_STORE,
  gameFailure,
  normalizeRoomId,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { getChessRoomState } from "@/src/lib/games/chess-store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const ctx = await requireGamePlayer(request, { mutate: false });
  if (ctx instanceof NextResponse) return ctx;
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) {
    return NextResponse.json({ error: "Mã phòng không hợp lệ." }, { status: 400 });
  }
  const sinceRaw = request.nextUrl.searchParams.get("sinceVersion");
  const sinceVersion = sinceRaw && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : undefined;
  try {
    const state = await getChessRoomState({
      roomId,
      viewerUserId: ctx.player.userId,
      sinceVersion,
    });
    return NextResponse.json({ ok: true, ...state }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Cờ Vua");
  }
}
