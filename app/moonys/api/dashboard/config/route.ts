import { NextRequest, NextResponse } from "next/server";
import { configRequest, InvalidLevelingConfig, parseConfigChanges } from "@/lib/moonys/config-validation";
import { existingGuild, readConfig, updateConfig } from "@/lib/moonys/config-store";
import { groups, getPath } from "@/lib/moonys/config-fields";
import { checkOrigin, failure, isResponse, limitedJson, requireOwnerSession } from "@/lib/moonys/http";
import { jsonSafe, snowflakeToLong } from "@/lib/moonys/snowflake";

export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  try {
    const guild = request.nextUrl.searchParams.get("guild") || "";
    const user = await requireOwnerSession(guild);
    if (isResponse(user)) return user;
    const group = request.nextUrl.searchParams.get("group") || "";
    snowflakeToLong(guild);
    if (!Object.hasOwn(groups, group) || !await existingGuild(guild)) return NextResponse.json({ error: "Không tìm thấy cấu hình." }, { status: 404 });
    const data = await readConfig(guild, group);
    const values = Object.fromEntries(groups[group].fields.map(field => [field.path, jsonSafe(getPath(data, field.path) ?? field.default)]));
    return NextResponse.json({ values });
  } catch { return NextResponse.json({ error: "Không thể tải cấu hình." }, { status: 503 }); }
}

export async function PATCH(request: NextRequest) {
  if (!checkOrigin(request)) return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  let body: ReturnType<typeof configRequest.parse>;
  let changes: Record<string, unknown>;
  try {
    const user = await requireOwnerSession();
    if (isResponse(user)) return user;
    try {
      body = configRequest.parse(await limitedJson(request));
      changes = parseConfigChanges(body.group, body.values);
    } catch (error) { return failure(error); }
    await updateConfig(body.guildId, body.group, changes, user.displayName || user.username);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof InvalidLevelingConfig) return failure(error);
    return NextResponse.json({ error: "Không thể lưu cấu hình. Hãy kiểm tra kết nối và thử lại." }, { status: 503 });
  }
}
