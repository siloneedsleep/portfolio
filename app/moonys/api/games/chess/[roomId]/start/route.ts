import { NextRequest, NextResponse } from "next/server";
import {
  GAME_NO_STORE,
  gameFailure,
  normalizeRoomId,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { startChessMatch } from "@/src/lib/games/chess-store";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const ctx = await requireGamePlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) {
    return NextResponse.json({ error: "Mã phòng không hợp lệ." }, { status: 400 });
  }
  try {
    const room = await startChessMatch({ roomId, actorUserId: ctx.player.userId });
    return NextResponse.json({ ok: true, room }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Cờ Vua");
  }
}
