import { NextResponse } from "next/server";
import { isResponse, requireGiftcodeManagerSession } from "@/lib/moonys/http";
import { moonysDb } from "@/lib/moonys/mongodb";
import { jsonSafe } from "@/lib/moonys/snowflake";
import { resolveActiveGuildId } from "@/src/lib/moonys-db";

export const preferredRegion = "sin1";

export async function GET() {
  try {
    const user = await requireGiftcodeManagerSession();
    if (isResponse(user)) return user;
    const db = await moonysDb();
    const [activeGuild, rows] = await Promise.all([
      resolveActiveGuildId(null, db),
      db.collection("records").find({ bucket: "config" }).project({ guild: 1 }).limit(100).toArray(),
    ]);
    const list = Array.from(
      new Set([activeGuild, ...rows.map((row) => String(jsonSafe(row.guild)))]),
    ).filter((id) => /^[1-9]\d{16,19}$/.test(id));
    return NextResponse.json({ guilds: list, activeGuild });
  } catch {
    return NextResponse.json({ error: "Không thể tải danh sách server." }, { status: 503 });
  }
}
