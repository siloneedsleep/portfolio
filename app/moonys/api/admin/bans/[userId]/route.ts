import { NextRequest, NextResponse } from "next/server";
import {
  checkOrigin,
  failure,
  isResponse,
  requireBotAdminSession,
} from "@/lib/moonys/http";
import { BotBanValidationError, unbanUserAsAdmin } from "@/src/lib/bot-ban";
import { getOwnerBotId } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  const { userId } = await context.params;
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireBotAdminSession(guildParam);
  if (isResponse(session)) return session;

  const actorDiscordId =
    session.discordId ||
    (session.uid.startsWith("discord:")
      ? session.uid.slice("discord:".length)
      : getOwnerBotId());

  try {
    const result = await unbanUserAsAdmin({
      actorPerms: session.rbac,
      actorDiscordId,
      actorName: session.displayName || session.username,
      targetUserId: userId,
      guildId: guildParam,
    });

    return NextResponse.json(result, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof BotBanValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return failure(error, 400);
  }
}
