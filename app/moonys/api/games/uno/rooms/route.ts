import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  readJsonBody,
  requireUnoPlayer,
  UNO_NO_STORE,
  unoFailure,
} from "@/lib/moonys/uno-api";
import { createUnoRoom, listUnoRooms } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const createSchema = z.object({
  mode: z.enum(["classic", "2v2"]).default("classic"),
  maxPlayers: z.union([z.literal(2), z.literal(3), z.literal(4)]).default(4),
  format: z.enum(["single", "points500"]).default("single"),
  wager: z.number().int().min(0).max(50_000).default(0),
  botDifficulty: z.enum(["easy", "normal", "hard"]).default("normal"),
  isPrivate: z.boolean().default(false),
  autoFillBots: z.boolean().default(true),
  quickSolo: z.boolean().default(false),
  discordChannelId: z
    .string()
    .regex(/^[1-9]\d{16,19}$/)
    .optional()
    .nullable(),
});

export async function GET(request: NextRequest) {
  const ctx = await requireUnoPlayer(request, { mutate: false });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const channelId = request.nextUrl.searchParams.get("channelId");
    const data = await listUnoRooms({
      viewerUserId: ctx.player.userId,
      channelId,
    });
    return NextResponse.json({ ok: true, ...data }, { headers: UNO_NO_STORE });
  } catch (error) {
    return unoFailure(error);
  }
}

export async function POST(request: NextRequest) {
  const ctx = await requireUnoPlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  try {
    const input = createSchema.parse(await readJsonBody(request));
    const room = await createUnoRoom({
      host: ctx.player,
      ...input,
      mode: input.quickSolo ? "classic" : input.mode,
      maxPlayers: input.mode === "2v2" && !input.quickSolo ? 4 : input.maxPlayers,
    });
    return NextResponse.json({ ok: true, room }, { status: 201, headers: UNO_NO_STORE });
  } catch (error) {
    return unoFailure(error);
  }
}
