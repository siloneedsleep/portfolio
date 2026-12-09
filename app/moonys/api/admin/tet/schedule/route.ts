import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireLiveRbacSession,
} from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import {
  canEditTetSchedule,
  listTetSchedules,
  TET_EVENT_KEYS,
  updateTetSchedule,
} from "@/src/lib/tet-schedule";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const patchSchema = z.object({
  guild: z.string().optional(),
  eventKey: z.enum(TET_EVENT_KEYS),
  startAt: z.number().positive().optional(),
  testPlusMinutes: z.number().int().min(1).max(1440).optional(),
  channelId: z.string().trim().max(24).nullable().optional(),
  enabled: z.boolean().optional(),
});

async function requireScheduleEditor(guild: string | null | undefined) {
  const session = await requireLiveRbacSession(guild);
  if (isResponse(session)) return session;
  if (!canEditTetSchedule(session.rbac.tier)) {
    return NextResponse.json(
      { error: "Chỉ Owner BOT, Owner Server hoặc Event Manager mới được chỉnh lịch sự kiện Tết." },
      { status: 403 },
    );
  }
  return session;
}

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireScheduleEditor(guildParam);
  if (isResponse(session)) return session;
  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(guildParam, db);
    const schedules = await listTetSchedules({ db, guildId, viewerId: session.discordId ?? null });
    return NextResponse.json({ guildId, schedules }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return failure(err, 500);
  }
}

export async function PATCH(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  let raw: unknown;
  try {
    raw = await limitedJson(request);
  } catch (err) {
    return failure(err, 400);
  }
  const parsed = patchSchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }
  const session = await requireScheduleEditor(parsed.data.guild);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(parsed.data.guild, db);
    const nowSec = Date.now() / 1000;
    const startAt =
      parsed.data.testPlusMinutes !== undefined
        ? nowSec + parsed.data.testPlusMinutes * 60
        : parsed.data.startAt;
    await updateTetSchedule({
      db,
      guildId,
      eventKey: parsed.data.eventKey,
      startAt,
      channelId: parsed.data.channelId,
      enabled: parsed.data.enabled,
      nowSec,
    });
    const schedules = await listTetSchedules({ db, guildId, viewerId: session.discordId ?? null });
    return NextResponse.json({ ok: true, guildId, schedules }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return failure(err, 400);
  }
}
