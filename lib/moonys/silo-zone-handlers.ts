import { randomBytes } from "node:crypto";
import { Binary } from "mongodb";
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
  decryptSiloSecret,
  signSiloAdminCookie,
  verifySiloAdminCookie,
} from "@/src/lib/silo-zone-crypto";
import {
  getAdminSiloZoneConfig,
  getPublicSiloZoneStatus,
  migrateLegacyDefaultDocIfNeeded,
  processHostSyncHeartbeat,
  updateAdminSiloZoneConfig,
} from "@/src/lib/silo-zone";
import {
  getSiloOwnerId,
  getSiloSubscriptionStatus,
  getUserWalletSnapshot,
  isSiloOwnerId,
  purchaseSiloSubscription,
  type SiloSubscriptionStatus,
} from "@/src/lib/silo-zone-subscription";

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

function extractDiscordUserIdFromSession(user: {
  uid: string;
  discordId?: string | null;
}): string {
  const fromField = String(user.discordId ?? "").trim();
  if (/^\d{17,20}$/.test(fromField)) return fromField;
  if (user.uid.startsWith("discord:")) {
    const sliced = user.uid.slice("discord:".length).trim();
    if (/^\d{17,20}$/.test(sliced)) return sliced;
  }
  if (/^\d{17,20}$/.test(user.uid)) return user.uid;
  return "";
}

async function checkSiloAdminAuth(request: NextRequest): Promise<{
  authenticated: boolean;
  authorized: boolean;
  userId: string;
  actor: string;
  viaCookie: boolean;
  isOwner: boolean;
  subscription: SiloSubscriptionStatus | null;
}> {
  const ownerId = getSiloOwnerId();

  // 1. Check logged-in Moonys user session first (multi-tenant per-user access)
  try {
    const user = await currentUser();
    if (user) {
      const discordId = extractDiscordUserIdFromSession(user);
      if (discordId) {
        const isOwner =
          isSiloOwnerId(discordId) ||
          user.role === "owner" ||
          user.role === "OWNER_BOT";
        const sub = await getSiloSubscriptionStatus(discordId);
        return {
          authenticated: true,
          authorized: isOwner || sub.has_access,
          userId: discordId,
          actor: user.displayName || user.username || discordId,
          viaCookie: true,
          isOwner,
          subscription: sub,
        };
      }
    }
  } catch {
    // Ignore session lookup error for unauthenticated visitors
  }

  // 2. Fallback: SILO_ADMIN_SECRET (owner/API automation compatibility)
  const adminSecret = (process.env.SILO_ADMIN_SECRET ?? "").trim();
  if (adminSecret) {
    const hdrSecret = (request.headers.get("x-silo-admin-secret") ?? "").trim();
    if (hdrSecret && constantTimeMatch(hdrSecret, adminSecret)) {
      return {
        authenticated: true,
        authorized: true,
        userId: ownerId,
        actor: "silo-admin-header",
        viaCookie: false,
        isOwner: true,
        subscription: null,
      };
    }
    const bearer = getBearerToken(request);
    if (bearer && constantTimeMatch(bearer, adminSecret)) {
      return {
        authenticated: true,
        authorized: true,
        userId: ownerId,
        actor: "silo-admin-bearer",
        viaCookie: false,
        isOwner: true,
        subscription: null,
      };
    }
    const cookieToken =
      request.cookies.get(SILO_ADMIN_COOKIE_NAME)?.value ??
      (await cookies()).get(SILO_ADMIN_COOKIE_NAME)?.value;
    if (verifySiloAdminCookie(cookieToken, adminSecret)) {
      return {
        authenticated: true,
        authorized: true,
        userId: ownerId,
        actor: "silo-admin-pin",
        viaCookie: true,
        isOwner: true,
        subscription: null,
      };
    }
  }

  return {
    authenticated: false,
    authorized: false,
    userId: "",
    actor: "",
    viaCookie: false,
    isOwner: false,
    subscription: null,
  };
}

