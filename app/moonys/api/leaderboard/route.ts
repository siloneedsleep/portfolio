import { NextRequest, NextResponse } from "next/server";
import { getLeaderboards } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const guild = request.nextUrl.searchParams.get("guild");
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || 25);
    const data = await getLeaderboards({
      guildId: guild,
      limit: Number.isFinite(limitParam) ? limitParam : 25,
    });
    return NextResponse.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json(
      { error: "Không thể tải bảng xếp hạng trực tuyến." },
      { status: 503 },
    );
  }
}
