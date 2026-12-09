import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { assertNotBotBanned, BotBanForbiddenError } from "@/src/lib/bot-ban";
import {
  getLiveUserProfile,
  getOwnerBotId,
  normalizeRoleTier,
  redeemGiftcodeAtomic,
} from "@/src/lib/moonys-db";

const schema = z.object({
  code: z.string().trim().min(1).max(64),
});

export async function POST(request: NextRequest) {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  try {
    const parsed = schema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Vui lòng nhập mã giftcode hợp lệ." }, { status: 400 });
    }

    const userId =
      session.discordId ||
      (session.uid.startsWith("discord:")
        ? session.uid.slice("discord:".length)
        : getOwnerBotId());

    await assertNotBotBanned({
      userId,
      roleTier: normalizeRoleTier(session.role),
      action: "economy",
    });

    const result = await redeemGiftcodeAtomic({
      userId,
      code: parsed.data.code,
    });

    if (result.status !== "ok") {
      if (result.status === "expired") {
        return NextResponse.json(
          {
            ok: false,
            status: "expired",
            error: `Mã giftcode "${result.code}" đã hết thời hạn sử dụng.`,
          },
          { status: 410 },
        );
      }
      if (result.status === "already_claimed") {
        return NextResponse.json(
          {
            ok: false,
            status: "already_claimed",
            error: `Bạn đã nhập mã "${result.code}" trước đó rồi.`,
          },
          { status: 409 },
        );
      }
      if (result.status === "exhausted") {
        return NextResponse.json(
          {
            ok: false,
            status: "exhausted",
            error: `Mã giftcode "${result.code}" đã hết lượt sử dụng trên toàn máy chủ.`,
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        {
          ok: false,
          status: result.status,
          error: `Mã giftcode "${result.code || parsed.data.code}" không tồn tại hoặc đã bị vô hiệu hóa.`,
        },
        { status: 404 },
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
      { error: "Không thể xử lý giftcode lúc này. Vui lòng thử lại." },
      { status: 503 },
    );
  }
}
