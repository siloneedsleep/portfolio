import { NextRequest, NextResponse } from "next/server";
import { isResponse, requireBotAdminSession } from "@/lib/moonys/http";
import { getAdminOverviewKpis } from "@/src/lib/moonys-db";

export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireBotAdminSession(guildParam);
  if (isResponse(session)) return session;

  try {
    const overview = await getAdminOverviewKpis({ guildId: guildParam });
    return NextResponse.json(overview);
  } catch {
    return NextResponse.json(
      { error: "Không thể tải dữ liệu tổng quan quản trị." },
      { status: 503 },
    );
  }
}
