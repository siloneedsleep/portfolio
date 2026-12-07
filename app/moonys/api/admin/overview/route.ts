import { NextRequest, NextResponse } from "next/server";
import { isResponse, requireAdminSession } from "@/lib/moonys/http";
import { getAdminOverviewKpis } from "@/src/lib/moonys-db";

export async function GET(request: NextRequest) {
  const session = await requireAdminSession();
  if (isResponse(session)) return session;

  try {
    const guildParam = request.nextUrl.searchParams.get("guild");
    const overview = await getAdminOverviewKpis({ guildId: guildParam });
    return NextResponse.json(overview);
  } catch {
    return NextResponse.json(
      { error: "Không thể tải dữ liệu tổng quan quản trị." },
      { status: 503 },
    );
  }
}
