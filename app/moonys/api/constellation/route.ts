import { NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import {
  CONSTELLATION_CATALOG,
  type ConstellationId,
  isConstellationId,
} from "@/src/components/moonys/ui/constellation-catalog";
import {
  readUserWalletQuick,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";

export type ConstellationDoc = {
  _id: string;
  guild_id_str?: string;
  user_id_str?: string;
  progress?: Partial<Record<ConstellationId, number>>;
  completed_constellations?: string[];
  equipped_badge?: string | null;
  total_spent?: number;
  updated_at?: Date;
};

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    const userId = resolveSessionUserId(session);
    const walletInfo = await readUserWalletQuick({ userId });
    const { db, guildId } = walletInfo;

    const col = db.collection<ConstellationDoc>("moonys_constellations");
    const docId = `${guildId}:${userId}`;

    const [doc, agg] = await Promise.all([
      col.findOne({ _id: docId }),
      col
        .aggregate<{ totalSpent: number; completedCount: number }>([
          { $match: { guild_id_str: guildId } },
          {
            $group: {
              _id: null,
              totalSpent: { $sum: { $ifNull: ["$total_spent", 0] } },
              completedCount: {
                $sum: {
                  $size: { $ifNull: ["$completed_constellations", []] },
                },
              },
            },
          },
        ])
        .next()
        .catch(() => null),
    ]);

    const progress: Record<ConstellationId, number> = {
      lunar_soul: 0,
      cosmic_fox: 0,
      frost_dragon: 0,
      eternal_crown: 0,
    };

    for (const def of CONSTELLATION_CATALOG) {
      const raw = Number(doc?.progress?.[def.id] ?? 0);
      progress[def.id] = Math.max(
        0,
        Math.min(def.stars.length, Number.isFinite(raw) ? Math.trunc(raw) : 0),
      );
    }

    const completedConstellations = Array.isArray(doc?.completed_constellations)
      ? doc.completed_constellations.filter(isConstellationId)
      : CONSTELLATION_CATALOG.filter(
          (c) => progress[c.id] >= c.stars.length,
        ).map((c) => c.id);

    const equippedBadge =
      doc?.equipped_badge &&
      isConstellationId(doc.equipped_badge) &&
      completedConstellations.includes(doc.equipped_badge)
        ? doc.equipped_badge
        : null;

    return NextResponse.json({
      ok: true,
      userId,
      wallet: walletInfo.wallet,
      infiniteBalance: walletInfo.infiniteBalance,
      inDebt: walletInfo.inDebt,
      formattedWallet: walletInfo.formattedWallet,
      progress,
      completedConstellations,
      equippedBadge,
      totalSpent: Math.max(0, Math.trunc(Number(doc?.total_spent ?? 0))),
      serverStats: {
        totalMoonCoinIgnited: Math.max(
          0,
          Math.trunc(Number(agg?.totalSpent ?? 0)),
        ),
        totalCompletedEmblems: Math.max(
          0,
          Math.trunc(Number(agg?.completedCount ?? 0)),
        ),
      },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải bản đồ chòm sao lúc này." },
      { status: 503 },
    );
  }
}
