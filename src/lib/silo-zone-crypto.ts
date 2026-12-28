import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SILO_AAD = Buffer.from("silo_zone_v1", "utf8");
export const SILO_ADMIN_COOKIE_NAME = "silo_zone_admin";
export const SILO_HEARTBEAT_TIMEOUT_MS = 45_000;

export const SILO_STREAM_TIERS = [
  { tier: 1, name: "Newcomer", hours: 1 },
  { tier: 2, name: "Fledgling", hours: 5 },
  { tier: 3, name: "Breakout", hours: 20 },
  { tier: 4, name: "Standout", hours: 75 },
  { tier: 5, name: "Trendsetter", hours: 150 },
  { tier: 6, name: "Headliner", hours: 300 },
  { tier: 7, name: "Star", hours: 500 },
  { tier: 8, name: "Sensation", hours: 1000 },
  { tier: 9, name: "Visionary", hours: 2000 },
  { tier: 10, name: "Phenomenon", hours: 5000 },
] as const;

export const SILO_GAME_TIERS = [
  { tier: 1, name: "Giải Trí", hours: 1 },
  { tier: 2, name: "Giải trí", hours: 5 },
  { tier: 3, name: "Gắn bó", hours: 20 },
  { tier: 4, name: "Tâm huyết", hours: 75 },
  { tier: 5, name: "Chuyên nghiệp", hours: 150 },
  { tier: 6, name: "Kỳ cựu", hours: 300 },
  { tier: 7, name: "Bậc thầy", hours: 500 },
  { tier: 8, name: "Huyền thoại", hours: 1000 },
  { tier: 9, name: "Thần thoại", hours: 2000 },
  { tier: 10, name: "Bất diệt", hours: 5000 },
] as const;

export type SiloStreamTierProgress = {
  totalHours: number;
  currentTier: { tier: number; name: string; hours: number } | null;
  nextTier: { tier: number; name: string; hours: number } | null;
  progressPercent: number;
  hoursRemaining: number;
  tiers: Array<{
    tier: number;
    name: string;
    hours: number;
    unlocked: boolean;
  }>;
};

export function deriveSiloAesKey(rawKey: string): Buffer {
  const cleaned = String(rawKey ?? "").trim();
  if (!cleaned) {
    throw new Error("SILO_ENCRYPTION_KEY chưa được cấu hình trên máy chủ.");
  }
  if (/^[0-9a-fA-F]{64}$/.test(cleaned)) {
    return Buffer.from(cleaned, "hex");
  }
  return createHash("sha256").update(cleaned, "utf8").digest();
}

export function encryptSiloSecret(
  plaintext: string,
  rawKey = process.env.SILO_ENCRYPTION_KEY ?? "",
): string {
  const key = deriveSiloAesKey(rawKey);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(SILO_AAD);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const payload = Buffer.concat([encrypted, authTag]);
  return `v1:${iv.toString("hex")}:${payload.toString("hex")}`;
}

