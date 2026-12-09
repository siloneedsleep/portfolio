import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod";
import { checkOrigin, isResponse, limitedJson, requireAuthSession } from "./http";
import type { Session } from "./auth";
import { formatBotBanMessage, type BotBanInfo } from "@/src/lib/bot-ban";
import { getLiveUserProfile, getOwnerBotId, normalizeRoleTier } from "@/src/lib/moonys-db";
import { UnoStoreError, type PlayerIdentity } from "@/src/lib/games/uno-store";
import { UnoEngineError } from "@/src/lib/games/uno-engine";

export const ROOM_ID_RE = /^[A-Z0-9]{6}$/;

export type UnoPlayerContext = {
  session: Session;
  player: PlayerIdentity;
  inDebt: boolean;
  botBan: BotBanInfo | null;
};

export function resolveEffectiveUserId(session: Session): string {
  return (
    session.discordId ||
    (session.uid.startsWith("discord:") ? session.uid.slice("discord:".length) : getOwnerBotId())
  );
}

export async function requireUnoPlayer(
  request: NextRequest,
  options: { mutate: boolean },
): Promise<UnoPlayerContext | NextResponse> {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;
  if (options.mutate && !checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }
  const userId = resolveEffectiveUserId(session);
  const profile = await getLiveUserProfile({
    userId,
    sessionRole: normalizeRoleTier(session.role),
    fallbackName: session.displayName || session.username,
  });
  if (profile.botBan?.scope === "full") {
    return NextResponse.json(
      {
        error: formatBotBanMessage(profile.botBan, "full"),
        botBan: profile.botBan,
      },
      { status: 403, headers: UNO_NO_STORE },
    );
  }
  return {
    session,
    inDebt: profile.inDebt,
    botBan: profile.botBan,
    player: {
      userId,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      roleLabel: profile.roleBadge.label,
      isRoyalGold: profile.role === "OWNER_BOT",
    },
  };
}

export function normalizeRoomId(raw: string): string | null {
  const id = String(raw || "").trim().toUpperCase();
  return ROOM_ID_RE.test(id) ? id : null;
}

export async function readJsonBody(request: NextRequest): Promise<unknown> {
  const raw = await limitedJson(request).catch(() => ({}));
  return raw ?? {};
}

export function unoFailure(error: unknown): NextResponse {
  if (error instanceof UnoStoreError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof UnoEngineError) {
    return NextResponse.json({ error: error.message }, { status: 409 });
  }
  if (error instanceof ZodError) {
    return NextResponse.json({ error: "Dữ liệu gửi lên không hợp lệ." }, { status: 400 });
  }
  return NextResponse.json(
    { error: "Máy chủ UNO đang bận, vui lòng thử lại sau giây lát." },
    { status: 503 },
  );
}

export const UNO_NO_STORE = { "Cache-Control": "no-store" } as const;
