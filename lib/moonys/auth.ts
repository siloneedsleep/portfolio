import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";

const scrypt = promisify(scryptCallback);
const MAX_SESSION_SECONDS = 7 * 86400;

export type SessionRole =
  | "owner"
  | "staff"
  | "OWNER_BOT"
  | "OWNER_SERVER"
  | "BOT_ADMIN"
  | "EVENT_MANAGER"
  | "TESTER"
  | "MEMBER";

const VALID_ROLES = new Set<string>([
  "owner",
  "staff",
  "OWNER_BOT",
  "OWNER_SERVER",
  "BOT_ADMIN",
  "EVENT_MANAGER",
  "TESTER",
  "MEMBER",
]);

export type Session = {
  uid: string;
  username: string;
  role: SessionRole;
  iat: number;
  exp: number;
  sid?: string;
  discordId?: string;
  displayName?: string;
  avatar?: string | null;
  authMode?: "discord_activity" | "discord_web" | "legacy_admin";
};

export async function hashPassword(password: string): Promise<string> {
  if (password.length < 12 || Buffer.byteLength(password, "utf8") > 1024) {
    throw new RangeError("Mật khẩu phải có ít nhất 12 ký tự.");
  }
  const salt = randomBytes(16);
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (Buffer.byteLength(password, "utf8") > 1024) return false;
  const match = /^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/.exec(stored);
  if (!match) return false;
  const expected = Buffer.from(match[2], "hex");
  const actual = (await scrypt(password, Buffer.from(match[1], "hex"), 64)) as Buffer;
  return timingSafeEqual(actual, expected);
}

function secretBytes(secret: string): Buffer {
  const result = Buffer.from(secret, "utf8");
  if (result.length < 32) throw new Error("DASHBOARD_SESSION_SECRET phải có ít nhất 32 byte");
  return result;
}

export function signSession(session: Session, secret: string): string {
  const payload = Buffer.from(JSON.stringify(session)).toString("base64url");
  const signature = createHmac("sha256", secretBytes(secret))
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySession(
  token: string,
  secret: string,
  now = Math.floor(Date.now() / 1000),
): Session | null {
  const key = secretBytes(secret);
  const parts = token.split(".");
  if (
    parts.length !== 2 ||
    token.length > 4096 ||
    !/^[A-Za-z0-9_-]+$/.test(parts[0]) ||
    !/^[A-Za-z0-9_-]{43}$/.test(parts[1])
  ) {
    return null;
  }
  const actual = Buffer.from(parts[1], "base64url");
  const expected = createHmac("sha256", key).update(parts[0]).digest();
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  try {
    const value: unknown = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (!value || typeof value !== "object") return null;
    const session = value as Partial<Session>;
    if (
      typeof session.uid !== "string" ||
      !session.uid ||
      typeof session.username !== "string" ||
      !session.username ||
      typeof session.role !== "string" ||
      !VALID_ROLES.has(session.role) ||
      !Number.isSafeInteger(session.iat) ||
      !Number.isSafeInteger(session.exp) ||
      session.iat! > now ||
      session.exp! <= now ||
      session.exp! <= session.iat! ||
      session.exp! - session.iat! > MAX_SESSION_SECONDS
    ) {
      return null;
    }
    return session as Session;
  } catch {
    return null;
  }
}

export async function createOAuthStateToken(
  secret: string,
  nonce = randomBytes(16).toString("hex"),
): Promise<string> {
  const key = new TextEncoder().encode(secretBytes(secret).toString("utf8"));
  return new SignJWT({ nonce, purpose: "moonys_discord_oauth" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(key);
}

export async function verifyOAuthStateToken(
  queryState: string | null | undefined,
  cookieState: string | null | undefined,
  secret: string,
): Promise<boolean> {
  if (!queryState || !cookieState || queryState !== cookieState) return false;
  try {
    const key = new TextEncoder().encode(secretBytes(secret).toString("utf8"));
    const { payload } = await jwtVerify(queryState, key, { algorithms: ["HS256"] });
    return (
      payload.purpose === "moonys_discord_oauth" &&
      typeof payload.nonce === "string" &&
      payload.nonce.length >= 16
    );
  } catch {
    return false;
  }
}