export function decryptSiloSecret(
  encoded: string,
  rawKey = process.env.SILO_ENCRYPTION_KEY ?? "",
): string {
  const trimmed = String(encoded ?? "").trim();
  const parts = trimmed.split(":");
  if (parts.length !== 3 || parts[0] !== "v1") {
    throw new Error("Định dạng bản mã Silo Zone không hợp lệ.");
  }
  const [, ivHex, payloadHex] = parts;
  if (!/^[0-9a-fA-F]{24}$/.test(ivHex)) {
    throw new Error("IV bản mã Silo Zone không hợp lệ.");
  }
  if (!/^[0-9a-fA-F]+$/.test(payloadHex) || payloadHex.length % 2 !== 0) {
    throw new Error("Payload bản mã Silo Zone không hợp lệ.");
  }
  const payload = Buffer.from(payloadHex, "hex");
  if (payload.length < 16) {
    throw new Error("Bản mã Silo Zone bị thiếu authentication tag.");
  }
  const key = deriveSiloAesKey(rawKey);
  const iv = Buffer.from(ivHex, "hex");
  const ciphertext = payload.subarray(0, payload.length - 16);
  const authTag = payload.subarray(payload.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAAD(SILO_AAD);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString("utf8");
}

export function constantTimeMatch(input: string, expected: string): boolean {
  if (!input || !expected) return false;
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

function adminCookieSigningKey(adminSecret: string): Buffer {
  return createHash("sha256").update(`silo_zone_admin_cookie:${adminSecret}`, "utf8").digest();
}

export function signSiloAdminCookie(
  adminSecret: string,
  nowSec = Math.floor(Date.now() / 1000),
  ttlSec = 7 * 86400,
): string {
  if (!adminSecret) {
    throw new Error("SILO_ADMIN_SECRET chưa được cấu hình.");
  }
  const payloadObj = {
    purpose: "silo_zone_admin",
    iat: Math.floor(nowSec),
    exp: Math.floor(nowSec + ttlSec),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), "utf8").toString("base64url");
  const sigB64 = createHmac("sha256", adminCookieSigningKey(adminSecret))
    .update(payloadB64)
    .digest("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function verifySiloAdminCookie(
  cookieVal: string | undefined | null,
  adminSecret: string | undefined | null,
  nowSec = Math.floor(Date.now() / 1000),
): boolean {
  if (!cookieVal || !adminSecret) return false;
  const parts = cookieVal.split(".");
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!/^[A-Za-z0-9_-]+$/.test(payloadB64) || !/^[A-Za-z0-9_-]+$/.test(sigB64)) {
    return false;
  }
  const expectedSig = createHmac("sha256", adminCookieSigningKey(adminSecret))
    .update(payloadB64)
    .digest();
  const actualSig = Buffer.from(sigB64, "base64url");
  if (expectedSig.length !== actualSig.length || !timingSafeEqual(expectedSig, actualSig)) {
    return false;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      purpose?: unknown;
      iat?: unknown;
      exp?: unknown;
    };
    return (
      parsed.purpose === "silo_zone_admin" &&
      typeof parsed.iat === "number" &&
      Number.isSafeInteger(parsed.iat) &&
      typeof parsed.exp === "number" &&
      Number.isSafeInteger(parsed.exp) &&
      parsed.iat <= nowSec + 60 &&
      parsed.exp > nowSec &&
      parsed.exp > parsed.iat &&
      parsed.exp - parsed.iat <= 8 * 86400
    );
  } catch {
    return false;
  }
}

function computeTierProgressFromList(
  totalHoursRaw: number,
  tierList: ReadonlyArray<{ readonly tier: number; readonly name: string; readonly hours: number }>,
): SiloStreamTierProgress {
  const totalHours = Number.isFinite(totalHoursRaw) && totalHoursRaw > 0 ? totalHoursRaw : 0;
  const tiers = tierList.map((t) => ({
    ...t,
    unlocked: totalHours >= t.hours,
  }));

  let currentTier: { tier: number; name: string; hours: number } | null = null;
  let nextTier: { tier: number; name: string; hours: number } | null = null;

  for (const t of tierList) {
    if (totalHours >= t.hours) {
      currentTier = { ...t };
    } else {
      nextTier = { ...t };
      break;
    }
  }

  if (!nextTier) {
    return {
      totalHours,
      currentTier,
      nextTier: null,
      progressPercent: 100,
      hoursRemaining: 0,
      tiers,
    };
  }

  const prevHours = currentTier ? currentTier.hours : 0;
  const span = Math.max(0.0001, nextTier.hours - prevHours);
  const progressPercent = Math.max(0, Math.min(100, ((totalHours - prevHours) / span) * 100));
  const hoursRemaining = Math.max(0, nextTier.hours - totalHours);

  return {
    totalHours,
    currentTier,
    nextTier,
    progressPercent: Math.round(progressPercent * 10) / 10,
    hoursRemaining: Math.round(hoursRemaining * 100) / 100,
    tiers,
  };
}

export function computeStreamTierProgress(totalHoursRaw: number): SiloStreamTierProgress {
  return computeTierProgressFromList(totalHoursRaw, SILO_STREAM_TIERS);
}

export function computeGameTierProgress(totalHoursRaw: number): SiloStreamTierProgress {
  return computeTierProgressFromList(totalHoursRaw, SILO_GAME_TIERS);
}

export function extractDiscordSnowflake(raw: string): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  const urlMatch = trimmed.match(/channels\/(?:\d+|@me)\/(\d{17,20})/);
  if (urlMatch?.[1]) return urlMatch[1];
  const all = trimmed.match(/\d{17,20}/g);
  if (all && all.length > 0) return all[all.length - 1];
  return trimmed;
}

