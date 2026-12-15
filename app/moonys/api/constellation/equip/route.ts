import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import {
  CONSTELLATION_BY_ID,
  isConstellationId,
} from "@/src/components/moonys/ui/constellation-catalog";
import { resolveSessionUserId } from "@/src/components/moonys/ui/prestige-wallet.server";
import type { ConstellationDoc } from "../route";

const schema = z.object({
  constellationId: z
    .enum(["lunar_soul", "cosmic_fox", "frost_dragon", "eternal_crown"])
    .nullable(),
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
        { ok: false, error: "Tinh ấn chọn không hợp lệ." },
        { status: 400 },
      );
    }

    const targetBadge = parsed.data.constellationId;
    const userId = resolveSessionUserId(session);
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(null, db);
    const col = db.collection<ConstellationDoc>("moonys_constellations");
    const docId = `${guildId}:${userId}`;

    const doc = await col.findOne({ _id: docId });
    const completed = Array.isArray(doc?.completed_constellations)
      ? doc.completed_constellations.filter(isConstellationId)
      : [];

    if (targetBadge !== null && !completed.includes(targetBadge)) {
      return NextResponse.json(
        {
          ok: false,
          error: `Bạn cần thắp sáng đủ 100% chòm sao ${CONSTELLATION_BY_ID[targetBadge].name} trước khi đeo Tinh Ấn này!`,
        },
        { status: 403 },
      );
    }

    await col.updateOne(
      { _id: docId },
      {
        $set: {
          equipped_badge: targetBadge,
          updated_at: new Date(),
        },
      },
    );

    return NextResponse.json({
      ok: true,
      equippedBadge: targetBadge,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật Tinh Ấn lúc này." },
      { status: 503 },
    );
  }
}
