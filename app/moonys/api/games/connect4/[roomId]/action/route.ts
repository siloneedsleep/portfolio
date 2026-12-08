import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  normalizeRoomId,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { dispatchConnect4Action, type Connect4ClientAction } from "@/src/lib/games/connect4-store";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("drop"), col: z.number().int().min(0).max(6) }),
  z.object({ type: z.literal("resign") }),
  z.object({ type: z.literal("rematch") }),
]);

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const ctx = await requireGamePlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) return NextResponse.json({ error: "Mã phòng không hợp lệ." }, { status: 400 });
  try {
    const payload = actionSchema.parse(await readJsonBody(request)) as Connect4ClientAction;
    const room = await dispatchConnect4Action({
      roomId,
      actorUserId: ctx.player.userId,
      payload,
    });
    return NextResponse.json({ ok: true, room }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Nối 4");
  }
}
