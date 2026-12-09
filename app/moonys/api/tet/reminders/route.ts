import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireLiveRbacSession,
} from "@/lib/moonys/http";
import { getActiveBotBan } from "@/src/lib/bot-ban";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import { listTetSchedules, setTetReminder, TET_EVENT_KEYS } from "@/src/lib/tet-schedule";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const bodySchema = z.object({
  guild: z.string().optional(),
  eventKey: z.enum([...TET_EVENT_KEYS, "all"]),
  subscribe: z.boolean(),
});

export async function POST(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  let raw: unknown;
  try {
    raw = await limitedJson(request);
  } catch (err) {
    return failure(err, 400);
  }
  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400 });
  }

  const session = await requireLiveRbacSession(parsed.data.guild);
  if (isResponse(session)) return session;
  const userId = session.discordId;
  if (!userId) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập bằng Discord để nhận nhắc DM." },
      { status: 401 },
    );
  }

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(parsed.data.guild, db);
    const ban = await getActiveBotBan({
      guildId,
      userId,
      roleTier: session.rbac.tier,
      db,
    });
    if (ban?.scope === "full") {
      return NextResponse.json(
        { error: "Tài khoản đang bị Ban Full Bot nên không thể đăng ký nhắc sự kiện." },
        { status: 403 },
      );
    }
    const changed = await setTetReminder({
      db,
      guildId,
      userId,
      eventKey: parsed.data.eventKey,
      subscribe: parsed.data.subscribe,
    });
    const schedules = await listTetSchedules({ db, guildId, viewerId: userId });
    return NextResponse.json(
      { ok: true, changed, subscribe: parsed.data.subscribe, schedules },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return failure(err, 500);
  }
}
