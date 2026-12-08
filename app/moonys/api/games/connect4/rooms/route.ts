import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { createConnect4Room, listConnect4Rooms } from "@/src/lib/games/connect4-store";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const createSchema = z.object({
  wager: z.number().int().min(0).max(50_000).default(0),
  botDifficulty: z.enum(["easy", "normal", "hard"]).default("normal"),
  isPrivate: z.boolean().default(false),
  autoFillBot: z.boolean().default(true),
  quickSolo: z.boolean().default(false),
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
    const data = await listConnect4Rooms({
      viewerUserId: ctx.player.userId,
      channelId,
    });
    return NextResponse.json({ ok: true, ...data }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Nối 4");
  }
}

export async function POST(request: NextRequest) {
  const ctx = await requireGamePlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const input = createSchema.parse(await readJsonBody(request));
    const room = await createConnect4Room({ host: ctx.player, ...input });
    return NextResponse.json({ ok: true, room }, { status: 201, headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Nối 4");
  }
}
