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
  moonysDb,
  normalizeRoleTier,
  redeemGiftcodeAtomic,
  snowflakeToLong,
} from "@/src/lib/moonys-db";
import {
  buildWheelAndWinningSlice,
  coerceGuildLong,
  fireOptionalGachaWebhook,
  generateClaimId,
  normalizeCode,
  resolveSessionDiscordUserId,
  rollWeightedPoolEntry,
  sanitizeRewardPool,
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
        { ok: false, error: "Vui lòng nhập mã hợp lệ." },
        { status: 400 },
      );
    }

    const normCode = normalizeCode(parsed.data.code);
    const userId = resolveSessionDiscordUserId(session);
    const userLong = snowflakeToLong(userId);

    await assertNotBotBanned({
      userId,
      roleTier: normalizeRoleTier(session.role),
      action: "economy",
    });

    const db = await moonysDb();
    const keysCol = db.collection("gacha_redeem_keys");
    const now = new Date();

    // Atomic single-step claim guard against rapid double-clicks & multi-tab F5 replays
    const claimedDoc = await keysCol.findOneAndUpdate(
      {
        code: normCode,
        status: "unused",
        expires_at: { $gt: now },
        $or: [{ user_id: userId }, { user_id: userLong }],
      },
      {
        $set: {
          status: "claimed",
          claimed_at: now,
        },
      },
      { returnDocument: "after" },
    );

    if (claimedDoc) {
      const keyType: "owo" | "vnd" =
        String(claimedDoc.key_type || "owo").toLowerCase() === "vnd"
          ? "vnd"
          : "owo";
      const title =
        String(claimedDoc.title || "").trim() ||
        (keyType === "vnd" ? "Thẻ Quà 10,000 VND" : "Thẻ OwO Gacha");
      const sourceTier = Math.max(
        1,
        Math.min(5, Number(claimedDoc.source_tier || 1)),
      );
      const tierLabel = String(claimedDoc.tier_label || `Bậc ${sourceTier}`);
      const isTestMode = Boolean(claimedDoc.is_test_mode);

      const pool = sanitizeRewardPool(claimedDoc.reward_pool, keyType);
      const wonEntry = rollWeightedPoolEntry(pool);
      const { segments, winningIndex, stopAngleOffset } =
        buildWheelAndWinningSlice(pool, wonEntry, keyType);

      const claimId = generateClaimId();
      const username = (session.username || userId).trim();
      const displayName = (
        session.displayName ||
        session.username ||
        `Thành viên #${userId.slice(-4)}`
      ).trim();

      await db.collection("gacha_payout_claims").insertOne({
        claim_id: claimId,
        guild_id: coerceGuildLong(claimedDoc.guild_id),
        user_id: userLong,
        username,
        display_name: displayName,
        code: normCode,
        key_type: keyType,
        source_tier: sourceTier,
        tier_label: tierLabel,
        prize_label: wonEntry.label,
        prize_amount: wonEntry.amount,
        is_test_mode: isTestMode,
        payout_status: "pending",
        notified_discord: false,
        paid_by: null,
        paid_at: null,
        created_at: now,
      });

      void fireOptionalGachaWebhook({
        claimId,
        userId,
        username,
        displayName,
        code: normCode,
        keyType,
        sourceTier,
        tierLabel,
        prizeLabel: wonEntry.label,
        isTestMode,
      });

      return NextResponse.json({
        ok: true,
        kind: "gacha_key" as const,
        code: normCode,
        keyType,
        title,
        sourceTier,
        tierLabel,
        spinDurationMs: 15_000,
        segments,
        winningIndex,
        stopAngleOffset,
        prizeLabel: wonEntry.label,
        prizeAmount: wonEntry.amount,
        isJackpot: Boolean(wonEntry.is_jackpot || keyType === "vnd"),
        isTestMode,
        claimId,
      });
    }

    // If the code exists in gacha_redeem_keys (or looks like MNY-OWO/MNY-VND) -> return 409 Conflict
    const existingGachaKey = await keysCol.findOne(
      { code: normCode },
      { projection: { _id: 1 } },
    );
    if (
      existingGachaKey ||
      normCode.startsWith("MNY-OWO-") ||
      normCode.startsWith("MNY-VND-")
    ) {
      return NextResponse.json(
        {
          ok: false,
          error: "Mã key này đã được sử dụng hoặc không hợp lệ!",
        },
        { status: 409 },
      );
    }

    // Otherwise execute standard atomic Giftcode redemption (preserving Debt Lockdown clearance)
    const result = await redeemGiftcodeAtomic({
      userId,
      code: normCode,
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
          error: `Mã giftcode "${result.code || normCode}" không tồn tại hoặc đã bị vô hiệu hóa.`,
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
      kind: "giftcode" as const,
      rewards: result,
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
      { error: "Không thể xử lý đổi mã lúc này. Vui lòng thử lại." },
      { status: 503 },
    );
  }
}
