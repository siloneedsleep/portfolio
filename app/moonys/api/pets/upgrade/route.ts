import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import {
  ASTRAL_PET_BY_ID,
  getEvolutionStageForLevel,
  getUpgradeRequirementForLevel,
  isAstralPetId,
  PET_MAX_LEVEL,
} from "@/src/lib/astral-pets-catalog";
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
  findAstralUserDoc,
  normalizeAstralPetsDoc,
} from "../_lib";

const schema = z.object({
  petId: z.string().trim().min(1).max(40),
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
    if (!parsed.success || !isAstralPetId(parsed.data.petId)) {
      return NextResponse.json(
        { ok: false, error: "Linh thú đã chọn không hợp lệ." },
        { status: 400 },
      );
    }

    const petId = parsed.data.petId;
    const def = ASTRAL_PET_BY_ID[petId];
    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    const existingDoc = await findAstralUserDoc(db, guildId, userId);
    const stateBefore = normalizeAstralPetsDoc(existingDoc);
    const owned = stateBefore.pets[petId];

    if (!owned) {
      return NextResponse.json(
        { ok: false, error: `Bạn chưa sở hữu ${def.name}.` },
        { status: 404 },
      );
    }

    if (owned.level >= PET_MAX_LEVEL) {
      return NextResponse.json(
        {
          ok: false,
          error: `${def.name} đã đạt cấp tối đa Lv.${PET_MAX_LEVEL} (Thức Tỉnh Tinh Tú).`,
        },
        { status: 409 },
      );
    }

    const req = getUpgradeRequirementForLevel(owned.level);
    if (!req) {
      return NextResponse.json(
        { ok: false, error: "Không thể nâng cấp thêm cấp độ này." },
        { status: 409 },
      );
    }

    if (owned.essence < req.requiredEssence) {
      return NextResponse.json(
        {
          ok: false,
          error: `Chưa đủ Tinh Hoa Sao cho ${def.name}: cần ${req.requiredEssence} (hiện có ${owned.essence}).`,
        },
        { status: 400 },
      );
    }

    const charge = await deductMoonCoinAtomic({
      session,
      cost: req.moonCoinCost,
      reason: `Nâng cấp Linh Thú ${def.name} Lv.${req.fromLevel} -> Lv.${req.toLevel}`,
      db,
    });

    const nowIso = new Date().toISOString();
    const col = db.collection<AstralPetsUserDoc>("moonys_astral_pets");
    const updated = await col.findOneAndUpdate(
      {
        ...buildAstralUserFilter(guildId, userId),
        [`pets.${petId}.level`]: owned.level,
        [`pets.${petId}.essence`]: { $gte: req.requiredEssence },
      },
      {
        $inc: {
          [`pets.${petId}.level`]: 1,
          [`pets.${petId}.essence`]: -req.requiredEssence,
          [`pets.${petId}.intimacy`]: 10,
        },
        $set: {
          updated_at: nowIso,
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
          reason: "Hoàn MoonCoin xung đột nâng cấp linh thú",
        });
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Cấp độ Linh Thú vừa thay đổi ở một tab khác, vui lòng thử lại.",
        },
        { status: 409 },
      );
    }

    const prevStage = getEvolutionStageForLevel(req.fromLevel);
    const nextStage = getEvolutionStageForLevel(req.toLevel);
    const evolvedStage =
      nextStage.stageNumber > prevStage.stageNumber ? nextStage.label : null;

    const freshDoc = (await findAstralUserDoc(db, guildId, userId)) ?? updated;
    const nextState = normalizeAstralPetsDoc(freshDoc);

    return NextResponse.json({
      ok: true,
      petId,
      newLevel: req.toLevel,
      evolvedStage,
      wallet: charge.walletAfter,
      infiniteBalance: charge.infiniteBalance,
      inDebt: !charge.infiniteBalance && charge.walletAfter < 0,
      formattedWallet: charge.formattedWalletAfter,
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
      { ok: false, error: "Không thể nâng cấp Linh Thú lúc này." },
      { status: 503 },
    );
  }
}
