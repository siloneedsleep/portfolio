import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export type ProfileTarget = "silo" | "yui";
export type AdminRole = "owner" | "partner";

export interface SessionUser {
  id: string;
  username: string;
  globalName: string;
  avatarUrl: string;
  role: AdminRole;
  allowedTargets: ProfileTarget[];
  iat: number;
  exp: number;
}

export const SESSION_COOKIE = "bio_admin_session";
export const OAUTH_STATE_COOKIE = "bio_oauth_state";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

const ALLOWLIST: Record<string, { role: AdminRole; allowedTargets: ProfileTarget[] }> = {
  "914831312295165982": { role: "owner", allowedTargets: ["silo", "yui"] },
  "1300024791075393596": { role: "partner", allowedTargets: ["yui"] },
};

export function getAllowedPermissions(discordId: string) {
  return ALLOWLIST[discordId] ?? null;
}

export function getPublicOrigin(request: Request): string {
  const configured = (process.env.ADMIN_PUBLIC_ORIGIN ?? "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  const url = new URL(request.url);
  return `${url.protocol}//${url.host}`;
}

function getSessionSecret(): string {
  const secret = (process.env.SESSION_SECRET ?? "").trim();
  if (secret.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters.");
  }
  return secret;
}

function toBase64Url(input: Buffer | string): string {
  const buf = typeof input === "string" ? Buffer.from(input, "utf8") : input;
  return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  return Buffer.from(padded, "base64");
}

function signPayload(encodedPayload: string, secret: string): string {
  return toBase64Url(createHmac("sha256", secret).update(encodedPayload).digest());
}

export function createSessionToken(
  user: Omit<SessionUser, "iat" | "exp">,
): string {
  const secret = getSessionSecret();
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionUser = {
    ...user,
    iat: now,
    exp: now + SESSION_TTL_SECONDS,
  };
  const encoded = toBase64Url(JSON.stringify(payload));
  const sig = signPayload(encoded, secret);
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | null | undefined): SessionUser | null {
  if (!token || token.length > 4096) return null;
  const secret = (process.env.SESSION_SECRET ?? "").trim();
  if (secret.length < 32) return null;

  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = signPayload(encoded, secret);
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(fromBase64Url(encoded).toString("utf8")) as SessionUser;
    const now = Math.floor(Date.now() / 1000);
    if (!parsed.id || !parsed.exp || parsed.exp <= now) return null;
    const perms = getAllowedPermissions(parsed.id);
    if (!perms) return null;
    return {
      ...parsed,
      role: perms.role,
      allowedTargets: perms.allowedTargets,
    };
  } catch {
    return null;
  }
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.get("cookie") ?? "";
  const out: Record<string, string> = {};
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

export function getSessionFromRequest(request: Request): SessionUser | null {
  const cookies = parseCookies(request);
  return verifySessionToken(cookies[SESSION_COOKIE]);
}

export function buildCookie(
  name: string,
  value: string,
  maxAgeSeconds: number,
  isHttps: boolean,
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttps) parts.push("Secure");
  return parts.join("; ");
}

export function randomState(): string {
  return toBase64Url(randomBytes(24));
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
