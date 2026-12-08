import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import {
  normalizeRoomId,
  readJsonBody,
  requireUnoPlayer,
  UNO_NO_STORE,
  type UnoPlayerContext,
} from "./uno-api";
import { GameStoreError } from "@/src/lib/games/game-core";
import { UnoStoreError } from "@/src/lib/games/uno-store";

export { normalizeRoomId, readJsonBody, UNO_NO_STORE as GAME_NO_STORE };
export type GamePlayerContext = UnoPlayerContext;

export async function requireGamePlayer(
  request: NextRequest,
  options: { mutate: boolean },
): Promise<GamePlayerContext | NextResponse> {
  return requireUnoPlayer(request, options);
}

export function gameFailure(error: unknown, gameLabel = "Game Hub"): NextResponse {
  if (error instanceof GameStoreError || error instanceof UnoStoreError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  if (
    error instanceof Error &&
    error.message &&
    !/Mongo|E11000|Topology|BSON|SSL|TLS|socket|ServerSelection/i.test(error.message)
  ) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }
  return NextResponse.json(
    { error: `Máy chủ ${gameLabel} đang bận, vui lòng thử lại sau giây lát.` },
    { status: 503 },
  );
}
