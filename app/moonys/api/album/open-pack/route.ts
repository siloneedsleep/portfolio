import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import {
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { BOOSTER_PACKS, type PackKind } from "@/src/lib/album-catalog";
import {
  type AlbumUserDoc,
  ensureAlbumIndexes,
  normalizeAlbumDoc,
  rollBoosterPackCards,
} from "../_lib";

const schema = z.object({
  packKind: z.enum(["moonlight", "starlight_vip"]),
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
        { ok: false, error: "Gói thẻ bài chọn không hợp lệ." },
        { status: 400 },
      );
    }

    const packKind: PackKind = parsed.data.packKind;
    const packDef = BOOSTER_PACKS[packKind];
    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    await ensureAlbumIndexes(db);
    const col = db.collection<AlbumUserDoc>("moonys_album_cards");
    const docId = `${guildId}:${userId}`;

    // Check if player owns a free pack voucher from Season Pass first
    const freePackField = `free_packs.${packKind}`;
    const consumedVoucherDoc = await col.findOneAndUpdate(
      {
        _id: docId,
        [freePackField]: { $gte: 1 },
      },
      {
        $inc: {
          [freePackField]: -1,
        },
      },
      { returnDocument: "before" },
    );

    let walletAfter = walletInfo.wallet;
    let infiniteBalance = walletInfo.infiniteBalance;
    let formattedWallet = walletInfo.formattedWallet;
    let usedFreeVoucher = false;

    if (consumedVoucherDoc) {
      usedFreeVoucher = true;
    } else {
      const charge = await deductMoonCoinAtomic({
        session,
        cost: packDef.cost,
        reason: `Mở ${packDef.name} (${packDef.cardCount} lá)`,
        db,
      });
      walletAfter = charge.walletAfter;
      infiniteBalance = charge.infiniteBalance;
      formattedWallet = charge.formattedWalletAfter;
    }

    const beforeDoc = consumedVoucherDoc ?? (await col.findOne({ _id: docId }));
    const prevCards = beforeDoc?.cards ?? {};

    const pulledDefs = rollBoosterPackCards(packKind);
    const incMap: Record<string, number> = { packs_opened: 1 };
    const seenInThisPull = new Set<string>();

    const pulledCards = pulledDefs.map((card, slotIndex) => {
      const cardField = `cards.${card.id}`;
      incMap[cardField] = (incMap[cardField] ?? 0) + 1;
      const ownedBefore = Math.max(0, Math.trunc(Number(prevCards[card.id] ?? 0)));
      const isNew = ownedBefore === 0 && !seenInThisPull.has(card.id);
      seenInThisPull.add(card.id);
      return {
        slotIndex,
        ...card,
        isNew,
      };
    });

    const updatedDoc = await col.findOneAndUpdate(
      { _id: docId },
      {
        $set: {
          guild_id: guildId,
          user_id: userId,
          updated_at: new Date(),
        },
        $inc: incMap,
      },
      { upsert: true, returnDocument: "after" },
    );

    const state = normalizeAlbumDoc(updatedDoc);

    return NextResponse.json({
      ok: true,
      packKind,
      usedFreeVoucher,
      pulledCards,
      wallet: walletAfter,
      infiniteBalance,
      formattedWallet,
      ...state,
    });
  } catch (err) {
    if (err instanceof PrestigePurchaseError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể mở gói thẻ bài lúc này." },
      { status: 503 },
    );
  }
}
