import { NextRequest, NextResponse } from "next/server";
import { logout, MOONYS_SESSION_COOKIE } from "@/lib/moonys/dashboard-auth";
import { checkOrigin } from "@/lib/moonys/http";

export const dynamic = "force-dynamic";

function expiredCookieHeader(path: string, partitioned: boolean): string {
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${MOONYS_SESSION_COOKIE}=`,
    `Path=${path}`,
    "Max-Age=0",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
    "HttpOnly",
    `SameSite=${isProd ? "None" : "Lax"}`,
  ];
  if (isProd) parts.push("Secure");
  if (isProd && partitioned) parts.push("Partitioned");
  return parts.join("; ");
}

export async function POST(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  }
  await logout();
  const res = NextResponse.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  // Append separate Set-Cookie headers so both Path=/ and legacy Path=/moonys are cleared
  res.headers.append("Set-Cookie", expiredCookieHeader("/", true));
  res.headers.append("Set-Cookie", expiredCookieHeader("/", false));
  res.headers.append("Set-Cookie", expiredCookieHeader("/moonys", true));
  res.headers.append("Set-Cookie", expiredCookieHeader("/moonys", false));
  return res;
}
