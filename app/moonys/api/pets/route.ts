import { NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import {
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { findAstralUserDoc, normalizeAstralPetsDoc } from "./_lib";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    const doc = await findAstralUserDoc(db, guildId, userId);
    const state = normalizeAstralPetsDoc(doc);

    return NextResponse.json({
      ok: true,
      userId,
      wallet: walletInfo.wallet,
      infiniteBalance: walletInfo.infiniteBalance,
      inDebt: walletInfo.inDebt,
      formattedWallet: walletInfo.formattedWallet,
      state,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải dữ liệu Đài Thiên Văn Linh Thú lúc này." },
      { status: 503 },
    );
  }
}
