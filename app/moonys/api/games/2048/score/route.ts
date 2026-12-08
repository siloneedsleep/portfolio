import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { submit2048Score } from "@/src/lib/games/game2048-store";

export const dynamic = "force-dynamic";

const schema = z.object({
  score: z.number().int().min(0).max(5_000_000),
  maxTile: z.number().int().min(2).max(131_072),
  moves: z.number().int().min(1).max(250_000),
  durationSec: z.number().min(0.5).max(86_400),
});

export async function POST(request: NextRequest) {
  const ctx = await requireGamePlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const input = schema.parse(await readJsonBody(request));
    const result = await submit2048Score({
      userId: ctx.player.userId,
      ...input,
    });
    return NextResponse.json({ ok: true, ...result }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "2048 Moonys");
  }
}
