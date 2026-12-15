import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import { resolveSessionUserId } from "@/src/components/moonys/ui/prestige-wallet.server";
import { ALBUM_CARD_BY_ID } from "@/src/lib/album-catalog";
import {
  type AlbumUserDoc,
  ensureAlbumIndexes,
  normalizeAlbumDoc,
} from "../_lib";

const schema = z.object({
  cardIds: z.array(z.string().min(1)).max(3),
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
        { ok: false, error: "Bạn chỉ có thể ghim tối đa 3 lá bài lên Hồ sơ." },
        { status: 400 },
      );
    }

    const uniqueIds = Array.from(new Set(parsed.data.cardIds));
    const userId = resolveSessionUserId(session);
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(null, db);
    await ensureAlbumIndexes(db);
    const col = db.collection<AlbumUserDoc>("moonys_album_cards");
    const docId = `${guildId}:${userId}`;

    const doc = await col.findOne({ _id: docId });
    const owned = doc?.cards ?? {};

    for (const cid of uniqueIds) {
      if (!ALBUM_CARD_BY_ID[cid] || Math.trunc(Number(owned[cid] ?? 0)) < 1) {
        return NextResponse.json(
          {
            ok: false,
            error: "Chỉ có thể ghim những lá bài bạn đã sở hữu trong Sổ Thẻ Bài.",
          },
          { status: 403 },
        );
      }
    }

    const updated = await col.findOneAndUpdate(
      { _id: docId },
      {
        $set: {
          guild_id: guildId,
          user_id: userId,
          pinned_card_ids: uniqueIds,
          updated_at: new Date(),
        },
      },
      { upsert: true, returnDocument: "after" },
    );

    const state = normalizeAlbumDoc(updated);
    return NextResponse.json({
      ok: true,
      pinnedCardIds: state.pinnedCardIds,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể lưu danh sách thẻ ghim lúc này." },
      { status: 503 },
    );
  }
}
