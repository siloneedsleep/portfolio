import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, isResponse, requireAuthSession } from "@/lib/moonys/http";
import { assertNotBotBanned, BotBanForbiddenError } from "@/src/lib/bot-ban";
import {
  claimDailyAtomic,
  getLiveUserProfile,
  getOwnerBotId,
  normalizeRoleTier,
} from "@/src/lib/moonys-db";

export async function POST(request: NextRequest) {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  const userId =
    session.discordId ||
    (session.uid.startsWith("discord:")
      ? session.uid.slice("discord:".length)
      : getOwnerBotId());

  try {
    await assertNotBotBanned({
      userId,
      roleTier: normalizeRoleTier(session.role),
      action: "economy",
    });
    const result = await claimDailyAtomic({ userId });
    if (result.status === "cooldown") {
      return NextResponse.json(
        {
          ok: false,
          status: "cooldown",
          nextResetTs: result.nextResetTs,
          error: "Bạn đã điểm danh hôm nay (theo giờ Việt Nam). Hẹn gặp lại sau 00:00!",
        },
        { status: 429 },
      );
    }

    const profile = await getLiveUserProfile({
      userId,
      sessionRole: normalizeRoleTier(session.role),
      fallbackName: session.displayName || session.username,
    });

    return NextResponse.json({
      ok: true,
      result,
      debt_cleared: result.debt_cleared,
      profile,
    });
  } catch (error) {
    if (error instanceof BotBanForbiddenError) {
      return NextResponse.json(
        { ok: false, error: error.message, botBan: error.botBan },
        { status: 403 },
      );
    }
    return NextResponse.json(
      { error: "Không thể thực hiện điểm danh lúc này. Vui lòng thử lại." },
      { status: 503 },
    );
  }
}
