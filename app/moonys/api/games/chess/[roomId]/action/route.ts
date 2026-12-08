import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  normalizeRoomId,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { dispatchChessAction, type ChessClientAction } from "@/src/lib/games/chess-store";

export const dynamic = "force-dynamic";

const squareSchema = z.string().regex(/^[a-h][1-8]$/);

const actionSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("move"),
    from: squareSchema,
    to: squareSchema,
    promotion: z.enum(["q", "r", "b", "n"]).optional(),
  }),
  z.object({ type: z.literal("resign") }),
  z.object({ type: z.literal("offer_draw") }),
  z.object({ type: z.literal("respond_draw"), accept: z.boolean() }),
  z.object({ type: z.literal("rematch") }),
]);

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
    const payload = actionSchema.parse(await readJsonBody(request)) as ChessClientAction;
    const room = await dispatchChessAction({
      roomId,
      actorUserId: ctx.player.userId,
      payload,
    });
    return NextResponse.json({ ok: true, room }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Cờ Vua");
  }
}
