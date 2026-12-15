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
import {
  ALBUM_CARD_BY_ID,
  type CardRarity,
  RARITY_META,
} from "@/src/lib/album-catalog";
import {
  type AlbumUserDoc,
  ensureAlbumIndexes,
  normalizeAlbumDoc,
  rollSingleRandomCardOfRarity,
} from "../_lib";

const schema = z.object({
  sourceRarity: z.enum(["common", "rare", "epic"]),
  cardIds: z.tuple([z.string().min(1), z.string().min(1), z.string().min(1)]),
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
        { ok: false, error: "Vui lòng chọn đúng 3 lá bài cùng bậc để ghép." },
        { status: 400 },
      );
    }

    const sourceRarity: CardRarity = parsed.data.sourceRarity;
    const rarityMeta = RARITY_META[sourceRarity];
    const nextRarity = rarityMeta.craftNextRarity;
    const craftFee = rarityMeta.craftFeeMoonCoin;

    if (!nextRarity || craftFee === null) {
      return NextResponse.json(
        { ok: false, error: "Bậc thẻ này không thể ghép lên bậc cao hơn." },
        { status: 400 },
      );
    }

    const burnCounts: Record<string, number> = {};
    for (const cid of parsed.data.cardIds) {
      const def = ALBUM_CARD_BY_ID[cid];
      if (!def || def.rarity !== sourceRarity) {
        return NextResponse.json(
          {
            ok: false,
            error: `Tất cả 3 lá bài đem ghép phải thuộc bậc ${rarityMeta.label}.`,
          },
          { status: 400 },
        );
      }
      burnCounts[cid] = (burnCounts[cid] ?? 0) + 1;
    }

    const userId = resolveSessionUserId(session);
    const preCheck = await deductMoonCoinAtomic({
      session,
      cost: 0,
      reason: "album.craft.precheck",
    });
    const { db, guildId } = preCheck;
    await ensureAlbumIndexes(db);
    const col = db.collection<AlbumUserDoc>("moonys_album_cards");
    const docId = `${guildId}:${userId}`;

    const existing = await col.findOne({ _id: docId });
    const ownedMap = existing?.cards ?? {};
    for (const [cid, needed] of Object.entries(burnCounts)) {
      const have = Math.max(0, Math.trunc(Number(ownedMap[cid] ?? 0)));
      // Keep at least 1 copy if burning duplicates, OR allow burning any 3 owned copies as long as have >= needed:
      if (have < needed) {
        return NextResponse.json(
          {
            ok: false,
            error: `Bạn không có đủ số lượng lá "${ALBUM_CARD_BY_ID[cid].name}" để ghép (cần ${needed}, hiện có ${have}).`,
          },
          { status: 400 },
        );
      }
    }

    const charge = await deductMoonCoinAtomic({
      session,
      cost: craftFee,
      reason: `Ghép 3 lá ${rarityMeta.label} -> 1 lá ${RARITY_META[nextRarity].label}`,
      db,
    });

    const forgedCard = rollSingleRandomCardOfRarity(nextRarity);
    const hadForgedBefore =
      Math.max(0, Math.trunc(Number(ownedMap[forgedCard.id] ?? 0))) > 0;

    const filter: Record<string, unknown> = { _id: docId };
    const incMap: Record<string, number> = {};

    for (const [cid, needed] of Object.entries(burnCounts)) {
      filter[`cards.${cid}`] = { $gte: needed };
      incMap[`cards.${cid}`] = -needed;
    }
    incMap[`cards.${forgedCard.id}`] =
      (incMap[`cards.${forgedCard.id}`] ?? 0) + 1;

    const updated = await col.findOneAndUpdate(
      filter,
      {
        $set: { updated_at: new Date() },
        $inc: incMap,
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
          reason: "Hoàn phí ghép thẻ bài do xung đột đồng thời",
        });
      }
      return NextResponse.json(
        {
          ok: false,
          error: "Số lượng thẻ bài vừa thay đổi ở một tab khác! MoonCoin đã được hoàn trả.",
        },
        { status: 409 },
      );
    }

    const state = normalizeAlbumDoc(updated);

    return NextResponse.json({
      ok: true,
      forgedCard: {
        ...forgedCard,
        isNew: !hadForgedBefore,
      },
      wallet: charge.walletAfter,
      infiniteBalance: charge.infiniteBalance,
      formattedWallet: charge.formattedWalletAfter,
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
      { ok: false, error: "Không thể thực hiện ghép thẻ lúc này." },
      { status: 503 },
    );
  }
}
