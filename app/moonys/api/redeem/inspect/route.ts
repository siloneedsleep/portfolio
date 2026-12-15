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
  longToString,
  moonysDb,
  normalizeRoleTier,
} from "@/src/lib/moonys-db";
import {
  inspectRegularGiftcode,
  normalizeCode,
  resolveSessionDiscordUserId,
  sanitizeRewardPool,
  type RewardPreviewItem,
} from "../_lib";

const schema = z.object({
  code: z.string().trim().min(1).max(64),
});

export async function POST(request: NextRequest) {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403 },
    );
  }

  try {
    const parsed = schema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Vui lòng nhập mã Giftcode hoặc Key Gacha hợp lệ." },
        { status: 400 },
      );
    }

    const normCode = normalizeCode(parsed.data.code);
    const userId = resolveSessionDiscordUserId(session);

    await assertNotBotBanned({
      userId,
      roleTier: normalizeRoleTier(session.role),
      action: "economy",
    });

    const db = await moonysDb();
    const gachaDoc = await db
      .collection("gacha_redeem_keys")
      .findOne({ code: normCode });

    if (gachaDoc) {
      const ownerIdStr = longToString(gachaDoc.user_id);
      if (ownerIdStr !== userId) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Mã Key Gacha này thuộc quyền sở hữu của một tài khoản Discord khác!",
          },
          { status: 403 },
        );
      }

      if (String(gachaDoc.status || "unused") !== "unused") {
        return NextResponse.json(
          {
            ok: false,
            error: "Mã Key Gacha này đã được sử dụng quay thưởng trước đó rồi!",
          },
          { status: 409 },
        );
      }

      const rawExp = gachaDoc.expires_at;
      const expDate =
        rawExp instanceof Date
          ? rawExp
          : typeof rawExp === "number"
            ? new Date(rawExp > 1e12 ? rawExp : rawExp * 1000)
            : new Date(String(rawExp || ""));
      if (!Number.isNaN(expDate.getTime()) && expDate.getTime() <= Date.now()) {
        return NextResponse.json(
          {
            ok: false,
            error: "Mã Key Gacha này đã hết thời hạn 7 ngày sử dụng.",
          },
          { status: 410 },
        );
      }

      const keyType: "owo" | "vnd" =
        String(gachaDoc.key_type || "owo").toLowerCase() === "vnd"
          ? "vnd"
          : "owo";
      const pool = sanitizeRewardPool(gachaDoc.reward_pool, keyType);
      const totalWeight = Math.max(
        0.0001,
        pool.reduce((acc, item) => acc + item.weight, 0),
      );
      const unit: "OwO" | "VND" = keyType === "vnd" ? "VND" : "OwO";
      const rewardPreviewList: RewardPreviewItem[] = pool.map((entry) => ({
        id: entry.id,
        label: entry.label,
        amount: entry.amount,
        unit,
        weightPercent: Number(((entry.weight / totalWeight) * 100).toFixed(2)),
        color: entry.color,
        isJackpot: Boolean(entry.is_jackpot),
      }));

      return NextResponse.json({
        ok: true,
        kind: "gacha_key" as const,
        code: normCode,
        keyType,
        title:
          String(gachaDoc.title || "").trim() ||
          (keyType === "vnd" ? "Thẻ Quà 10,000 VND" : "Thẻ OwO Gacha"),
        sourceTier: Math.max(1, Math.min(5, Number(gachaDoc.source_tier || 1))),
        tierLabel: String(gachaDoc.tier_label || "Hũ Gacha"),
        isTestMode: Boolean(gachaDoc.is_test_mode),
        expiresAt: Number.isNaN(expDate.getTime())
          ? null
          : expDate.toISOString(),
        rewardPreviewList,
      });
    }

    const giftInspect = await inspectRegularGiftcode({ normCode, userId });
    if (!giftInspect.ok) {
      return NextResponse.json(
        { ok: false, error: giftInspect.error },
        { status: giftInspect.status },
      );
    }

    return NextResponse.json({
      ok: true,
      kind: "giftcode" as const,
      code: giftInspect.code,
      title: "Mã Giftcode Moonys",
      note: giftInspect.note,
      remainingUses: giftInspect.remainingUses,
      maxUses: giftInspect.maxUses,
      rewardPreviewList: giftInspect.rewardPreviewList,
    });
  } catch (error) {
    if (error instanceof BotBanForbiddenError) {
      return NextResponse.json(
        { ok: false, error: error.message, botBan: error.botBan },
        { status: 403 },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể kiểm tra mã lúc này. Vui lòng thử lại." },
      { status: 503 },
    );
  }
}
