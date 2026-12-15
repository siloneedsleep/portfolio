import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, isResponse, requireAuthSession } from "@/lib/moonys/http";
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
    const season = getActiveSeason();
    const userId = resolveSessionUserId(session);

    const preCheck = await deductMoonCoinAtomic({
      session,
      cost: 0,
      reason: "pass.vip.precheck",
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

    if (synced.doc.is_vip) {
      return NextResponse.json(
        {
          ok: false,
          error: "Tài khoản của bạn đã kích hoạt Nhánh VIP Cosmic Pass mùa này rồi!",
        },
        { status: 409 },
      );
    }

    const charge = await deductMoonCoinAtomic({
      session,
      cost: season.vipUnlockCost,
      reason: `Mở khóa VIP Cosmic Pass (${season.seasonId})`,
      db,
    });

    const col = db.collection<SeasonPassUserDoc>("moonys_season_pass_progress");
    const updated = await col.findOneAndUpdate(
      {
        _id: synced.doc._id,
        is_vip: { $ne: true },
      },
      {
        $set: {
          is_vip: true,
          updated_at: new Date(),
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
          reason: "Hoàn MoonCoin trùng mở khóa VIP Pass",
        });
      }
      return NextResponse.json(
        { ok: false, error: "Nhánh VIP Pass vừa được kích hoạt ở tab khác!" },
        { status: 409 },
      );
    }

    return NextResponse.json({
      ok: true,
      isVip: true,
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
      { ok: false, error: "Không thể mở khóa VIP Pass lúc này." },
      { status: 503 },
    );
  }
}
