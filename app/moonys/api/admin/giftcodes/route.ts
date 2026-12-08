import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireGiftcodeManagerSession,
} from "@/lib/moonys/http";
import {
  createGiftcodeAtomic,
  deactivateGiftcodeAtomic,
  listGiftcodes,
  MAX_ADMIN_AMOUNT,
} from "@/src/lib/moonys-db";

export const preferredRegion = "sin1";

const createSchema = z.object({
  guild: z.string().optional(),
  code: z.string().trim().min(3).max(32),
  mooncoin: z.number().int().min(0).max(MAX_ADMIN_AMOUNT).default(0),
  xp: z.number().int().min(0).max(10_000_000).default(0),
  snowflakes: z.number().int().min(0).max(10_000_000).default(0),
  maxUses: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(1),
  expiresInHours: z.number().min(0).max(8760).optional(),
  note: z.string().trim().max(200).optional(),
});

const deleteSchema = z.object({
  guild: z.string().optional(),
  code: z.string().trim().min(3).max(32),
});

export async function GET(request: NextRequest) {
  const guild = request.nextUrl.searchParams.get("guild");
  const session = await requireGiftcodeManagerSession(guild);
  if (isResponse(session)) return session;

  try {
    const includeInactive = request.nextUrl.searchParams.get("all") === "1";
    const codes = await listGiftcodes({
      guildId: guild,
      activeOnly: !includeInactive,
    });
    return NextResponse.json({ codes });
  } catch {
    return NextResponse.json(
      { error: "Không thể tải danh sách giftcode." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await requireGiftcodeManagerSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  try {
    const parsed = createSchema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin tạo giftcode không hợp lệ." },
        { status: 400 },
      );
    }

    const expiresInSeconds =
      parsed.data.expiresInHours && parsed.data.expiresInHours > 0
        ? Math.round(parsed.data.expiresInHours * 3600)
        : null;

    const created = await createGiftcodeAtomic({
      guildId: parsed.data.guild,
      code: parsed.data.code,
      mooncoin: parsed.data.mooncoin,
      xp: parsed.data.xp,
      snowflakes: parsed.data.snowflakes,
      maxUses: parsed.data.maxUses,
      expiresInSeconds,
      note: parsed.data.note,
      createdByDiscordId: session.discordId ?? null,
      actorName: session.displayName || session.username,
    });

    return NextResponse.json({ ok: true, code: created });
  } catch (error) {
    return failure(error, 400);
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireGiftcodeManagerSession();
  if (isResponse(session)) return session;
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  try {
    const parsed = deleteSchema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Mã giftcode không hợp lệ." }, { status: 400 });
    }

    const removed = await deactivateGiftcodeAtomic({
      guildId: parsed.data.guild,
      code: parsed.data.code,
      actorName: session.displayName || session.username,
    });
    if (!removed) {
      return NextResponse.json(
        { error: "Không tìm thấy giftcode đang hoạt động." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error, 400);
  }
}
