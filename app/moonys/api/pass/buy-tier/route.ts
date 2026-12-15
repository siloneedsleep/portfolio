import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import {
  creditFiniteWalletAtomic,
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { getLiveUserProfile, normalizeRoleTier } from "@/src/lib/moonys-db";
import { getActiveSeason } from "@/src/lib/season-pass-catalog";
import {
  loadAndSyncUserSeasonPass,
  type SeasonPassUserDoc,
} from "../_lib";

const schema = z.object({
  count: z.union([z.literal(1), z.literal(5)]),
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
        { ok: false, error: "Gói mua nhanh cấp chỉ hỗ trợ +1 hoặc +5 cấp." },
        { status: 400 },
      );
    }

    const count = parsed.data.count;
    const season = getActiveSeason();
    const userId = resolveSessionUserId(session);

    const preCheck = await deductMoonCoinAtomic({
      session,
      cost: 0,
      reason: "pass.buytier.precheck",
    });
    const { db, guildId } = preCheck;
    const profile = await getLiveUserProfile({
      userId,
      guildId,
      sessionRole: normalizeRoleTier(session.role),
      fallbackName: session.displayName || session.username,
      db,
    });

    const synced = await loadAndSyncUserSeasonPass({
      db,
      guildId,
      userId,
      profile,
      season,
    });

    const currentTier = synced.doc.current_tier;
    const remainingTiers = season.maxTier - currentTier;

    if (remainingTiers <= 0) {
      return NextResponse.json(
        { ok: false, error: "Bạn đã đạt tối đa Cấp 30 của mùa này rồi!" },
        { status: 409 },
      );
    }
    if (count > remainingTiers) {
      return NextResponse.json(
        {
          ok: false,
          error: `Bạn chỉ còn ${remainingTiers} cấp nữa là chạm Cấp 30 — vui lòng chọn mua lẻ +1 cấp!`,
        },
        { status: 400 },
      );
    }

    const cost =
      count === 5 ? season.tierSkipBundle5Cost : season.tierSkipSingleCost;

    const charge = await deductMoonCoinAtomic({
      session,
      cost,
      reason: `Mua nhanh +${count} cấp Season Pass (${season.seasonId})`,
      db,
    });

    const xpAdd = count * season.xpPerTier;
    const maxXp = season.maxTier * season.xpPerTier;
    const nextPassXp = Math.min(maxXp, synced.doc.pass_xp + xpAdd);
    const nextTier = Math.min(
      season.maxTier,
      Math.floor(nextPassXp / season.xpPerTier),
    );

    const col = db.collection<SeasonPassUserDoc>("moonys_season_pass_progress");
    const updated = await col.findOneAndUpdate(
      {
        _id: synced.doc._id,
        current_tier: currentTier,
      },
      {
        $set: {
          pass_xp: nextPassXp,
          current_tier: nextTier,
          updated_at: new Date(),
        },
        $inc: {
          purchased_xp: xpAdd,
        },
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      if (charge.deducted > 0) {
        await creditFiniteWalletAtomic({
          db,
          guildId,
          userId,
          amount: charge.deducted,
          reason: "Hoàn MoonCoin xung đột mua cấp Season Pass",
        });
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Cấp độ Pass vừa thay đổi ở một tab khác! MoonCoin đã được hoàn trả.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json({
      ok: true,
      passXp: updated.pass_xp,
      purchasedXp: updated.purchased_xp ?? 0,
      currentTier: updated.current_tier,
      wallet: charge.walletAfter,
      infiniteBalance: charge.infiniteBalance,
      formattedWallet: charge.formattedWalletAfter,
    });
  } catch (err) {
    if (err instanceof PrestigePurchaseError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể mua cấp Season Pass lúc này." },
      { status: 503 },
    );
  }
}
