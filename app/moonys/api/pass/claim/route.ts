import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { assertNotBotBanned, BotBanForbiddenError } from "@/src/lib/bot-ban";
import { resolveSessionUserId } from "@/src/components/moonys/ui/prestige-wallet.server";
import {
  getLiveUserProfile,
  moonysDb,
  normalizeRoleTier,
} from "@/src/lib/moonys-db";
import { getActiveSeason } from "@/src/lib/season-pass-catalog";
import {
  grantSeasonPassReward,
  loadAndSyncUserSeasonPass,
  type SeasonPassUserDoc,
} from "../_lib";

const schema = z.object({
  tier: z.number().int().min(1).max(30),
  track: z.enum(["free", "vip"]),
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
        { ok: false, error: "Mốc phần thưởng chọn không hợp lệ." },
        { status: 400 },
      );
    }

    const { tier, track } = parsed.data;
    const userId = resolveSessionUserId(session);
    const roleTier = normalizeRoleTier(session.role);
    await assertNotBotBanned({ userId, roleTier, action: "economy" });

    const db = await moonysDb();
    const season = getActiveSeason();
    const profile = await getLiveUserProfile({
      userId,
      sessionRole: roleTier,
      fallbackName: session.displayName || session.username,
      db,
    });

    const synced = await loadAndSyncUserSeasonPass({
      db,
      guildId: profile.guildId,
      userId,
      profile,
      season,
    });

    if (synced.doc.current_tier < tier) {
      return NextResponse.json(
        {
          ok: false,
          error: `Bạn cần đạt Cấp ${tier} để nhận mốc thưởng này (hiện tại Cấp ${synced.doc.current_tier}).`,
        },
        { status: 403 },
      );
    }

    if (track === "vip" && !synced.doc.is_vip) {
      return NextResponse.json(
        {
          ok: false,
          error: "Vui lòng mở khóa Nhánh VIP Cosmic Pass (25M MC) để nhận mốc thưởng VIP này!",
        },
        { status: 403 },
      );
    }

    const tierDef = season.tiers[tier - 1];
    const reward = track === "vip" ? tierDef.vipReward : tierDef.freeReward;
    const claimedField =
      track === "vip" ? "claimed_vip_tiers" : "claimed_free_tiers";

    const col = db.collection<SeasonPassUserDoc>("moonys_season_pass_progress");
    const addToSetPayload: Record<string, unknown> = {
      [claimedField]: tier,
    };
    if (reward.cosmeticId) {
      addToSetPayload.unlocked_cosmetics = reward.cosmeticId;
    }

    const updated = await col.findOneAndUpdate(
      {
        _id: synced.doc._id,
        current_tier: { $gte: tier },
        ...(track === "vip" ? { is_vip: true } : {}),
        [claimedField]: { $ne: tier },
      },
      {
        $addToSet: addToSetPayload,
        $set: { updated_at: new Date() },
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Mốc phần thưởng này đã được nhận trước đó rồi!" },
        { status: 409 },
      );
    }

    const message = await grantSeasonPassReward({
      db,
      guildId: profile.guildId,
      userId,
      seasonId: season.seasonId,
      tier,
      track,
      reward,
    });

    const refreshedProfile = await getLiveUserProfile({
      userId,
      guildId: profile.guildId,
      sessionRole: roleTier,
      fallbackName: session.displayName || session.username,
      db,
    });

    return NextResponse.json({
      ok: true,
      tier,
      track,
      reward,
      message,
      wallet: refreshedProfile.wallet,
      infiniteBalance: refreshedProfile.infiniteBalance,
      formattedWallet: refreshedProfile.formattedWallet,
      claimedFreeTiers: updated.claimed_free_tiers ?? [],
      claimedVipTiers: updated.claimed_vip_tiers ?? [],
      unlockedCosmetics: updated.unlocked_cosmetics ?? [],
    });
  } catch (err) {
    if (err instanceof BotBanForbiddenError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: 403 },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể nhận mốc thưởng Season Pass lúc này." },
      { status: 503 },
    );
  }
}
