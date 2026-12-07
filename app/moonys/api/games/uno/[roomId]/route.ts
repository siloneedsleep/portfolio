import { NextRequest, NextResponse } from "next/server";
import { normalizeRoomId, requireUnoPlayer, UNO_NO_STORE, unoFailure } from "@/lib/moonys/uno-api";
import { getUnoRoomState } from "@/src/lib/games/uno-store";

export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ roomId: string }> },
) {
  const ctx = await requireUnoPlayer(request, { mutate: false });
  if (ctx instanceof NextResponse) return ctx;
  const roomId = normalizeRoomId((await params).roomId);
  if (!roomId) {
    return NextResponse.json({ error: "Mã phòng không hợp lệ." }, { status: 400 });
  }
  const sinceRaw = request.nextUrl.searchParams.get("sinceVersion");
  const sinceVersion = sinceRaw && /^\d+$/.test(sinceRaw) ? Number(sinceRaw) : undefined;
  try {
    const state = await getUnoRoomState({ roomId, viewerUserId: ctx.player.userId, sinceVersion });
    return NextResponse.json({ ok: true, ...state }, { headers: UNO_NO_STORE });
  } catch (error) {
    return unoFailure(error);
  }
}
