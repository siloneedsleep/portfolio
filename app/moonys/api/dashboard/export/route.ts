import { NextRequest, NextResponse } from "next/server";
import { groups } from "@/lib/moonys/config-fields";
import { existingGuild, type RecordDocument } from "@/lib/moonys/config-store";
import { isResponse, requireOwnerSession } from "@/lib/moonys/http";
import { moonysDb } from "@/lib/moonys/mongodb";
import { jsonSafe, snowflakeToLong } from "@/lib/moonys/snowflake";

export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  try {
    const guild = request.nextUrl.searchParams.get("guild") || "";
    const user = await requireOwnerSession(guild);
    if (isResponse(user)) return user;
    const guildId = snowflakeToLong(guild);
    if (!await existingGuild(guild)) return NextResponse.json({ error: "Server không tồn tại." }, { status: 404 });
    const buckets = [...new Set([...Object.values(groups).map(group => group.bucket), "leveling_config", "autoresponder"])];
    const rows = await (await moonysDb()).collection<RecordDocument>("records").find({ guild: guildId, $or: [{ bucket: { $in: buckets }, key: 0 }, { bucket: "pick_role_panel" }] }).toArray();
    const configs = Object.fromEntries(rows.filter(row => row.bucket !== "pick_role_panel").map(row => [row.bucket, row.body]));
    const content = JSON.stringify(jsonSafe({ guild_id: guild, exported_at: new Date().toISOString(), configs, pick_role_panels: rows.filter(row => row.bucket === "pick_role_panel").map(row => row.body) }), null, 2);
    return new NextResponse(content, { headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="moonys-${guild}.json"`, "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "Không thể xuất cấu hình." }, { status: 503 }); }
}
