import { NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import {
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { ALBUM_CARDS } from "@/src/lib/album-catalog";
import {
  type AlbumUserDoc,
  ensureAlbumIndexes,
  normalizeAlbumDoc,
} from "./_lib";

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    await ensureAlbumIndexes(db);
    const col = db.collection<AlbumUserDoc>("moonys_album_cards");
    const doc = await col.findOne({ _id: `${guildId}:${userId}` });
    const state = normalizeAlbumDoc(doc);

    return NextResponse.json({
      ok: true,
      userId,
      wallet: walletInfo.wallet,
      infiniteBalance: walletInfo.infiniteBalance,
      inDebt: walletInfo.inDebt,
      formattedWallet: walletInfo.formattedWallet,
      totalCatalogCards: ALBUM_CARDS.length,
      ...state,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải Sổ Thẻ Bài lúc này." },
      { status: 503 },
    );
  }
}