export async function handleGetSiloSubscription(): Promise<NextResponse> {
  const user = await currentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Moonys để xem gói Playground." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  const discordId = extractDiscordUserIdFromSession(user);
  if (!discordId) {
    return NextResponse.json(
      { error: "Tài khoản chưa liên kết Discord ID hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }
  try {
    const [subscription, walletSnap] = await Promise.all([
      getSiloSubscriptionStatus(discordId),
      getUserWalletSnapshot(discordId),
    ]);
    return NextResponse.json(
      {
        subscription,
        wallet: walletSnap.wallet,
        infinite_balance: walletSnap.infinite_balance,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handlePostSiloSubscription(request: NextRequest): Promise<NextResponse> {
  if (!checkOrigin(request)) {
    return NextResponse.json(
      { error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }
  const user = await currentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Moonys để mua gói Playground." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  const discordId = extractDiscordUserIdFromSession(user);
  if (!discordId) {
    return NextResponse.json(
      { error: "Tài khoản chưa liên kết Discord ID hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const limit = siloAuthLimiter.check(`silo_sub_buy:${discordId}`, 10, 5 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Thao tác quá nhanh. Vui lòng thử lại sau ${limit.retryAfterSeconds} giây.` },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await limitedJson(request);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu thanh toán không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const months = Math.trunc(Number(body.months ?? 1));
  try {
    const result = await purchaseSiloSubscription({
      userId: discordId,
      months,
      source: "web",
    });
    try {
      const db = await moonysDb();
      await db.collection("dashboard_audit_logs").insertOne({
        actor: user.displayName || user.username || discordId,
        action: "silo_zone.subscription.purchase",
        guild_id: null,
        target: discordId,
        months: result.months,
        cost: result.cost,
        expires_at: result.subscription.expires_at,
        created_at: new Date(),
      });
    } catch {
      // Non-fatal audit log error
    }
    return NextResponse.json(result, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 400);
  }
}

export async function handleGetSiloStatus(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Moonys." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      {
        error: "Bạn cần kích hoạt gói Playground Pass (20.000.000 MoonCoin / 30 ngày) để sử dụng.",
        code: "SUBSCRIPTION_REQUIRED",
        subscription: auth.subscription,
      },
      { status: 402, headers: NO_STORE_HEADERS },
    );
  }
  try {
    const data = await getPublicSiloZoneStatus(undefined, auth.userId);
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
  if (!auth.authenticated) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Moonys." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      {
        error: "Bạn cần kích hoạt gói Playground Pass (20.000.000 MoonCoin / 30 ngày) để sử dụng.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 402, headers: NO_STORE_HEADERS },
    );
  }
  try {
    const config = await getAdminSiloZoneConfig(undefined, auth.userId);
    return NextResponse.json(config, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handlePutSiloConfig(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Moonys." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      {
        error: "Bạn cần kích hoạt gói Playground Pass (20.000.000 MoonCoin / 30 ngày) để lưu cấu hình.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 402, headers: NO_STORE_HEADERS },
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
    const updated = await updateAdminSiloZoneConfig(body, undefined, auth.userId);
    try {
      const db = await moonysDb();
      await db.collection("dashboard_audit_logs").insertOne({
        actor: auth.actor || auth.userId || "silo-user",
        action: "silo_zone.config.update",
        guild_id: null,
        target: auth.userId,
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
      if (Buffer.byteLength(raw, "utf8") > 512 * 1024) {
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

function normalizeCfCookie(raw: string): string {
  const val = raw.trim();
  if (!val) return "";
  return val.includes("=") ? val : `cf_clearance=${val}`;
}

export async function handlePostSiloScience(request: NextRequest): Promise<NextResponse> {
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

  let body: Record<string, unknown>;
  try {
    const raw = await request.text();
    if (!raw.trim() || Buffer.byteLength(raw, "utf8") > 512 * 1024) {
      return NextResponse.json(
        { error: "Payload science không hợp lệ hoặc quá lớn." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "JSON không hợp lệ." },
        { status: 400, headers: NO_STORE_HEADERS },
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "JSON không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const db = await moonysDb();
    const targetUserId =
      typeof body.user_id === "string" && /^\d{17,20}$/.test(body.user_id.trim())
        ? body.user_id.trim()
        : getSiloOwnerId();

    const sub = await getSiloSubscriptionStatus(targetUserId, db);
    if (!sub.has_access) {
      return NextResponse.json(
        { status: 403, error: "Gói Playground của tài khoản này đã hết hạn." },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }
    await migrateLegacyDefaultDocIfNeeded(targetUserId, db);

    const cfg = await db
      .collection<{ _id: string; discord_token_enc?: string | null; cf_cookie_enc?: string | null }>(
        "silo_zone_config",
      )
      .findOne({ _id: targetUserId }, { projection: { discord_token_enc: 1, cf_cookie_enc: 1 } });

    const token = cfg?.discord_token_enc ? decryptSiloSecret(cfg.discord_token_enc) : "";
    const cookie = cfg?.cf_cookie_enc ? normalizeCfCookie(decryptSiloSecret(cfg.cf_cookie_enc)) : "";
    if (!token) {
      return NextResponse.json(
        { status: 400, error: "Chưa có Main Discord Token trong DB." },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const userAgent =
      typeof body.user_agent === "string" && body.user_agent.trim()
        ? body.user_agent.trim().slice(0, 300)
        : "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9175 Chrome/128.0.6613.186 Electron/32.2.7 Safari/537.36";
    const superProps =
      typeof body.super_properties === "string" ? body.super_properties.trim().slice(0, 2048) : "";

    const action = typeof body.action === "string" ? body.action.trim() : "science";

    if (action === "analytics_token") {
      const headers: Record<string, string> = {
        authorization: token,
        "user-agent": userAgent,
      };
      if (superProps) headers["x-super-properties"] = superProps;
      if (cookie) headers.cookie = cookie;

      const res = await fetch("https://discord.com/api/v9/users/@me?with_analytics_token=true", {
        method: "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      const retryAfter = res.headers.get("retry-after") || undefined;
      if (!res.ok) {
        return NextResponse.json(
          { status: res.status, analytics_token: "", retry_after: retryAfter },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }
      const data = (await res.json().catch(() => ({}))) as { analytics_token?: unknown };
      const atoken = typeof data.analytics_token === "string" ? data.analytics_token : "";
      return NextResponse.json(
        { status: res.status, analytics_token: atoken },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    if (action === "profile_badges") {
      const targetDiscordUserId =
        typeof body.target_discord_user_id === "string" &&
        /^\d{17,20}$/.test(body.target_discord_user_id.trim())
          ? body.target_discord_user_id.trim()
          : targetUserId;

      const headers: Record<string, string> = {
        authorization: token,
        "user-agent": userAgent,
      };
      if (superProps) headers["x-super-properties"] = superProps;
      if (cookie) headers.cookie = cookie;

      const res = await fetch(
        `https://discord.com/api/v9/users/${targetDiscordUserId}/profile?with_mutual_guilds=false&with_mutual_friends_count=false`,
        {
          method: "GET",
          headers,
          cache: "no-store",
          signal: AbortSignal.timeout(12_000),
        },
      );
      const retryAfter = res.headers.get("retry-after") || undefined;
      if (!res.ok) {
        return NextResponse.json(
          { status: res.status, badges: [], retry_after: retryAfter },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }
      const data = (await res.json().catch(() => ({}))) as { badges?: unknown };
      const rawBadges = Array.isArray(data.badges) ? data.badges : [];
      const badges = rawBadges
        .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === "object"))
        .map((b) => ({
          id: typeof b.id === "string" ? b.id.slice(0, 64) : "",
          description: typeof b.description === "string" ? b.description.slice(0, 120) : "",
          icon: typeof b.icon === "string" ? b.icon.slice(0, 64) : "",
        }))
        .filter((b) => Boolean(b.id))
        .slice(0, 30);

      return NextResponse.json(
        { status: res.status, badges },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    if (action === "external_assets") {
      const appId =
        typeof body.application_id === "string" && /^\d{17,20}$/.test(body.application_id.trim())
          ? body.application_id.trim()
          : "";
      const imageUrl =
        typeof body.image_url === "string" ? body.image_url.trim().slice(0, 1024) : "";
      if (!appId || !/^https?:\/\//i.test(imageUrl)) {
        return NextResponse.json(
          { status: 400, external_asset_path: "", error: "Thiếu application_id hoặc image_url hợp lệ." },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }

      const headers: Record<string, string> = {
        authorization: token,
        "content-type": "application/json",
        "user-agent": userAgent,
      };
      if (superProps) headers["x-super-properties"] = superProps;
      if (cookie) headers.cookie = cookie;

      const res = await fetch(`https://discord.com/api/v9/applications/${appId}/external-assets`, {
        method: "POST",
        headers,
        body: JSON.stringify({ urls: [imageUrl] }),
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      const retryAfter = res.headers.get("retry-after") || undefined;
      if (!res.ok) {
        return NextResponse.json(
          { status: res.status, external_asset_path: "", retry_after: retryAfter },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }
      const items = (await res.json().catch(() => [])) as unknown;
      const first = Array.isArray(items) && items.length > 0 && items[0] && typeof items[0] === "object"
        ? (items[0] as Record<string, unknown>)
        : null;
      const pathVal =
        first && typeof first.external_asset_path === "string" ? first.external_asset_path : "";
      return NextResponse.json(
        { status: res.status, external_asset_path: pathVal },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    if (action === "channel_info") {
      const channelId =
        typeof body.channel_id === "string" && /^\d{17,20}$/.test(body.channel_id.trim())
          ? body.channel_id.trim()
          : "";
      if (!channelId) {
        return NextResponse.json(
          { status: 400, error: "Thiếu channel_id hợp lệ." },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }
      const headers: Record<string, string> = {
        authorization: token,
        "user-agent": userAgent,
      };
      if (superProps) headers["x-super-properties"] = superProps;
      if (cookie) headers.cookie = cookie;

      const res = await fetch(`https://discord.com/api/v9/channels/${channelId}`, {
        method: "GET",
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(12_000),
      });
      const retryAfter = res.headers.get("retry-after") || undefined;
      if (!res.ok) {
        return NextResponse.json(
          { status: res.status, retry_after: retryAfter },
          { status: 200, headers: NO_STORE_HEADERS },
        );
      }
      const ch = (await res.json().catch(() => ({}))) as {
        id?: unknown;
        guild_id?: unknown;
        name?: unknown;
        type?: unknown;
      };
      return NextResponse.json(
        {
          status: res.status,
          id: typeof ch.id === "string" ? ch.id : channelId,
          guild_id: typeof ch.guild_id === "string" ? ch.guild_id : "",
          name: typeof ch.name === "string" ? ch.name.slice(0, 100) : "voice",
          type: typeof ch.type === "number" ? ch.type : -1,
        },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const analyticsToken = typeof body.analytics_token === "string" ? body.analytics_token.trim() : "";
    const events = Array.isArray(body.events) ? body.events : [];
    if (!analyticsToken || events.length === 0) {
      return NextResponse.json(
        { status: 400, error: "Thiếu analytics_token hoặc events." },
        { status: 200, headers: NO_STORE_HEADERS },
      );
    }

    const headers: Record<string, string> = {
      accept: "*/*",
      "accept-language": "en-US",
      authorization: token,
      "content-type": "application/json",
      origin: "https://discord.com",
      referer: "https://discord.com/channels/@me",
      "user-agent": userAgent,
      "x-debug-options": "bugReporterEnabled",
      "x-discord-locale": "en-US",
      "x-discord-timezone": "UTC",
    };
    if (superProps) headers["x-super-properties"] = superProps;
    if (cookie) headers.cookie = cookie;

    let res = await fetch("https://discord.com/api/v9/science", {
      method: "POST",
      headers,
      body: JSON.stringify({ token: analyticsToken, events }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 403 && headers.cookie) {
      const retryHeaders = { ...headers };
      delete retryHeaders.cookie;
      res = await fetch("https://discord.com/api/v9/science", {
        method: "POST",
        headers: retryHeaders,
        body: JSON.stringify({ token: analyticsToken, events }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
    }
    const retryAfter = res.headers.get("retry-after") || undefined;
    return NextResponse.json(
      { status: res.status, retry_after: retryAfter },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    return failure(err, 500);
  }
}

const SILO_MEDIA_COLLECTION = "silo_zone_media";
const MAX_SILO_MEDIA_BYTES = Math.floor(3.5 * 1024 * 1024);

type SiloMediaDoc = {
  _id: string;
  ext: string;
  content_type: string;
  data: Binary;
  size: number;
  created_at: Date;
};

function detectImageFormat(buf: Buffer): { ext: string; contentType: string } | null {
  if (buf.length < 12) return null;
  // GIF87a or GIF89a
  if (
    buf[0] === 0x47 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) &&
    buf[5] === 0x61
  ) {
    return { ext: "gif", contentType: "image/gif" };
  }
  // PNG
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: "png", contentType: "image/png" };
  }
  // JPEG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", contentType: "image/jpeg" };
  }
  // WebP (RIFF....WEBP)
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: "webp", contentType: "image/webp" };
  }
  return null;
}

export async function handlePostSiloUpload(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json(
      { error: "Vui lòng đăng nhập Moonys." },
      { status: 401, headers: NO_STORE_HEADERS },
    );
  }
  if (!auth.authorized) {
    return NextResponse.json(
      {
        error: "Bạn cần kích hoạt gói Playground Pass (20.000.000 MoonCoin / 30 ngày) để tải ảnh lên.",
        code: "SUBSCRIPTION_REQUIRED",
      },
      { status: 402, headers: NO_STORE_HEADERS },
    );
  }
  if (auth.viaCookie && !checkOrigin(request)) {
    return NextResponse.json(
      { error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Dữ liệu tải lên không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Vui lòng chọn tệp ảnh hoặc GIF để tải lên." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (file.size <= 0 || file.size > MAX_SILO_MEDIA_BYTES) {
    return NextResponse.json(
      { error: "Kích thước tệp ảnh/GIF tối đa 3.5 MB." },
      { status: 413, headers: NO_STORE_HEADERS },
    );
  }

  const buf = Buffer.from(await file.arrayBuffer());
  const detected = detectImageFormat(buf);
  if (!detected) {
    return NextResponse.json(
      { error: "Chỉ hỗ trợ định dạng GIF, PNG, JPG hoặc WebP." },
      { status: 415, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const id = randomBytes(10).toString("hex");
    const db = await moonysDb();
    await db.collection<SiloMediaDoc>(SILO_MEDIA_COLLECTION).insertOne({
      _id: id,
      ext: detected.ext,
      content_type: detected.contentType,
      data: new Binary(buf),
      size: buf.length,
      created_at: new Date(),
    });

    const rawOrigin = (
      process.env.DASHBOARD_PUBLIC_ORIGIN?.trim() || request.nextUrl.origin
    )
      .replace(/\/+$/, "")
      .replace(/^https:\/\/siloneedsleep\.xyz$/i, "https://www.siloneedsleep.xyz");
    const publicUrl = `${rawOrigin}/api/silo-zone/media/${id}.${detected.ext}`;

    return NextResponse.json(
      {
        ok: true,
        url: publicUrl,
        content_type: detected.contentType,
        size: buf.length,
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handleGetSiloMedia(fileParam: string): Promise<NextResponse> {
  const match = /^([0-9a-f]{16,32})\.(gif|png|jpg|webp)$/i.exec((fileParam || "").trim());
  if (!match) {
    return NextResponse.json({ error: "Không tìm thấy tệp." }, { status: 404 });
  }
  const id = match[1].toLowerCase();
  try {
    const db = await moonysDb();
    const doc = await db
      .collection<SiloMediaDoc>(SILO_MEDIA_COLLECTION)
      .findOne({ _id: id });
    if (!doc || !doc.data) {
      return NextResponse.json({ error: "Không tìm thấy tệp." }, { status: 404 });
    }
    const bytes =
      doc.data instanceof Binary
        ? doc.data.buffer
        : Buffer.from(doc.data as unknown as Uint8Array);
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": doc.content_type || "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    return failure(err, 500);
  }
}

const SILO_QR_COLLECTION = "silo_qr_sessions";

type SiloQrSessionDoc = {
  _id: string;
  user_id: string;
  slot: number;
  status: "pending" | "ready" | "scanned" | "completed" | "failed" | "cancelled" | "expired";
  qr_url?: string | null;
  scanned_user?: {
    id: string;
    username: string;
    avatar_url: string | null;
  } | null;
  error?: string | null;
  created_at: Date;
  expires_at: Date;
  updated_at: Date;
};

export async function handlePostSiloQr(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authenticated) {
    return NextResponse.json({ error: "Vui lòng đăng nhập Moonys." }, { status: 401, headers: NO_STORE_HEADERS });
  }
  if (!auth.authorized) {
    return NextResponse.json(
      { error: "Cần kích hoạt Playground Pass để dùng tính năng này." },
      { status: 402, headers: NO_STORE_HEADERS },
    );
  }
  if (auth.viaCookie && !checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403, headers: NO_STORE_HEADERS });
  }

  let body: Record<string, unknown> = {};
  try {
    const parsed = await limitedJson(request);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      body = parsed as Record<string, unknown>;
    }
  } catch {
    return NextResponse.json({ error: "Dữ liệu không hợp lệ." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const slot = Math.trunc(Number(body.slot ?? 0));
  if (slot !== 0 && slot !== 1) {
    return NextResponse.json({ error: "Slot acc phụ phải là 0 hoặc 1." }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const userId = auth.userId || getSiloOwnerId();
  const limit = siloAuthLimiter.check(`silo_qr:${userId}`, 12, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Thao tác quá nhanh, thử lại sau ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const db = await moonysDb();
    const col = db.collection<SiloQrSessionDoc>(SILO_QR_COLLECTION);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 150_000);
    const sessionId = randomBytes(16).toString("hex");

    // Hủy các phiên QR cũ chưa xong của cùng user + slot
    await col.updateMany(
      { user_id: userId, slot, status: { $in: ["pending", "ready", "scanned"] } },
      { $set: { status: "cancelled", updated_at: now } },
    );

    await col.insertOne({
      _id: sessionId,
      user_id: userId,
      slot,
      status: "pending",
      qr_url: null,
      scanned_user: null,
      error: null,
      created_at: now,
      expires_at: expiresAt,
      updated_at: now,
    });

    return NextResponse.json(
      {
        session_id: sessionId,
        slot,
        status: "pending",
        expires_at: expiresAt.toISOString(),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handleGetSiloQr(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authenticated || !auth.authorized) {
    return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const sessionId = (request.nextUrl.searchParams.get("session_id") || "").trim();
  if (!/^[0-9a-f]{16,64}$/i.test(sessionId)) {
    return NextResponse.json({ error: "session_id không hợp lệ." }, { status: 400, headers: NO_STORE_HEADERS });
  }
  const userId = auth.userId || getSiloOwnerId();

  try {
    const db = await moonysDb();
    const doc = await db
      .collection<SiloQrSessionDoc>(SILO_QR_COLLECTION)
      .findOne({ _id: sessionId, user_id: userId });
    if (!doc) {
      return NextResponse.json({ error: "Không tìm thấy phiên QR." }, { status: 404, headers: NO_STORE_HEADERS });
    }
    const now = Date.now();
    let effectiveStatus = doc.status;
    if (
      (effectiveStatus === "pending" || effectiveStatus === "ready" || effectiveStatus === "scanned") &&
      doc.expires_at.getTime() < now
    ) {
      effectiveStatus = "expired";
    }
    return NextResponse.json(
      {
        session_id: doc._id,
        slot: doc.slot,
        status: effectiveStatus,
        qr_url: doc.qr_url ?? null,
        scanned_user: doc.scanned_user ?? null,
        error: doc.error ?? null,
        expires_at: doc.expires_at.toISOString(),
      },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch (err) {
    return failure(err, 500);
  }
}

export async function handleDeleteSiloQr(request: NextRequest): Promise<NextResponse> {
  const auth = await checkSiloAdminAuth(request);
  if (!auth.authenticated || !auth.authorized) {
    return NextResponse.json({ error: "Không có quyền truy cập." }, { status: 401, headers: NO_STORE_HEADERS });
  }
  const sessionId = (request.nextUrl.searchParams.get("session_id") || "").trim();
  if (!/^[0-9a-f]{16,64}$/i.test(sessionId)) {
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
  }
  const userId = auth.userId || getSiloOwnerId();
  try {
    const db = await moonysDb();
    await db
      .collection<SiloQrSessionDoc>(SILO_QR_COLLECTION)
      .updateOne(
        { _id: sessionId, user_id: userId, status: { $in: ["pending", "ready", "scanned"] } },
        { $set: { status: "cancelled", updated_at: new Date() } },
      );
    return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
  } catch (err) {
    return failure(err, 500);
  }
}
