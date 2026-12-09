import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, isResponse, requireAuthSession } from "@/lib/moonys/http";
import { assertNotBotBanned, BotBanForbiddenError } from "@/src/lib/bot-ban";
import {
  claimWorkAtomic,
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
    const result = await claimWorkAtomic({ userId });
    if (result.status === "cooldown") {
      const minutes = Math.max(1, Math.ceil(result.remainingSec / 60));
      return NextResponse.json(
        {
          ok: false,
          status: "cooldown",
          readyAtTs: result.readyAtTs,
          remainingSec: result.remainingSec,
          error: `Bạn đang nghỉ ngơi sau ca làm. Vui lòng chờ thêm khoảng ${minutes} phút.`,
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
      { error: "Không thể nhận ca làm việc lúc này. Vui lòng thử lại." },
      { status: 503 },
    );
  }
}
