import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);
const MOONYS_PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/auth/me",
  "/api/auth/activity-token",
  "/api/auth/discord",
  "/api/auth/discord/activity",
  "/api/auth/discord/login",
  "/api/auth/discord/callback",
  "/api/avatar-proxy",
  "/api/health",
  "/api/leaderboard",
]);
const VALID_ROLES = new Set([
  "owner",
  "staff",
  "OWNER_BOT",
  "OWNER_SERVER",
  "BOT_ADMIN",
  "EVENT_MANAGER",
  "TESTER",
  "MEMBER",
]);
const ADMIN_ROLES = new Set([
  "owner",
  "staff",
  "OWNER_BOT",
  "OWNER_SERVER",
  "BOT_ADMIN",
  "EVENT_MANAGER",
]);
const MAX_SESSION_SECONDS = 7 * 86400;

function decodeBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function verifyMoonysSessionEdge(
  token: string,
  secret: string,
): Promise<{ valid: false } | { valid: true; role: string }> {
  if (!secret || new TextEncoder().encode(secret).length < 32) return { valid: false };
  const parts = token.split(".");
  if (
    parts.length !== 2 ||
    token.length > 4096 ||
    !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
    !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
  ) {
    return { valid: false };
  }
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const sigBytes = decodeBase64Url(parts[1]);
    const dataBytes = new TextEncoder().encode(parts[0]);
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      dataBytes.buffer as ArrayBuffer,
    );
    if (!valid) return { valid: false };
    const payloadJson = new TextDecoder().decode(decodeBase64Url(parts[0]));
    const session = JSON.parse(payloadJson) as Record<string, unknown>;
    const now = Math.floor(Date.now() / 1000);
    const role = typeof session.role === "string" ? session.role : "";
    const ok =
      typeof session.uid === "string" &&
      session.uid.length > 0 &&
      typeof session.username === "string" &&
      session.username.length > 0 &&
      VALID_ROLES.has(role) &&
      typeof session.iat === "number" &&
      Number.isSafeInteger(session.iat) &&
      typeof session.exp === "number" &&
      Number.isSafeInteger(session.exp) &&
      session.iat <= now &&
      session.exp > now &&
      session.exp > session.iat &&
      session.exp - session.iat <= MAX_SESSION_SECONDS;
    return ok ? { valid: true, role } : { valid: false };
  } catch {
    return { valid: false };
  }
}

