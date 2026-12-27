import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { InMemoryRateLimiter } from "../rate-limit";
import { moonysDb } from "./mongodb";
import { currentUser, sessionCookieOptions } from "./dashboard-auth";
import { checkOrigin, failure, limitedJson } from "./http";
import { getOwnerBotId } from "@/src/lib/moonys-db";
import {
  SILO_ADMIN_COOKIE_NAME,
  constantTimeMatch,
  signSiloAdminCookie,
  verifySiloAdminCookie,
} from "@/src/lib/silo-zone-crypto";
import {
  getAdminSiloZoneConfig,
  getPublicSiloZoneStatus,
  processHostSyncHeartbeat,
  updateAdminSiloZoneConfig,
} from "@/src/lib/silo-zone";

const siloAuthLimiter = new InMemoryRateLimiter();
const NO_STORE_HEADERS = { "Cache-Control": "no-store, no-cache, must-revalidate" };

function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

function getBearerToken(request: NextRequest): string {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  return "";
}

async function checkSiloAdminAuth(request: NextRequest): Promise<{
  authorized: boolean;
  actor: string;
  viaCookie: boolean;
}> {
  const adminSecret = (process.env.SILO_ADMIN_SECRET ?? "").trim();

  if (adminSecret) {
    const hdrSecret = (request.headers.get("x-silo-admin-secret") ?? "").trim();
    if (hdrSecret && constantTimeMatch(hdrSecret, adminSecret)) {
      return { authorized: true, actor: "silo-admin-header", viaCookie: false };
    }
    const bearer = getBearerToken(request);
    if (bearer && constantTimeMatch(bearer, adminSecret)) {
      return { authorized: true, actor: "silo-admin-bearer", viaCookie: false };
    }
    const cookieToken =
      request.cookies.get(SILO_ADMIN_COOKIE_NAME)?.value ??
      (await cookies()).get(SILO_ADMIN_COOKIE_NAME)?.value;
    if (verifySiloAdminCookie(cookieToken, adminSecret)) {
      return { authorized: true, actor: "silo-admin-pin", viaCookie: true };
    }
  }

  try {
    const user = await currentUser();
    if (user) {
      const discordId =
        user.discordId ||
        (user.uid.startsWith("discord:") ? user.uid.slice("discord:".length) : "");
      if (discordId && discordId === getOwnerBotId()) {
        return {
          authorized: true,
          actor: user.displayName || user.username || "OWNER_BOT",
          viaCookie: true,
        };
      }
      if (user.role === "owner" || user.role === "OWNER_BOT") {
        return {
          authorized: true,
          actor: user.displayName || user.username || "OWNER_BOT",
          viaCookie: true,
        };
      }
    }
  } catch {
    // Ignore session lookup error for unauthenticated Silo Zone visitors
  }

  return { authorized: false, actor: "", viaCookie: false };
}

export async function handleGetSiloStatus(): Promise<NextResponse> {
  try {
    const data = await getPublicSiloZoneStatus();
    return NextResponse.json(data, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handleGetSiloAuth(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  return NextResponse.json(
    {
      unlocked: auth.authorized,
      configured: Boolean((process.env.SILO_ADMIN_SECRET ?? "").trim()),
    },
    { status: 200, headers: NO_STORE_HEADERS },
  );
}

export async function handlePostSiloAuth(request: NextRequest): Promise<NextResponse> {
  if (!checkOrigin(request)) {
    return NextResponse.json(
      { error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  const adminSecret = (process.env.SILO_ADMIN_SECRET ?? "").trim();
  if (!adminSecret) {
    return NextResponse.json(
      { error: "Chưa cấu hình SILO_ADMIN_SECRET trên máy chủ Web." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const ip = getClientIp(request);
  const limit = siloAuthLimiter.check(`silo_admin_auth:${ip}`, 6, 15 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Bạn đã thử sai quá nhiều lần. Vui lòng chờ ${limit.retryAfterSeconds} giây.`,
      },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await limitedJson(request);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Dữ liệu xác thực không hợp lệ." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu xác thực không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const provided = typeof body.secret === "string" ? body.secret.trim() : "";
  if (!constantTimeMatch(provided, adminSecret)) {
    return NextResponse.json(
      { error: "Mã PIN hoặc mật khẩu quản trị không đúng." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  const cookieVal = signSiloAdminCookie(adminSecret);
  const res = NextResponse.json(
    { ok: true, unlocked: true },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  res.cookies.set(SILO_ADMIN_COOKIE_NAME, cookieVal, sessionCookieOptions(7 * 86400));
  return res;
}

export async function handleDeleteSiloAuth(): Promise<NextResponse> {
  const res = NextResponse.json(
    { ok: true, unlocked: false },
    { status: 200, headers: NO_STORE_HEADERS },
  );
  res.cookies.set(SILO_ADMIN_COOKIE_NAME, "", sessionCookieOptions(0));
  return res;
}

export async function handleGetSiloConfig(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: "Vui lòng mở khóa khu vực quản trị Silo Zone." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  try {
    const config = await getAdminSiloZoneConfig();
    return NextResponse.json(config, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handlePutSiloConfig(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authorized) {
    return NextResponse.json(
      { error: "Vui lòng mở khóa khu vực quản trị Silo Zone." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  if (auth.viaCookie && !checkOrigin(request)) {
    return NextResponse.json(
      { error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown;
  try {
    body = await limitedJson(request);
  } catch (err) {
    return failure(err, 400);
  }

  try {
    const updated = await updateAdminSiloZoneConfig(body);
    try {
      const db = await moonysDb();
      await db.collection("dashboard_audit_logs").insertOne({
        actor: auth.actor || "silo-admin",
        action: "silo_zone.config.update",
        guild_id: null,
        target: "default",
        config_version: updated.config_version,
        created_at: new Date(),
      });
    } catch {
      // Non-fatal audit log error
    }
    return NextResponse.json(updated, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 400);
  }
}

export async function handlePostSiloSync(request: NextRequest): Promise<NextResponse> {
  const syncSecret = (process.env.SILO_SYNC_SECRET ?? "").trim();
  if (!syncSecret) {
    return NextResponse.json(
      { error: "Chưa cấu hình SILO_SYNC_SECRET trên máy chủ Web." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }

  const bearer = getBearerToken(request);
  if (!constantTimeMatch(bearer, syncSecret)) {
    return NextResponse.json(
      { error: "Unauthorized host sync token." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }

  let body: unknown = {};
  try {
    const raw = await request.text();
    if (raw.trim()) {
      if (Buffer.byteLength(raw, "utf8") > 65536) {
        return NextResponse.json(
          { error: "Payload đồng bộ quá lớn." },
          { status: 413, headers: NO_STORE_HEADERS },
        );
      }
      body = JSON.parse(raw);
    }
  } catch {
    return NextResponse.json(
      { error: "JSON không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const result = await processHostSyncHeartbeat(body);
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 500);
  }
}
