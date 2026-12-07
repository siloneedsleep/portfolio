import { NextRequest, NextResponse } from "next/server";
import { normalizeRoomId, requireUnoPlayer, UNO_NO_STORE, unoFailure } from "@/lib/moonys/uno-api";
import { leaveUnoRoom } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";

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
    const result = await leaveUnoRoom({ roomId, userId: ctx.player.userId });
    return NextResponse.json({ ok: true, ...result }, { headers: UNO_NO_STORE });
  } catch (error) {
    return unoFailure(error);
  }
}
