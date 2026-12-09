import { NextRequest, NextResponse } from "next/server";
import { failure, isResponse, requireLiveRbacSession } from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import { getTetHubStatus } from "@/src/lib/tet-events";
import { listTetSchedules } from "@/src/lib/tet-schedule";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireLiveRbacSession(guildParam);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(guildParam, db);
    const viewerId = session.discordId ?? null;
    const [data, schedules] = await Promise.all([
      getTetHubStatus({ guildId, viewerId, viewerRole: session.rbac.tier, db }),
      listTetSchedules({ db, guildId, viewerId }),
    ]);
    return NextResponse.json(
      { ...data, schedules, serverNow: Date.now() / 1000 },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return failure(err, 500);
  }
}
