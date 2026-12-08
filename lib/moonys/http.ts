import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "./dashboard-auth";
import type { Session } from "./auth";
import {
  assertCanAccessAdminArea,
  assertCanManageBotAdminTools,
  assertCanManageGiftcodes,
  assertCanManageOwnerOnly,
  RbacForbiddenError,
  resolveLiveRbac,
  type RbacPermissions,
} from "@/src/lib/rbac";

export type AuthenticatedRbacContext = Session & {
  rbac: RbacPermissions;
};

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
  if (/^https:\/\/[0-9]{17,20}\.discordsays\.com$/i.test(origin) && !clientId) {
    return true;
  }

  return false;
}

export async function requireAuthSession(): Promise<Session | NextResponse> {
  const user = await currentUser();
  return user || NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
}

export async function requireLiveRbacSession(
  guildId?: string | null,
): Promise<AuthenticatedRbacContext | NextResponse> {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  }
  const discordId =
    user.discordId ||
    (user.uid.startsWith("discord:") ? user.uid.slice("discord:".length) : null);
  const rbac = await resolveLiveRbac({
    discordId,
    legacyRole: user.role,
    guildId,
  });
  return { ...user, role: rbac.tier, rbac };
}

export async function requireAdminAreaSession(
  guildId?: string | null,
): Promise<AuthenticatedRbacContext | NextResponse> {
  const ctx = await requireLiveRbacSession(guildId);
  if (ctx instanceof NextResponse) return ctx;
  try {
    assertCanAccessAdminArea(ctx.rbac);
    return ctx;
  } catch (err) {
    return failure(err, 403);
  }
}

export async function requireGiftcodeManagerSession(
  guildId?: string | null,
): Promise<AuthenticatedRbacContext | NextResponse> {
  const ctx = await requireLiveRbacSession(guildId);
  if (ctx instanceof NextResponse) return ctx;
  try {
    assertCanManageGiftcodes(ctx.rbac);
    return ctx;
  } catch (err) {
    return failure(err, 403);
  }
}

export async function requireBotAdminSession(
  guildId?: string | null,
): Promise<AuthenticatedRbacContext | NextResponse> {
  const ctx = await requireLiveRbacSession(guildId);
  if (ctx instanceof NextResponse) return ctx;
  try {
    assertCanManageBotAdminTools(ctx.rbac);
    return ctx;
  } catch (err) {
    return failure(err, 403);
  }
}

export async function requireOwnerSession(
  guildId?: string | null,
): Promise<AuthenticatedRbacContext | NextResponse> {
  const ctx = await requireLiveRbacSession(guildId);
  if (ctx instanceof NextResponse) return ctx;
  try {
    assertCanManageOwnerOnly(ctx.rbac);
    return ctx;
  } catch (err) {
    return failure(err, 403);
  }
}

export const requireAdminSession = requireBotAdminSession;
export const requireSession = requireBotAdminSession;

export function isResponse<T>(value: T | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

export async function limitedJson(request: NextRequest): Promise<unknown> {
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > 65536) throw new Error("Dữ liệu gửi lên quá lớn.");
  return JSON.parse(raw);
}

function isInternalDbErrorMessage(msg: string): boolean {
  return /Mongo|E11000|Topology|BSON|SSL|TLS|socket|connect ECONN|ServerSelection/i.test(msg);
}

export function failure(error: unknown, status = 400): NextResponse {
  if (error instanceof RbacForbiddenError) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
  const rawMessage = error instanceof Error ? error.message : "";
  const safeMessage =
    rawMessage && !isInternalDbErrorMessage(rawMessage)
      ? rawMessage
      : status >= 500
        ? "Máy chủ dữ liệu đang bận, vui lòng thử lại sau giây lát."
        : "Dữ liệu gửi lên không hợp lệ.";
  return NextResponse.json({ error: safeMessage }, { status });
}
