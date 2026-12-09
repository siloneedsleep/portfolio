import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireGiftcodeManagerSession,
} from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import { getAdminTetEventData, updateAdminTetEvent } from "@/src/lib/tet-events";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const patchSchema = z.object({
  guild: z.string().optional(),
  argActive: z.boolean().optional(),
  argWebClue: z.string().max(400).optional(),
  argNpcKeyword: z.string().max(80).optional(),
  argNpcReplyClue: z.string().max(400).optional(),
  seduyenFreeRingActive: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireGiftcodeManagerSession(guildParam);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(guildParam, db);
    const data = await getAdminTetEventData({ guildId, db });
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return failure(err);
  }
}

export async function POST(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const body = await limitedJson(request);
  if (body instanceof NextResponse) return body;

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const session = await requireGiftcodeManagerSession(parsed.data.guild);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(parsed.data.guild, db);
    const updated = await updateAdminTetEvent({
      guildId,
      patch: parsed.data,
      db,
    });
    return NextResponse.json(updated, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return failure(err);
  }
}
