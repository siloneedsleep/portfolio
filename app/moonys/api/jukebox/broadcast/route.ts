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
import { discordAvatarUrl } from "@/src/lib/moonys-db";
import {
  BROADCAST_PACKAGES,
  type BroadcastDurationKey,
  type BroadcastThemeKey,
} from "@/src/components/moonys/ui/jukebox-catalog";
import {
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  sanitizeVietnameseUserText,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { ensureJukeboxTtlIndexes } from "../_lib";

const schema = z.object({
  durationKey: z.enum(["15m", "30m", "60m"]),
  theme: z.enum(["cosmic", "romance", "royal"]),
  message: z.string().min(1).max(140),
  trackVibe: z.string().max(80).optional().nullable(),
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
        { ok: false, error: "Dữ liệu phát thanh không hợp lệ." },
        { status: 400 },
      );
    }

    const cleanMsg = sanitizeVietnameseUserText(parsed.data.message, 110);
    if (!cleanMsg.ok) {
      return NextResponse.json(
        { ok: false, error: cleanMsg.error },
        { status: 400 },
      );
    }

    let cleanTrack: string | null = null;
    if (parsed.data.trackVibe && parsed.data.trackVibe.trim()) {
      const t = sanitizeVietnameseUserText(parsed.data.trackVibe, 60);
      if (!t.ok) {
        return NextResponse.json({ ok: false, error: t.error }, { status: 400 });
      }
      cleanTrack = t.text;
    }

    const durationKey: BroadcastDurationKey = parsed.data.durationKey;
    const theme: BroadcastThemeKey = parsed.data.theme;
    const pkg = BROADCAST_PACKAGES.find((p) => p.key === durationKey)!;

    await ensureJukeboxTtlIndexes();

    const charge = await deductMoonCoinAtomic({
      session,
      cost: pkg.cost,
      reason: `Loa Phát Thanh Toàn Web (${pkg.label})`,
    });

    const { db, guildId, userId } = charge;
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

    const now = new Date();
    const expiresAt = new Date(now.getTime() + pkg.durationMin * 60_000);
    const broadcastId = `BRC-${randomUUID().slice(0, 12).toUpperCase()}`;

    await db.collection("moonys_jukebox_broadcasts").insertOne({
      broadcast_id: broadcastId,
      guild_id_str: guildId,
      user_id_str: userId,
      display_name: displayName,
      avatar_url: avatarUrl,
      theme,
      message: cleanMsg.text,
      track_vibe: cleanTrack,
      duration_min: pkg.durationMin,
      cost: pkg.cost,
      created_at: now,
      expires_at: expiresAt,
    });

    return NextResponse.json({
      ok: true,
      broadcast: {
        broadcastId,
        userId,
        displayName,
        avatarUrl,
        theme,
        message: cleanMsg.text,
        trackVibe: cleanTrack,
        durationMin: pkg.durationMin,
        expiresAt: expiresAt.toISOString(),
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
      { ok: false, error: "Không thể phát thông điệp lúc này." },
      { status: 503 },
    );
  }
}
