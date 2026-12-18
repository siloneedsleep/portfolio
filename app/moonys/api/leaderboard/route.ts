import { NextRequest, NextResponse } from "next/server";
import { attachEquippedPetsToLeaderboard } from "@/app/moonys/api/pets/_lib";
import { getLeaderboards } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  try {
    const guild = request.nextUrl.searchParams.get("guild");
    const fresh = request.nextUrl.searchParams.get("fresh") === "1";
    const limitParam = Number(request.nextUrl.searchParams.get("limit") || 25);
    const baseData = await getLeaderboards({
      guildId: guild,
      limit: Number.isFinite(limitParam) ? limitParam : 25,
    });
    const data = await attachEquippedPetsToLeaderboard(baseData);
    const cacheHeader = fresh
      ? "no-store"
      : "public, s-maxage=20, stale-while-revalidate=60";
    return NextResponse.json(data, {
      headers: {
        "Cache-Control": cacheHeader,
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Không thể tải bảng xếp hạng trực tuyến." },
      { status: 503 },
    );
  }
}
