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
  isAstralPetId,
  PLUCK_PRICING,
} from "@/src/lib/astral-pets-catalog";
import { normalizeRoleTier } from "@/src/lib/moonys-db";
import {
  creditFiniteWalletAtomic,
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  readUserWalletQuick,
  resolveSessionUserId,
  sanitizeVietnameseUserText,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import {
  type AstralPetsUserDoc,
  buildAstralUserFilter,
  findAstralUserDoc,
  normalizeAstralPetsDoc,
} from "../_lib";

const schema = z.object({
  petId: z.string().trim().min(1).max(40),
  nickname: z.string().max(40),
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
        { ok: false, error: "Dữ liệu đặt biệt danh không hợp lệ." },
        { status: 400 },
      );
    }

    const petId = parsed.data.petId;
    const def = ASTRAL_PET_BY_ID[petId];
    const sanitized = sanitizeVietnameseUserText(parsed.data.nickname, 24);
    if (!sanitized.ok) {
      return NextResponse.json(
        { ok: false, error: sanitized.error },
        { status: 400 },
      );
    }

    const userId = resolveSessionUserId(session);
    try {
      await assertNotBotBanned({
        userId,
        roleTier: normalizeRoleTier(session.role),
        action: "economy",
      });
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
    const existingDoc = await findAstralUserDoc(db, guildId, userId);
    const stateBefore = normalizeAstralPetsDoc(existingDoc);
    const owned = stateBefore.pets[petId];

    if (!owned) {
      return NextResponse.json(
        { ok: false, error: `Bạn chưa sở hữu ${def.name}.` },
        { status: 404 },
      );
    }

    if (owned.nickname === sanitized.text) {
      return NextResponse.json(
        { ok: false, error: "Biệt danh mới trùng với biệt danh hiện tại." },
        { status: 400 },
      );
    }

    const isFirstFreeRename = owned.renamedCount === 0;
    const cost = isFirstFreeRename ? 0 : PLUCK_PRICING.renameSubsequent;

    let deducted = 0;
    let walletAfter = walletInfo.wallet;
    let infiniteBalance = walletInfo.infiniteBalance;
    let formattedWalletAfter = walletInfo.formattedWallet;

    if (cost > 0) {
      const charge = await deductMoonCoinAtomic({
        session,
        cost,
        reason: `Đổi biệt danh Linh Thú ${def.name} -> "${sanitized.text}"`,
        db,
      });
      deducted = charge.deducted;
      walletAfter = charge.walletAfter;
      infiniteBalance = charge.infiniteBalance;
      formattedWalletAfter = charge.formattedWalletAfter;
    }

    const nowIso = new Date().toISOString();
    const col = db.collection<AstralPetsUserDoc>("moonys_astral_pets");
    const updated = await col.findOneAndUpdate(
      {
        ...buildAstralUserFilter(guildId, userId),
        $or: [
          { [`pets.${petId}.renamed_count`]: owned.renamedCount },
          ...(owned.renamedCount === 0
            ? [{ [`pets.${petId}.renamed_count`]: { $exists: false } }]
            : []),
        ],
      },
      {
        $set: {
          [`pets.${petId}.nickname`]: sanitized.text,
          updated_at: nowIso,
        },
        $inc: {
          [`pets.${petId}.renamed_count`]: 1,
          [`pets.${petId}.intimacy`]: 2,
        },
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
          reason: "Hoàn MoonCoin xung đột đặt biệt danh linh thú",
        });
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Biệt danh vừa được cập nhật ở một tab khác, vui lòng thử lại.",
        },
        { status: 409 },
      );
    }

    const freshDoc = (await findAstralUserDoc(db, guildId, userId)) ?? updated;
    const nextState = normalizeAstralPetsDoc(freshDoc);

    return NextResponse.json({
      ok: true,
      petId,
      nickname: sanitized.text,
      usedFreeRename: isFirstFreeRename,
      costPaid: deducted,
      wallet: walletAfter,
      infiniteBalance,
      inDebt: !infiniteBalance && walletAfter < 0,
      formattedWallet: formattedWalletAfter,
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
      { ok: false, error: "Không thể đổi biệt danh Linh Thú lúc này." },
      { status: 503 },
    );
  }
}
