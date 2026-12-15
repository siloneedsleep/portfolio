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
  computeNextTakeoverPrice,
  getMonumentTileZone,
  MONUMENT_ZONES,
  type MonumentAccentKey,
  parseTileId,
} from "@/src/components/moonys/ui/monument-catalog";
import {
  creditFiniteWalletAtomic,
  deductMoonCoinAtomic,
  PrestigePurchaseError,
  resolveSessionUserId,
  sanitizeVietnameseUserText,
} from "@/src/components/moonys/ui/prestige-wallet.server";
import { buildFullMonumentWall, type MonumentTileDoc } from "../_lib";

const schema = z.object({
  tileId: z.string().trim().min(4).max(8),
  expectedVersion: z.number().int().min(0),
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
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: "Thông tin ô pha lê không hợp lệ." },
        { status: 400 },
      );
    }

    const coord = parseTileId(parsed.data.tileId);
    if (!coord) {
      return NextResponse.json(
        { ok: false, error: "Tọa độ ô không tồn tại trên tường 10×10." },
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
    const preCheck = await deductMoonCoinAtomic({
      session,
      cost: 0,
      reason: "monument.precheck",
    });
    const { db, guildId } = preCheck;
    const col = db.collection<MonumentTileDoc>("moonys_monument_tiles");
    const docId = `${guildId}:${parsed.data.tileId}`;

    const zone = getMonumentTileZone(coord.row, coord.col);
    const zoneMeta = MONUMENT_ZONES[zone];
    const coordLabel = `${String.fromCharCode(65 + coord.row)}${coord.col + 1}`;

    const existing = await col.findOne({ _id: docId });
    const actualVersion = existing ? Math.max(1, Math.trunc(existing.version)) : 0;

    if (actualVersion !== parsed.data.expectedVersion) {
      return NextResponse.json(
        {
          ok: false,
          error: `Ô ${coordLabel} vừa được thành viên khác cập nhật hoặc chiếm lĩnh! Đã làm mới giá mới nhất.`,
        },
        { status: 409 },
      );
    }

    const isTakeover = Boolean(existing && existing.owner_id_str);
    const currentPrice = isTakeover
      ? Math.max(zoneMeta.basePrice, Math.trunc(existing!.price))
      : zoneMeta.basePrice;
    const requiredCost = computeNextTakeoverPrice(
      currentPrice,
      isTakeover,
      zoneMeta.basePrice,
    );

    const charge = await deductMoonCoinAtomic({
      session,
      cost: requiredCost,
      reason: isTakeover
        ? `Chiếm lĩnh ô ${coordLabel} (1.5x) — Tường Danh Vọng`
        : `Khắc tên ô ${coordLabel} — Tường Danh Vọng`,
      db,
    });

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

    const accentColor: MonumentAccentKey = parsed.data.accentColor;
    const now = new Date();
    const prevOwnerId = existing?.owner_id_str || null;

    // 20% cashback to displaced finite owner (if different user), 80% burned permanently from server supply
    const cashbackAmount =
      isTakeover && prevOwnerId && prevOwnerId !== userId && charge.deducted > 0
        ? Math.floor(charge.deducted * 0.2)
        : 0;
    const burnedAmount = Math.max(0, charge.deducted - cashbackAmount);

    if (!existing) {
      try {
        await col.insertOne({
          _id: docId,
          guild_id_str: guildId,
          tile_id: parsed.data.tileId,
          row: coord.row,
          col: coord.col,
          version: 1,
          price: requiredCost,
          owner_id_str: userId,
          display_name: displayName,
          avatar_url: avatarUrl,
          accent_color: accentColor,
          quote: cleanQuote.text,
          takeover_count: 0,
          total_spent_on_tile: charge.deducted,
          total_burned_on_tile: burnedAmount,
          updated_at: now,
        });
      } catch {
        if (charge.deducted > 0) {
          await creditFiniteWalletAtomic({
            db,
            guildId,
            userId,
            amount: charge.deducted,
            reason: `Hoàn MoonCoin xung đột khắc ô ${coordLabel}`,
          });
        }
        return NextResponse.json(
          {
            ok: false,
            error: `Ô ${coordLabel} vừa có người khác nhanh tay khắc tên trước bạn! MoonCoin đã được bảo toàn.`,
          },
          { status: 409 },
        );
      }
    } else {
      // Strict optimistic concurrency lock: { tile_id, version: expectedVersion }
      const updated = await col.findOneAndUpdate(
        {
          _id: docId,
          tile_id: parsed.data.tileId,
          version: parsed.data.expectedVersion,
        },
        {
          $set: {
            owner_id_str: userId,
            display_name: displayName,
            avatar_url: avatarUrl,
            accent_color: accentColor,
            quote: cleanQuote.text,
            price: requiredCost,
            updated_at: now,
          },
          $inc: {
            version: 1,
            takeover_count: 1,
            total_spent_on_tile: charge.deducted,
            total_burned_on_tile: burnedAmount,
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
            reason: `Hoàn MoonCoin xung đột chiếm lĩnh ô ${coordLabel}`,
          });
        }
        return NextResponse.json(
          {
            ok: false,
            error: `Ô ${coordLabel} vừa bị người khác chiếm lĩnh cùng lúc! MoonCoin của bạn đã được hoàn lại nguyên vẹn.`,
          },
          { status: 409 },
        );
      }

      if (cashbackAmount > 0 && prevOwnerId) {
        await creditFiniteWalletAtomic({
          db,
          guildId,
          userId: prevOwnerId,
          amount: cashbackAmount,
          reason: `Hoàn 20% từ thương vụ chiếm lĩnh ô ${coordLabel}`,
        });
      }
    }

    const allDocs = await col.find({ guild_id_str: guildId }).toArray();
    const wall = buildFullMonumentWall(allDocs);

    return NextResponse.json({
      ok: true,
      tileId: parsed.data.tileId,
      coordLabel,
      isTakeover,
      paidCost: requiredCost,
      cashbackPaid: cashbackAmount,
      wallet: charge.walletAfter,
      infiniteBalance: charge.infiniteBalance,
      formattedWallet: charge.formattedWalletAfter,
      ...wall,
    });
  } catch (err) {
    if (err instanceof PrestigePurchaseError) {
      return NextResponse.json(
        { ok: false, error: err.message },
        { status: err.status },
      );
    }
    return NextResponse.json(
      { ok: false, error: "Không thể khắc ô pha lê lúc này." },
      { status: 503 },
    );
  }
}
