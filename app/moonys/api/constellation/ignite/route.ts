import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { snowflakeToLong } from "@/src/lib/moonys-db";
import {
  CONSTELLATION_BY_ID,
  CONSTELLATION_CATALOG,
  type ConstellationId,
  isConstellationId,
} from "@/src/components/moonys/ui/constellation-catalog";
import {
  creditFiniteWalletAtomic,
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  resolveSessionUserId,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import type { ConstellationDoc } from "../route";

const schema = z.object({
  constellationId: z.enum([
    "lunar_soul",
    "cosmic_fox",
    "frost_dragon",
    "eternal_crown",
  ]),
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
        { ok: false, error: "Chòm sao đã chọn không hợp lệ." },
        { status: 400 },
      );
    }

    const constellationId: ConstellationId = parsed.data.constellationId;
    const def = CONSTELLATION_BY_ID[constellationId];
    const userId = resolveSessionUserId(session);

    // Ensure initial user doc exists before optimistic step-by-step increment
    const preDeductCheck = await deductMoonCoinAtomic({
      session,
      cost: 0,
      reason: "constellation.precheck",
    });
    const { db, guildId } = preDeductCheck;
    const col = db.collection<ConstellationDoc>("moonys_constellations");
    const docId = `${guildId}:${userId}`;

    const existingDoc = await col.findOne({ _id: docId });
    const currentLit = Math.max(
      0,
      Math.trunc(Number(existingDoc?.progress?.[constellationId] ?? 0)),
    );

    if (currentLit >= def.stars.length) {
      return NextResponse.json(
        {
          ok: false,
          error: `Chòm sao ${def.name} đã được thắp sáng trọn vẹn ${def.stars.length}/${def.stars.length} ngôi sao!`,
        },
        { status: 409 },
      );
    }

    const nextStar = def.stars[currentLit];
    const cost = nextStar.cost;

    // Atomically block wallet < 0 (403) and deduct exact star cost
    const charge = await deductMoonCoinAtomic({
      session,
      cost,
      reason: `Thắp sáng sao #${nextStar.number} (${nextStar.name}) — ${def.name}`,
      db,
    });

    const nextLit = currentLit + 1;
    const justCompleted = nextLit >= def.stars.length;
    const now = new Date();

    if (!existingDoc) {
      try {
        await col.insertOne({
          _id: docId,
          guild_id_str: guildId,
          user_id_str: userId,
          ...({
            guild_id: snowflakeToLong(guildId),
            user_id: snowflakeToLong(userId),
          } as Record<string, unknown>),
          progress: {
            lunar_soul: 0,
            cosmic_fox: 0,
            frost_dragon: 0,
            eternal_crown: 0,
            [constellationId]: nextLit,
          },
          completed_constellations: justCompleted ? [constellationId] : [],
          equipped_badge: justCompleted ? constellationId : null,
          total_spent: charge.deducted,
          updated_at: now,
        });
      } catch {
        if (charge.deducted > 0) {
          await creditFiniteWalletAtomic({
            db,
            guildId,
            userId,
            amount: charge.deducted,
            reason: "Hoàn MoonCoin xung đột thắp sao",
          });
        }
        return NextResponse.json(
          {
            ok: false,
            error: "Thao tác đang xử lý song song, vui lòng thử lại!",
          },
          { status: 409 },
        );
      }
    } else {
      const prevCompleted = Array.isArray(existingDoc.completed_constellations)
        ? existingDoc.completed_constellations.filter(isConstellationId)
        : [];
      const nextCompleted = justCompleted
        ? Array.from(new Set([...prevCompleted, constellationId]))
        : prevCompleted;
      const nextEquipped =
        existingDoc.equipped_badge && isConstellationId(existingDoc.equipped_badge)
          ? existingDoc.equipped_badge
          : justCompleted
            ? constellationId
            : null;

      const filterField = `progress.${constellationId}`;
      const updated = await col.findOneAndUpdate(
        {
          _id: docId,
          $or: [
            { [filterField]: currentLit },
            ...(currentLit === 0 ? [{ [filterField]: { $exists: false } }] : []),
          ],
        },
        {
          $set: {
            guild_id_str: guildId,
            user_id_str: userId,
            [filterField]: nextLit,
            completed_constellations: nextCompleted,
            equipped_badge: nextEquipped,
            updated_at: now,
          },
          $inc: {
            total_spent: charge.deducted,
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
            reason: "Hoàn MoonCoin xung đột thắp sao",
          });
        }
        return NextResponse.json(
          {
            ok: false,
            error: "Ngôi sao này vừa được thắp sáng ở một tab khác!",
          },
          { status: 409 },
        );
      }
    }

    const freshDoc = await col.findOne({ _id: docId });
    const progress: Record<ConstellationId, number> = {
      lunar_soul: 0,
      cosmic_fox: 0,
      frost_dragon: 0,
      eternal_crown: 0,
    };
    for (const item of CONSTELLATION_CATALOG) {
      progress[item.id] = Math.max(
        0,
        Math.min(
          item.stars.length,
          Math.trunc(Number(freshDoc?.progress?.[item.id] ?? 0)),
        ),
      );
    }
    const completedConstellations = Array.isArray(
      freshDoc?.completed_constellations,
    )
      ? freshDoc.completed_constellations.filter(isConstellationId)
      : [];
    const equippedBadge =
      freshDoc?.equipped_badge && isConstellationId(freshDoc.equipped_badge)
        ? freshDoc.equipped_badge
        : null;

    return NextResponse.json({
      ok: true,
      constellationId,
      ignitedStar: nextStar,
      justCompleted,
      wallet: charge.walletAfter,
      infiniteBalance: charge.infiniteBalance,
      formattedWallet: charge.formattedWalletAfter,
      progress,
      completedConstellations,
      equippedBadge,
      totalSpent: Math.max(0, Math.trunc(Number(freshDoc?.total_spent ?? 0))),
    });
  } catch (err) {
    if (err instanceof PrestigePurchaseError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể thắp sáng ngôi sao lúc này." },
      { status: 503 },
    );
  }
}
