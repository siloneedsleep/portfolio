import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "./dashboard-auth";
import type { Session } from "./auth";

export function checkOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("host");
  const directOrigin = host ? `${request.nextUrl.protocol}//${host}` : "";
  if (origin === request.nextUrl.origin || origin === directOrigin) return true;

  const publicOrigin = process.env.DASHBOARD_PUBLIC_ORIGIN?.trim();
  if (publicOrigin) {
    if (origin === publicOrigin) return true;
    try {
      const parsed = new URL(publicOrigin);
      const altHost = parsed.hostname.startsWith("www.")
        ? parsed.hostname.slice(4)
        : `www.${parsed.hostname}`;
      if (origin === `${parsed.protocol}//${altHost}`) return true;
    } catch {
      // Ignore malformed DASHBOARD_PUBLIC_ORIGIN
    }
  }

  const clientId = (
    process.env.DISCORD_CLIENT_ID ||
    process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID ||
    ""
  ).trim();
  if (/^\d{17,20}$/.test(clientId) && origin === `https://${clientId}.discordsays.com`) {
    return true;
  }

  return false;
}

export async function requireSession(): Promise<Session | NextResponse> {
  const user = await currentUser();
  return user || NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
}

export function isResponse(value: Session | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

export async function limitedJson(request: NextRequest): Promise<unknown> {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 65536) throw new Error("Dữ liệu gửi lên quá lớn.");
  return JSON.parse(raw);
}

export function failure(error: unknown, status = 400): NextResponse {
  const message = error instanceof Error ? error.message : "Dữ liệu không hợp lệ.";
  return NextResponse.json({ error: message }, { status });
}
