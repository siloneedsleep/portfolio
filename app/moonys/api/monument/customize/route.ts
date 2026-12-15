import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  isResponse,
  limitedJson,
  requireAuthSession,
} from "@/lib/moonys/http";
import { hydrateDiscordUsers } from "@/src/lib/discord-profiles";
import {
  discordAvatarUrl,
  moonysDb,
  resolveActiveGuildId,
} from "@/src/lib/moonys-db";
import { parseTileId } from "@/src/components/moonys/ui/monument-catalog";
import {
  resolveSessionUserId,
  sanitizeVietnameseUserText,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { buildFullMonumentWall, type MonumentTileDoc } from "../_lib";

const schema = z.object({
  tileId: z.string().trim().min(4).max(8),
  accentColor: z.enum(["violet", "cyan", "gold", "rose", "emerald"]),
  quote: z.string().min(1).max(80),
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
    if (!parsed.success || !parseTileId(parsed.data.tileId)) {
      return NextResponse.json(
        { ok: false, error: "Dữ liệu cập nhật ô không hợp lệ." },
        { status: 400 },
      );
    }

    const cleanQuote = sanitizeVietnameseUserText(parsed.data.quote, 60);
    if (!cleanQuote.ok) {
      return NextResponse.json(
        { ok: false, error: cleanQuote.error },
        { status: 400 },
      );
    }

    const userId = resolveSessionUserId(session);
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(null, db);
    const col = db.collection<MonumentTileDoc>("moonys_monument_tiles");
    const docId = `${guildId}:${parsed.data.tileId}`;

    const hydratedMap = await hydrateDiscordUsers(guildId, [userId], {
      db,
      allowRestFallback: false,
    }).catch(() => new Map());
    const prof = hydratedMap.get(userId);
    const displayName =
      prof?.displayName ||
      session.displayName ||
      session.username ||
      `Thành viên #${userId.slice(-4)}`;
    const avatarUrl = prof?.avatarUrl || discordAvatarUrl(userId, null);

    const updated = await col.findOneAndUpdate(
      {
        _id: docId,
        owner_id_str: userId,
      },
      {
        $set: {
          display_name: displayName,
          avatar_url: avatarUrl,
          accent_color: parsed.data.accentColor,
          quote: cleanQuote.text,
          updated_at: new Date(),
        },
        $inc: {
          version: 1,
        },
      },
      { returnDocument: "after" },
    );

    if (!updated) {
      return NextResponse.json(
        {
          ok: false,
          error: "Bạn không còn là chủ sở hữu hiện tại của ô pha lê này!",
        },
        { status: 403 },
      );
    }

    const allDocs = await col.find({ guild_id_str: guildId }).toArray();
    const wall = buildFullMonumentWall(allDocs);

    return NextResponse.json({
      ok: true,
      ...wall,
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể cập nhật nội dung ô pha lê." },
      { status: 503 },
    );
  }
}
