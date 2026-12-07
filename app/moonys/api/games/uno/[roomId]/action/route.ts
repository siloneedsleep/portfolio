import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizeRoomId,
  readJsonBody,
  requireUnoPlayer,
  UNO_NO_STORE,
  unoFailure,
} from "@/lib/moonys/uno-api";
import { dispatchUnoRoomAction, type UnoClientActionPayload } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";

const color = z.enum(["red", "yellow", "green", "blue"]);

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("choose_initial_color"), chosenColor: color }),
  z.object({
    type: z.literal("play"),
    cardId: z.string().min(1).max(64),
    chosenColor: color.optional(),
    callUno: z.boolean().optional(),
  }),
  z.object({ type: z.literal("draw") }),
  z.object({
    type: z.literal("play_drawn"),
    chosenColor: color.optional(),
    callUno: z.boolean().optional(),
  }),
  z.object({ type: z.literal("pass_drawn") }),
  z.object({ type: z.literal("challenge_w4"), challenge: z.boolean() }),
  z.object({ type: z.literal("call_uno") }),
  z.object({ type: z.literal("catch_uno"), targetSeat: z.number().int().min(0).max(3) }),
  z.object({ type: z.literal("next_round") }),
  z.object({ type: z.literal("rematch") }),
  z.object({ type: z.literal("emote"), emoteId: z.string().min(1).max(16) }),
]);

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const ctx = await requireUnoPlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) {
    return NextResponse.json({ error: "Mã phòng không hợp lệ." }, { status: 400 });
  }
  try {
    const payload = actionSchema.parse(await readJsonBody(request)) as UnoClientActionPayload;
    const room = await dispatchUnoRoomAction({
      roomId,
      actorUserId: ctx.player.userId,
      payload,
    });
    return NextResponse.json({ ok: true, room }, { headers: UNO_NO_STORE });
  } catch (error) {
    return unoFailure(error);
  }
}
