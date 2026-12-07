import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { routing } from "./i18n/routing";

const handleI18nRouting = createMiddleware(routing);
const MOONYS_PUBLIC_PATHS = new Set([
  "/login",
  "/api/auth/login",
  "/api/auth/me",
  "/api/auth/discord",
  "/api/auth/discord/callback",
  "/api/health",
]);
const MAX_SESSION_SECONDS = 7 * 86400;

function decodeBase64Url(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function verifyMoonysSessionEdge(token: string, secret: string): Promise<boolean> {
  if (!secret || new TextEncoder().encode(secret).length < 32) return false;
  const parts = token.split(".");
  if (parts.length !== 2 || token.length > 4096 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]{43}$/.test(parts[1])) {
    return false;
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
    if (!valid) return false;
    const payloadJson = new TextDecoder().decode(decodeBase64Url(parts[0]));
    const session = JSON.parse(payloadJson) as Record<string, unknown>;
    const now = Math.floor(Date.now() / 1000);
    return (
      typeof session.uid === "string" &&
      session.uid.length > 0 &&
      typeof session.username === "string" &&
      session.username.length > 0 &&
      (session.role === "owner" || session.role === "staff") &&
      typeof session.iat === "number" &&
      Number.isSafeInteger(session.iat) &&
      typeof session.exp === "number" &&
      Number.isSafeInteger(session.exp) &&
      session.iat <= now &&
      session.exp > now &&
      session.exp > session.iat &&
      session.exp - session.iat <= MAX_SESSION_SECONDS
    );
  } catch {
    return false;
  }
}

function buildCsp(
  nonce: string,
  isDev: boolean,
  isHttps: boolean,
  isMoonys: boolean,
): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    isMoonys ? "img-src 'self' data: blob: https:" : "img-src 'self' data: https:",
    "font-src 'self' data:",
    isMoonys
      ? "connect-src 'self' https://discord.com https://*.discord.com https://*.discordsays.com"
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

export default async function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const isHttps =
    request.nextUrl.protocol === "https:" ||
    request.headers.get("x-forwarded-proto") === "https";
  const pathname = request.nextUrl.pathname;
  const isMoonys = pathname === "/moonys" || pathname.startsWith("/moonys/");
  const cspHeader = buildCsp(nonce, isDev, isHttps, isMoonys);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", cspHeader);

  if (isMoonys) {
    const subPath = pathname === "/moonys" ? "/" : pathname.slice(7);
    if (!MOONYS_PUBLIC_PATHS.has(subPath)) {
      const token = request.cookies.get("moonys_session")?.value;
      const secret = process.env.DASHBOARD_SESSION_SECRET ?? "";
      const authenticated = token ? await verifyMoonysSessionEdge(token, secret) : false;
      if (!authenticated) {
        if (subPath.startsWith("/api/")) {
          const denied = NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
          denied.headers.set("Content-Security-Policy", cspHeader);
          denied.headers.delete("X-Frame-Options");
          return denied;
        }
        const redir = NextResponse.redirect(new URL("/moonys/login", request.url));
        redir.headers.set("Content-Security-Policy", cspHeader);
        redir.headers.delete("X-Frame-Options");
        return redir;
      }
    }
    const response = NextResponse.next({ request: { headers: requestHeaders } });
    response.headers.set("Content-Security-Policy", cspHeader);
    response.headers.delete("X-Frame-Options");
    return response;
  }

  const modifiedRequest = new NextRequest(request.url, {
    headers: requestHeaders,
  });

  const response = handleI18nRouting(modifiedRequest);
  response.headers.set("Content-Security-Policy", cspHeader);
  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|_vercel|secret|.*\\..*).*)"],
};
