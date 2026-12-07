import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  normalizeRoomId,
  readJsonBody,
  requireUnoPlayer,
  UNO_NO_STORE,
  unoFailure,
} from "@/lib/moonys/uno-api";
import { joinUnoRoom } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";

const schema = z.object({
  preferredSeat: z.number().int().min(0).max(3).optional(),
  asSpectator: z.boolean().optional(),
});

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
    const input = schema.parse(await readJsonBody(request));
    const room = await joinUnoRoom({ roomId, player: ctx.player, ...input });
    return NextResponse.json({ ok: true, room }, { headers: UNO_NO_STORE });
  } catch (error) {
    return unoFailure(error);
  }
}
