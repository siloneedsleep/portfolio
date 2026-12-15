import { NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import {
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { buildFullMonumentWall, type MonumentTileDoc } from "./_lib";

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    const docs = await db
      .collection<MonumentTileDoc>("moonys_monument_tiles")
      .find({ guild_id_str: guildId })
      .toArray();

    const wall = buildFullMonumentWall(docs);

    return NextResponse.json({
      ok: true,
      userId,
      wallet: walletInfo.wallet,
      infiniteBalance: walletInfo.infiniteBalance,
      inDebt: walletInfo.inDebt,
      formattedWallet: walletInfo.formattedWallet,
      ...wall,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải Tường Danh Vọng lúc này." },
      { status: 503 },
    );
  }
}
