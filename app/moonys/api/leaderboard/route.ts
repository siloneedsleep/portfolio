import { NextRequest, NextResponse } from "next/server";
import { isResponse, requireAuthSession } from "@/lib/moonys/http";
import { getLeaderboards } from "@/src/lib/moonys-db";

export async function GET(request: NextRequest) {
  const session = await requireAuthSession();
  if (isResponse(session)) return session;

  try {
    const guild = request.nextUrl.searchParams.get("guild");
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || 25);
    const data = await getLeaderboards({
      guildId: guild,
      limit: Number.isFinite(limitParam) ? limitParam : 25,
    });
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(
      { error: "Không thể tải bảng xếp hạng trực tuyến." },
      { status: 503 },
    );
  }
}
