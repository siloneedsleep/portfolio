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
  ASTRAL_PET_BY_ID,
  type AstralPetId,
  getVietnamDateKey,
  PLUCK_PRICING,
  type PluckMode,
} from "@/src/lib/astral-pets-catalog";
import { normalizeRoleTier } from "@/src/lib/moonys-db";
import {
  creditFiniteWalletAtomic,
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import {
  type AstralPetsUserDoc,
  buildAstralUserFilter,
  ensureAstralUserDoc,
  findAstralUserDoc,
  normalizeAstralPetsDoc,
  rollAstralPetSequenceCsprng,
  type StoredPetInstance,
} from "../_lib";

const schema = z.object({
  mode: z.enum(["standard", "meteor"]),
  count: z.union([z.literal(1), z.literal(5), z.literal(10)]),
});

function resolvePluckBaseCost(mode: PluckMode, count: 1 | 5 | 10): number | null {
  if (mode === "standard") {
    if (count === 1) return PLUCK_PRICING.standardSingle;
    if (count === 5) return PLUCK_PRICING.standardFive;
    return null;
  }
  if (count === 1) return PLUCK_PRICING.meteorSingle;
  if (count === 10) return PLUCK_PRICING.meteorTen;
  return null;
}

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
        { ok: false, error: "Chế độ hoặc số lượt hái sao không hợp lệ." },
        { status: 400 },
      );
    }

    const { mode, count } = parsed.data;
    const baseCost = resolvePluckBaseCost(mode, count);
    if (baseCost === null) {
      return NextResponse.json(
        { ok: false, error: "Gói lượt hái sao không hợp lệ cho chế độ này." },
        { status: 400 },
      );
    }

    const userId = resolveSessionUserId(session);
    const roleTier = normalizeRoleTier(session.role);
    try {
      await assertNotBotBanned({ userId, roleTier, action: "economy" });
    } catch (err) {
      if (err instanceof BotBanForbiddenError) {
        return NextResponse.json(
          { ok: false, error: err.message },
          { status: 403 },
        );
      }
      throw err;
    }

    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;
    const existingDoc = await ensureAstralUserDoc(db, guildId, userId);
    const normalizedBefore = normalizeAstralPetsDoc(existingDoc);
    const todayVn = getVietnamDateKey();

    const isFreeDailyPluck =
      mode === "standard" &&
      count === 1 &&
      normalizedBefore.freePluckAvailableToday;

    const effectiveCost = isFreeDailyPluck ? 0 : baseCost;

    let deducted = 0;
    let walletAfter = walletInfo.wallet;
    let infiniteBalance = walletInfo.infiniteBalance;
    let formattedWalletAfter = walletInfo.formattedWallet;

    if (!isFreeDailyPluck) {
      const charge = await deductMoonCoinAtomic({
        session,
        cost: effectiveCost,
        reason:
          mode === "meteor"
            ? `Hái Mưa Sao Băng x${count} (Linh Thú)`
            : `Hái Sao Linh Thú x${count}`,
        db,
      });
      deducted = charge.deducted;
      walletAfter = charge.walletAfter;
      infiniteBalance = charge.infiniteBalance;
      formattedWalletAfter = charge.formattedWalletAfter;
    }

    const preOwnedIds = new Set<AstralPetId>(
      Object.keys(normalizedBefore.pets) as AstralPetId[],
    );

    const { results, endingMeteorPity } = rollAstralPetSequenceCsprng({
      mode,
      count,
      startingMeteorPity: normalizedBefore.meteorPity,
      currentlyOwnedIds: preOwnedIds,
    });

    const nowIso = new Date().toISOString();
    const setFields: Record<string, unknown> = {
      meteor_pity: endingMeteorPity,
      updated_at: nowIso,
    };
    if (isFreeDailyPluck) {
      setFields.last_free_pluck_date = todayVn;
    }

    const incFields: Record<string, number> = {
      total_plucks: count,
    };

    const newlyUnlockedBatchEssence = new Map<AstralPetId, number>();
    let firstUnlockedId: AstralPetId | null = null;

    for (const roll of results) {
      if (preOwnedIds.has(roll.petId)) {
        const key = `pets.${roll.petId}.essence`;
        incFields[key] = (incFields[key] ?? 0) + roll.essenceGained;
      } else if (!newlyUnlockedBatchEssence.has(roll.petId)) {
        newlyUnlockedBatchEssence.set(roll.petId, 0);
        if (!firstUnlockedId) firstUnlockedId = roll.petId;
      } else {
        newlyUnlockedBatchEssence.set(
          roll.petId,
          (newlyUnlockedBatchEssence.get(roll.petId) ?? 0) + roll.essenceGained,
        );
      }
    }

    for (const [newPetId, batchExtraEssence] of newlyUnlockedBatchEssence) {
      const freshInstance: StoredPetInstance = {
        level: 1,
        essence: batchExtraEssence,
        intimacy: 1,
        nickname: null,
        renamed_count: 0,
        obtained_at: nowIso,
      };
      setFields[`pets.${newPetId}`] = freshInstance;
    }

    if (!normalizedBefore.equippedPetId) {
      const autoEquip =
        firstUnlockedId ??
        (results[0]?.petId && preOwnedIds.has(results[0].petId)
          ? results[0].petId
          : null);
      if (autoEquip) {
        setFields.equipped_pet_id = autoEquip;
      }
    }

    const col = db.collection<AstralPetsUserDoc>("moonys_astral_pets");
    const concurrencyFilter: Record<string, unknown> = {
      ...buildAstralUserFilter(guildId, userId),
      $or: [
        { total_plucks: normalizedBefore.totalPlucks },
        ...(normalizedBefore.totalPlucks === 0
          ? [{ total_plucks: { $exists: false } }]
          : []),
      ],
    };
    if (isFreeDailyPluck) {
      concurrencyFilter.last_free_pluck_date = { $ne: todayVn };
    }
    for (const newPetId of newlyUnlockedBatchEssence.keys()) {
      concurrencyFilter[`pets.${newPetId}`] = { $exists: false };
    }

    const updated = await col.findOneAndUpdate(
      concurrencyFilter,
      {
        $set: setFields,
        $inc: incFields,
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      if (deducted > 0) {
        await creditFiniteWalletAtomic({
          db,
          guildId,
          userId,
          amount: deducted,
          reason: "Hoàn MoonCoin xung đột hái sao linh thú",
        });
      }
      return NextResponse.json(
        {
          ok: false,
          error: isFreeDailyPluck
            ? "Lượt hái sao miễn phí hôm nay vừa được nhận ở tab khác."
            : "Thao tác đang xử lý song song, vui lòng thử lại.",
        },
        { status: 409 },
      );
    }

    const freshDoc = (await findAstralUserDoc(db, guildId, userId)) ?? updated;
    const nextState = normalizeAstralPetsDoc(freshDoc);

    const hydratedResults = results.map((item, index) => {
      const def = ASTRAL_PET_BY_ID[item.petId];
      return {
        index,
        petId: item.petId,
        name: def.name,
        title: def.title,
        rarity: item.rarity,
        isNew: item.isNew,
        essenceGained: item.essenceGained,
        isPityTriggered: item.isPityTriggered,
      };
    });

    return NextResponse.json({
      ok: true,
      mode,
      count,
      usedFreeDaily: isFreeDailyPluck,
      costPaid: deducted,
      wallet: walletAfter,
      infiniteBalance,
      inDebt: !infiniteBalance && walletAfter < 0,
      formattedWallet: formattedWalletAfter,
      results: hydratedResults,
      state: nextState,
    });
  } catch (err) {
    if (err instanceof PrestigePurchaseError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể hái sao lúc này. Vui lòng thử lại." },
      { status: 503 },
    );
  }
}