export function resolvePresenceImagePreviewUrl(
  raw: string | null | undefined,
  appId?: string | null,
): string | null {
  const val = String(raw ?? "").trim();
  if (!val) return null;
  if (/^https:\/\//i.test(val) || /^http:\/\//i.test(val)) {
    return val;
  }
  if (val.startsWith("mp:attachments/")) {
    return `https://media.discordapp.net/attachments/${val.slice("mp:attachments/".length)}`;
  }
  if (val.startsWith("mp:external/")) {
    return `https://media.discordapp.net/external/${val.slice("mp:external/".length)}`;
  }
  if (appId && /^\d{17,20}$/.test(appId.trim()) && /^[a-zA-Z0-9_-]{1,128}$/.test(val)) {
    return `https://cdn.discordapp.com/app-assets/${appId.trim()}/${val}.png`;
  }
  return null;
}

export function computeEffectiveLiveState(params: {
  isOnline: boolean;
  streamActive: boolean;
  viewers: number;
  lastHeartbeatAt: Date | null;
  nowMs?: number;
}): {
  isOnline: boolean;
  streamActive: boolean;
  viewers: number;
  heartbeatAgeSeconds: number | null;
  liveState: "live" | "paused" | "standby" | "offline";
} {
  const nowMs = params.nowMs ?? Date.now();
  if (!params.lastHeartbeatAt) {
    return {
      isOnline: false,
      streamActive: false,
      viewers: 0,
      heartbeatAgeSeconds: null,
      liveState: "offline",
    };
  }
  const ageMs = Math.max(0, nowMs - params.lastHeartbeatAt.getTime());
  const heartbeatAgeSeconds = Math.round(ageMs / 1000);
  if (ageMs > SILO_HEARTBEAT_TIMEOUT_MS || !params.isOnline) {
    return {
      isOnline: false,
      streamActive: false,
      viewers: 0,
      heartbeatAgeSeconds,
      liveState: "offline",
    };
  }
  const viewers = Math.max(0, Math.trunc(params.viewers || 0));
  if (params.streamActive) {
    return {
      isOnline: true,
      streamActive: true,
      viewers,
      heartbeatAgeSeconds,
      liveState: viewers > 0 ? "live" : "paused",
    };
  }
  return {
    isOnline: true,
    streamActive: false,
    viewers,
    heartbeatAgeSeconds,
    liveState: "standby",
  };
}

export const SILO_MAX_STREAM_HOURS = SILO_STREAM_TIERS[SILO_STREAM_TIERS.length - 1].hours;
export const SILO_MAX_GAME_HOURS = SILO_GAME_TIERS[SILO_GAME_TIERS.length - 1].hours;

export function detectMaxBadgeCompletion(params: {
  totalStreamHours: number;
  totalGameHours: number;
  profileBadges?: Array<{ id?: string; description?: string }> | null;
}): { streamMaxed: boolean; gameMaxed: boolean } {
  let streamMaxed =
    Number.isFinite(params.totalStreamHours) && params.totalStreamHours >= SILO_MAX_STREAM_HOURS;
  let gameMaxed =
    Number.isFinite(params.totalGameHours) && params.totalGameHours >= SILO_MAX_GAME_HOURS;

  const badges = Array.isArray(params.profileBadges) ? params.profileBadges : [];
  for (const badge of badges) {
    const id = String(badge?.id ?? "").toLowerCase();
    const desc = String(badge?.description ?? "").toLowerCase();
    const combined = `${id} ${desc}`;

    if (
      !streamMaxed &&
      (combined.includes("phenomenon") ||
        /\b(stream|go_live|golive)[_-]?badge[_-]?10\b/.test(id) ||
        (/\b(stream|go live|phát trực tiếp)\b/.test(combined) &&
          /(5[.,]?000|tier\s*10|cấp\s*10)/.test(combined)))
    ) {
      streamMaxed = true;
    }

    if (
      !gameMaxed &&
      (combined.includes("bất diệt") ||
        combined.includes("bat diet") ||
        combined.includes("immortal") ||
        /\b(game[_-]?playtime|playtime)[_-]?(badge[_-]?)?10\b/.test(id) ||
        (/(playtime|thời gian chơi|game)/.test(combined) &&
          /(5[.,]?000|tier\s*10|cấp\s*10)/.test(combined)))
    ) {
      gameMaxed = true;
    }
  }

  return { streamMaxed, gameMaxed };
}
