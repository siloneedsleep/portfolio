import { NextRequest, NextResponse } from "next/server";
import { failure, isResponse, requireLiveRbacSession } from "@/lib/moonys/http";
import { moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";
import { getTetHubStatus } from "@/src/lib/tet-events";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireLiveRbacSession(guildParam);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(guildParam, db);
    const data = await getTetHubStatus({
      guildId,
      viewerId: session.discordId ?? null,
      viewerRole: session.rbac.tier,
      db,
    });
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return failure(err);
  }
}