function buildCsp(
  nonce: string,
  isDev: boolean,
  isHttps: boolean,
  isMoonys: boolean,
): string {
  const scriptSrc = isMoonys
    ? `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} https://discord.com https://*.discordsays.com`
    : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`;

  const directives = [
    "default-src 'self'",
    scriptSrc,
    "style-src 'self' 'unsafe-inline'",
    isMoonys ? "img-src 'self' data: blob: https:" : "img-src 'self' data: https:",
    "font-src 'self' data:",
    isMoonys
      ? "connect-src 'self' https://discord.com https://*.discord.com https://*.discordsays.com wss://*.discord.gg wss://*.discordsays.com"
      : "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    isMoonys
      ? "frame-ancestors 'self' https://discord.com https://*.discordsays.com"
      : "frame-ancestors 'none'",
    isMoonys ? "form-action 'self' https://discord.com" : "form-action 'self'",
  ];

  if (isHttps) {
    directives.push("upgrade-insecure-requests");
  }

  return directives.join("; ");
}

function isPublicMoonysSubpath(subPath: string): boolean {
  if (MOONYS_PUBLIC_PATHS.has(subPath)) return true;
  if (subPath.startsWith("/api/silo-zone/")) return true;
  if (subPath === "/u" || subPath.startsWith("/u/")) return true;
  if (subPath.startsWith("/api/u/")) return true;
  if (subPath.startsWith("/api/public/")) return true;
  return false;
}

function isAdminOnlySubpath(subPath: string): boolean {
  return (
    subPath === "/admin" ||
    subPath.startsWith("/admin/") ||
    subPath.startsWith("/api/admin/") ||
    subPath.startsWith("/api/dashboard/")
  );
}

function detectDiscordActivityRequest(request: NextRequest): boolean {
  const sp = request.nextUrl.searchParams;
  if (sp.has("frame_id") || sp.has("instance_id") || sp.get("activity") === "1") {
    return true;
  }
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || "";
  const origin = request.headers.get("origin") || "";
  const referer = request.headers.get("referer") || "";
  const activityHeader = request.headers.get("x-moonys-activity") || "";
  if (activityHeader === "1") return true;
  return (
    /\.discordsays\.com$/i.test(host) ||
    /discordsays\.com/i.test(origin) ||
    /discordsays\.com/i.test(referer)
  );
}

function extractRequestSessionToken(request: NextRequest): string | null {
  const cookieVal = request.cookies.get("moonys_session")?.value;
  if (cookieVal) return cookieVal;
  const authHeader = request.headers.get("authorization") || "";
  if (authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const queryToken = request.nextUrl.searchParams.get("_ms");
  if (queryToken) return queryToken.trim();
  return null;
}

export default async function middleware(request: NextRequest) {
  const rawPathname = request.nextUrl.pathname;

  // Allow proxied Next.js static assets (`/moonys/_next/...`) straight through cleanly
  if (rawPathname.startsWith("/moonys/_next/")) {
    const res = NextResponse.next();
    res.headers.delete("X-Frame-Options");
    return res;
  }

  // Collapse double `/moonys/moonys` prefix when Discord Activity maps `/` -> `/moonys`
  const pathname =
    rawPathname === "/moonys/moonys"
      ? "/moonys"
      : rawPathname.startsWith("/moonys/moonys/")
        ? rawPathname.slice(7)
        : rawPathname;

  const isActivityReq = detectDiscordActivityRequest(request);
  const isRootActivityEntry =
    isActivityReq && (pathname === "/" || pathname === "/vi" || pathname === "/en");

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  const isMoonys =
    isRootActivityEntry || pathname === "/moonys" || pathname.startsWith("/moonys/");
  const cspHeader = buildCsp(nonce, isDev, isHttps, isMoonys);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", cspHeader);
  if (isActivityReq) {
    requestHeaders.set("x-moonys-activity", "1");
  }
  const fallbackToken = extractRequestSessionToken(request);
  if (fallbackToken) {
    requestHeaders.set("x-moonys-session", fallbackToken);
  }

  // If Discord Activity maps `/` -> `siloneedsleep.xyz` (root), rewrite `/?frame_id=...` straight to `/moonys`
  if (isRootActivityEntry) {
    const targetUrl = request.nextUrl.clone();
    targetUrl.pathname = "/moonys";
    const rewritten = NextResponse.rewrite(targetUrl, {
      request: { headers: requestHeaders },
    });
    rewritten.headers.set("Content-Security-Policy", cspHeader);
    rewritten.headers.delete("X-Frame-Options");
    return rewritten;
  }

  if (isMoonys) {
    const subPath = pathname === "/moonys" ? "/" : pathname.slice(7);
    const isActivityFrame = !subPath.startsWith("/api/") && isActivityReq;

    if (!isPublicMoonysSubpath(subPath)) {
      const secret = process.env.DASHBOARD_SESSION_SECRET ?? "";
      const verified = fallbackToken
        ? await verifyMoonysSessionEdge(fallbackToken, secret)
        : { valid: false as const };

      if (!verified.valid) {
        if (subPath.startsWith("/api/")) {
          const denied = NextResponse.json(
            { error: "Vui lòng đăng nhập." },
            { status: 401 },
          );
          denied.headers.set("Content-Security-Policy", cspHeader);
          denied.headers.delete("X-Frame-Options");
          return denied;
        }
        // NEVER redirect an embedded Discord Activity iframe to /moonys/login or external OAuth!
        if (!isActivityFrame) {
          const redir = NextResponse.redirect(new URL("/moonys/login", request.url));
          redir.headers.set("Content-Security-Policy", cspHeader);
          redir.headers.delete("X-Frame-Options");
          return redir;
        }
      } else if (isAdminOnlySubpath(subPath) && !ADMIN_ROLES.has(verified.role)) {
        if (subPath.startsWith("/api/")) {
          const forbidden = NextResponse.json(
            { error: "Bạn không có quyền truy cập khu vực quản trị." },
            { status: 403 },
          );
          forbidden.headers.set("Content-Security-Policy", cspHeader);
          forbidden.headers.delete("X-Frame-Options");
          return forbidden;
        }
        const redirHome = NextResponse.redirect(
          new URL("/moonys?denied=admin", request.url),
        );
        redirHome.headers.set("Content-Security-Policy", cspHeader);
        redirHome.headers.delete("X-Frame-Options");
        return redirHome;
      }
    }

    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", cspHeader);
    response.headers.delete("X-Frame-Options");
    return response;
  }

  if (pathname === "/gift-for-yui" || pathname.startsWith("/gift-for-yui/")) {
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", cspHeader);
    response.headers.set("X-Frame-Options", "DENY");
    return response;
  }

  const modifiedRequest = new NextRequest(request.url, {
    headers: requestHeaders,
  });

  const response = handleI18nRouting(modifiedRequest);
  response.headers.set("Content-Security-Policy", cspHeader);
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  response.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|_vercel|secret|.*\\..*).*)"],
};
