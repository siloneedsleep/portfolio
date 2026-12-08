import { NextRequest, NextResponse } from "next/server";
import { getLiveUserProfile, isValidSnowflake } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> },
) {
  const { userId } = await context.params;
  if (!isValidSnowflake(userId)) {
    return NextResponse.json(
      { error: "Discord User ID không đúng định dạng Snowflake 64-bit." },
      { status: 400 },
    );
  }

  try {
    const guild = request.nextUrl.searchParams.get("guild");
    const fresh = request.nextUrl.searchParams.get("fresh") === "1";
    const profile = await getLiveUserProfile({ userId, guildId: guild });
    return NextResponse.json(
      { ok: true, profile },
      {
        headers: {
          "Cache-Control": fresh
            ? "no-store"
            : "public, s-maxage=20, stale-while-revalidate=60",
        },
      },
    );
  } catch {
    return NextResponse.json(
      { error: "Không thể tải hồ sơ thành viên." },
      { status: 503 },
    );
  }
}
