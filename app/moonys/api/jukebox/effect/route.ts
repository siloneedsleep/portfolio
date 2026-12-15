import { randomUUID } from "node:crypto";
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
import {
  CELEBRATION_EFFECTS,
  type CelebrationEffectKey,
} from "@/src/components/moonys/ui/jukebox-catalog";
import {
  deductMoonCoinAtomic,
  PrestigePurchaseError,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { ensureJukeboxTtlIndexes } from "../_lib";

const schema = z.object({
  effectType: z.enum(["fireworks", "heart_rain"]),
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
        { ok: false, error: "Hiệu ứng đã chọn không hợp lệ." },
        { status: 400 },
      );
    }

    const effectType: CelebrationEffectKey = parsed.data.effectType;
    const def = CELEBRATION_EFFECTS[effectType];

    await ensureJukeboxTtlIndexes();
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(null, db);
    const effectsCol = db.collection("moonys_jukebox_effects");

    // Global 30-second server-wide rate-limit check BEFORE charging MoonCoin
    const now = new Date();
    const cooldownCutoff = new Date(now.getTime() - 30_000);
    const recentEffect = await effectsCol.findOne(
      {
        guild_id_str: guildId,
        created_at: { $gte: cooldownCutoff },
      },
      { sort: { created_at: -1 } },
    );

    if (recentEffect && recentEffect.created_at instanceof Date) {
      const remainSec = Math.max(
        1,
        Math.ceil(
          (recentEffect.created_at.getTime() + 30_000 - now.getTime()) / 1000,
        ),
      );
      return NextResponse.json(
        {
          ok: false,
          error: `Bầu trời Moonys đang rực sáng hiệu ứng! Vui lòng chờ ${remainSec} giây nữa để bắn lượt tiếp theo.`,
          cooldownRemainingSec: remainSec,
        },
        { status: 429 },
      );
    }

    const charge = await deductMoonCoinAtomic({
      session,
      cost: def.cost,
      reason: `Hiệu ứng toàn server: ${def.label}`,
      db,
    });

    const { userId } = charge;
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

    const eventId = `EFX-${randomUUID().slice(0, 12).toUpperCase()}`;
    const expiresAt = new Date(now.getTime() + 15 * 60_000);

    await effectsCol.insertOne({
      event_id: eventId,
      guild_id_str: guildId,
      user_id_str: userId,
      display_name: displayName,
      avatar_url: avatarUrl,
      effect_type: effectType,
      cost: def.cost,
      created_at: now,
      expires_at: expiresAt,
    });

    return NextResponse.json({
      ok: true,
      effect: {
        eventId,
        userId,
        displayName,
        avatarUrl,
        effectType,
        createdAt: now.toISOString(),
      },
      wallet: charge.walletAfter,
      infiniteBalance: charge.infiniteBalance,
      formattedWallet: charge.formattedWalletAfter,
    });
  } catch (err) {
    if (err instanceof PrestigePurchaseError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể kích hoạt hiệu ứng lúc này." },
      { status: 503 },
    );
  }
}
