import { NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import type {
  ActiveBroadcastItem,
  ActiveCelebrationItem,
  BroadcastThemeKey,
  CelebrationEffectKey,
} from "@/src/components/moonys/ui/jukebox-catalog";
import { ensureJukeboxTtlIndexes } from "../_lib";

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    await ensureJukeboxTtlIndexes();
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(null, db);
    const now = new Date();
    const recentEffectCutoff = new Date(now.getTime() - 60_000);
    const cooldownCutoff = new Date(now.getTime() - 30_000);

    const [broadcastDocs, latestEffectDoc] = await Promise.all([
      db
        .collection("moonys_jukebox_broadcasts")
        .find({
          guild_id_str: guildId,
          expires_at: { $gt: now },
        })
        .sort({ created_at: -1 })
        .limit(12)
        .toArray(),
      db
        .collection("moonys_jukebox_effects")
        .findOne(
          {
            guild_id_str: guildId,
            created_at: { $gte: recentEffectCutoff },
          },
          { sort: { created_at: -1 } },
        ),
    ]);

    const broadcasts: ActiveBroadcastItem[] = broadcastDocs.map((d) => {
      const rawTheme = String(d.theme || "cosmic");
      const theme: BroadcastThemeKey =
        rawTheme === "romance" || rawTheme === "royal" ? rawTheme : "cosmic";
      return {
        broadcastId: String(d.broadcast_id || d._id),
        userId: String(d.user_id_str || ""),
        displayName: String(d.display_name || "Thành viên Moonys"),
        avatarUrl: String(
          d.avatar_url || "https://cdn.discordapp.com/embed/avatars/0.png",
        ),
        theme,
        message: String(d.message || ""),
        trackVibe:
          typeof d.track_vibe === "string" && d.track_vibe.trim()
            ? d.track_vibe.trim()
            : null,
        durationMin: Number(d.duration_min || 15),
        expiresAt:
          d.expires_at instanceof Date
            ? d.expires_at.toISOString()
            : new Date().toISOString(),
        createdAt:
          d.created_at instanceof Date
            ? d.created_at.toISOString()
            : new Date().toISOString(),
      };
    });

    let latestEffect: ActiveCelebrationItem | null = null;
    let effectCooldownRemainingSec = 0;

    if (latestEffectDoc) {
      const createdDate =
        latestEffectDoc.created_at instanceof Date
          ? latestEffectDoc.created_at
          : now;
      if (createdDate >= cooldownCutoff) {
        effectCooldownRemainingSec = Math.max(
          0,
          Math.ceil((createdDate.getTime() + 30_000 - now.getTime()) / 1000),
        );
      }
      const rawType = String(latestEffectDoc.effect_type || "fireworks");
      const effectType: CelebrationEffectKey =
        rawType === "heart_rain" ? "heart_rain" : "fireworks";
      latestEffect = {
        eventId: String(latestEffectDoc.event_id || latestEffectDoc._id),
        userId: String(latestEffectDoc.user_id_str || ""),
        displayName: String(
          latestEffectDoc.display_name || "Thành viên Moonys",
        ),
        avatarUrl: String(
          latestEffectDoc.avatar_url ||
            "https://cdn.discordapp.com/embed/avatars/0.png",
        ),
        effectType,
        createdAt: createdDate.toISOString(),
      };
    }

    return NextResponse.json(
      {
        ok: true,
        broadcasts,
        latestEffect,
        effectCooldownRemainingSec,
      },
      {
        headers: {
          "Cache-Control": "private, max-age=0, s-maxage=8",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { ok: false, broadcasts: [], latestEffect: null },
      { status: 503 },
    );
  }
}
