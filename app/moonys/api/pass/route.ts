import { NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import { resolveSessionUserId } from "@/src/components/moonys/ui/prestige-wallet.server";
import {
  getLiveUserProfile,
  moonysDb,
  normalizeRoleTier,
} from "@/src/lib/moonys-db";
import { loadAndSyncUserSeasonPass } from "./_lib";

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    const userId = resolveSessionUserId(session);
    const db = await moonysDb();
    const profile = await getLiveUserProfile({
      userId,
      sessionRole: normalizeRoleTier(session.role),
      fallbackName: session.displayName || session.username,
      db,
    });

    const { season, doc, passiveXp } = await loadAndSyncUserSeasonPass({
      db,
      guildId: profile.guildId,
      userId,
      profile,
    });

    return NextResponse.json({
      ok: true,
      season,
      serverNowIso: new Date().toISOString(),
      wallet: profile.wallet,
      infiniteBalance: profile.infiniteBalance,
      inDebt: profile.inDebt,
      formattedWallet: profile.formattedWallet,
      progress: {
        seasonId: doc.season_id,
        passXp: doc.pass_xp,
        passiveXp,
        purchasedXp: doc.purchased_xp ?? 0,
        currentTier: doc.current_tier,
        isVip: Boolean(doc.is_vip),
        claimedFreeTiers: Array.isArray(doc.claimed_free_tiers)
          ? doc.claimed_free_tiers
          : [],
        claimedVipTiers: Array.isArray(doc.claimed_vip_tiers)
          ? doc.claimed_vip_tiers
          : [],
        unlockedCosmetics: Array.isArray(doc.unlocked_cosmetics)
          ? doc.unlocked_cosmetics
          : [],
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải Season Pass lúc này." },
      { status: 503 },
    );
  }
}
