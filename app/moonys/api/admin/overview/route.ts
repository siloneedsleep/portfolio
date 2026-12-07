import { NextRequest, NextResponse } from "next/server";
import { GET as getDashboardOverview } from "@/app/moonys/api/dashboard/overview/route";
import { isResponse, requireSession } from "@/lib/moonys/http";

export async function GET(request: NextRequest) {
  try {
    const user = await requireSession();
    if (isResponse(user)) return user;
    if (user.role !== "owner") {
      return NextResponse.json(
        { error: "Chỉ Owner mới có quyền truy cập tổng quan quản trị." },
        { status: 403 },
      );
    }
    const targetUrl = new URL(request.url);
    if (!targetUrl.searchParams.get("guild")) {
      targetUrl.searchParams.set(
        "guild",
        process.env.MOONYS_GUILD_ID || "1516046884609720350",
      );
    }
    const forwarded = new NextRequest(targetUrl, { headers: request.headers });
    return getDashboardOverview(forwarded);
  } catch {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập." },
      { status: 401 },
    );
  }
}
