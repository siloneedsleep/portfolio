import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  normalizeRoomId,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { dispatchCaroAction, type CaroClientAction } from "@/src/lib/games/caro-store";

export const dynamic = "force-dynamic";

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("place"), index: z.number().int().min(0).max(224) }),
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
    const payload = actionSchema.parse(await readJsonBody(request)) as CaroClientAction;
    const room = await dispatchCaroAction({
      roomId,
      actorUserId: ctx.player.userId,
      payload,
    });
    return NextResponse.json({ ok: true, room }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Cờ Caro");
  }
}
