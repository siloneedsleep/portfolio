import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { createChessRoom, listChessRooms } from "@/src/lib/games/chess-store";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const createSchema = z.object({
  timeControlSec: z.union([z.literal(180), z.literal(300), z.literal(600)]).default(300),
  wager: z.number().int().min(0).max(50_000).default(0),
  botDifficulty: z.enum(["easy", "normal", "hard"]).default("normal"),
  isPrivate: z.boolean().default(false),
  autoFillBot: z.boolean().default(true),
  quickSolo: z.boolean().default(false),
  preferredColor: z.enum(["w", "b", "random"]).default("w"),
  discordChannelId: z
    .string()
    .regex(/^[1-9]\d{16,19}$/)
    .optional()
    .nullable(),
});

export async function GET(request: NextRequest) {
  const ctx = await requireGamePlayer(request, { mutate: false });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const channelId = request.nextUrl.searchParams.get("channelId");
    const data = await listChessRooms({
      viewerUserId: ctx.player.userId,
      channelId,
    });
    return NextResponse.json({ ok: true, ...data }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Cờ Vua");
  }
}

export async function POST(request: NextRequest) {
  const ctx = await requireGamePlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const input = createSchema.parse(await readJsonBody(request));
    const room = await createChessRoom({
      host: ctx.player,
      ...input,
    });
    return NextResponse.json({ ok: true, room }, { status: 201, headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Cờ Vua");
  }
}
