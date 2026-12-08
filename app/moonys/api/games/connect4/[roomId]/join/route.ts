import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  GAME_NO_STORE,
  gameFailure,
  normalizeRoomId,
  readJsonBody,
  requireGamePlayer,
} from "@/lib/moonys/game-api";
import { joinConnect4Room } from "@/src/lib/games/connect4-store";

export const dynamic = "force-dynamic";

const schema = z.object({
  preferredDisc: z.union([z.literal(1), z.literal(2)]).optional(),
  asSpectator: z.boolean().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const ctx = await requireGamePlayer(request, { mutate: true });
  if (ctx instanceof NextResponse) return ctx;
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) return NextResponse.json({ error: "Mã phòng không hợp lệ." }, { status: 400 });
  try {
    const input = schema.parse(await readJsonBody(request));
    const room = await joinConnect4Room({ roomId, player: ctx.player, ...input });
    return NextResponse.json({ ok: true, room }, { headers: GAME_NO_STORE });
  } catch (error) {
    return gameFailure(error, "Nối 4");
  }
}
