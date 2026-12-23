import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { Long, type Collection, type Db, type WithId } from "mongodb";
import { moonysDb } from "@/lib/moonys/mongodb";

export const AUTOQUEST_COLLECTION = "moonys_autoquest_access";
export const AUTOQUEST_GUILD_ID = (
  process.env.AUTOQUEST_GUILD_ID || "1516046884609720350"
).trim();
export const AUTOQUEST_SNOWFLAKE_RE = /^\d{17,20}$/;
export const AUTOQUEST_KEY_FORMAT_RE = /^MNQ-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
export const DEVICE_RESET_COOLDOWN_MS = 12 * 60 * 60 * 1000;

const MAX_INT64 = 9223372036854775807n;
const MAX_UINT64 = 18446744073709551615n;

const globalState = globalThis as typeof globalThis & {
  moonysAutoQuestIndexes?: Promise<void>;
};

export type AutoQuestAccessDoc = {
  guild_id: string | Long;
  user_id: string | Long;
  status: "active" | "revoked" | string;
  license_key_hash?: string | null;
  license_key_prefix?: string | null;
  expires_at?: string | Date | null;
  device_id?: string | null;
  source?: "purchase" | "owner_grant" | string;
  granted_by?: string | Long | null;
  total_months_bought?: number | Long | string;
  device_reset_at?: string | Date | null;
  updated_at?: string | Date | null;
};

export type AutoQuestVerifyReasonCode =
  | "ok"
  | "invalid_user"
  | "invalid_device"
  | "not_found"
  | "revoked"
  | "expired"
  | "invalid_key"
  | "device_mismatch";

export type AutoQuestEdition = "full" | "banless";
export type AutoQuestProduct = "autoquest" | "badge_helper";

export type AutoQuestEndpointsConfig = {
  videoProgressPath: string;
  heartbeatPath: string;
  enrollPath: string;
  claimPath: string;
  questsPath: string;
  enrollLocation: number;
  streamKeyPrefix: string;
  streamKeySuffix: string;
  dispatchEvent: string;
  supportedTasks: string[];
};

export type AutoQuestSpeedProfile = {
  videoStep: number;
  videoMaxCatchupStep: number;
  videoIntervalMin: number;
  videoIntervalJitter: number;
  heartbeatMin: number;
  heartbeatJitter: number;
  pacerFloorMs: number;
  pacerStartMs: number;
};

export type AutoQuestFullTimingConfig = {
  heartbeatIntervalMs: number;
  stepCadenceMs: number;
  jitterRangeMs: [number, number];
  maxBatchDelayMs: number;
  enrollGapMs: number;
  heartbeatBucketGapMs: number;
  watchdogMs: number;
  maxGamesAtOnce: number;
  maxVideoWorkers: number;
  maxFutureBufferSec: number;
  profiles: {
    normal: AutoQuestSpeedProfile;
    fast: AutoQuestSpeedProfile;
    superfast: AutoQuestSpeedProfile;
  };
};

export type AutoQuestBanLessTimingConfig = {
  heartbeatIntervalMs: number;
  stepCadenceMs: number;
  jitterRangeMs: [number, number];
  maxBatchDelayMs: number;
  minGlobalGapMs: number;
  maxGlobalGapMs: number;
  slotJitterRangeMs: [number, number];
  warmupRangeMs: [number, number];
  videoStepIntervalRangeMs: [number, number];
  videoMaxDeltaSec: number;
  heartbeatIntervalRangeMs: [number, number];
  cooldownRangeMs: [number, number];
  circuitBreakerThreshold: number;
};

export type AutoQuestFeatureFlags = {
  allowVideo: boolean;
  allowPlay: boolean;
  allowStream: boolean;
  allowAutoEnroll: boolean;
  banLessMode: boolean;
};

export type AutoQuestRuntimeConfig = {
  sessionToken: string;
  endpoints: AutoQuestEndpointsConfig;
  timing: AutoQuestFullTimingConfig | AutoQuestBanLessTimingConfig;
  featureFlags: AutoQuestFeatureFlags;
};

export type AutoQuestVerifyBody = {
  allowed: boolean;
  reasonCode: AutoQuestVerifyReasonCode;
  permanent?: boolean;
  expiresAt: string | null;
  remainingDays: number | null;
  keyPrefix?: string | null;
  message: string;
  runtimeConfig?: AutoQuestRuntimeConfig;
};

export type AutoQuestUserStatus = {
  hasAccess: boolean;
  status: "active" | "expired" | "revoked" | "none";
  permanent: boolean;
  expiresAt: string | null;
  remainingDays: number | null;
  keyPrefix: string | null;
  deviceBound: boolean;
  totalMonthsBought: number;
  source: string | null;
  deviceResetAt: string | null;
  resetCooldownEndsAt: string | null;
  resetCooldownRemainingMs: number;
};

function ensureAutoQuestIndexes(db: Db): Promise<void> {
  if (!globalState.moonysAutoQuestIndexes) {
    globalState.moonysAutoQuestIndexes = db
      .collection<AutoQuestAccessDoc>(AUTOQUEST_COLLECTION)
      .createIndex({ guild_id: 1, user_id: 1 }, { unique: true })
      .then(() => undefined)
      .catch(() => undefined);
  }
  return globalState.moonysAutoQuestIndexes;
}

async function getAutoQuestCollection(): Promise<Collection<AutoQuestAccessDoc>> {
  const db = await moonysDb();
  void ensureAutoQuestIndexes(db);
  return db.collection<AutoQuestAccessDoc>(AUTOQUEST_COLLECTION);
}

/** Match both string and BSON int64/uint64 Long snowflake representations. */
export function snowflakeCandidates(id: string): Array<string | Long> {
  const clean = id.trim();
  const candidates: Array<string | Long> = [clean];
  try {
    const val = BigInt(clean);
    if (val >= 0n && val <= MAX_INT64) {
      candidates.push(Long.fromString(clean, false));
    } else if (val > MAX_INT64 && val <= MAX_UINT64) {
      candidates.push(Long.fromString(clean, true));
    }
  } catch {
    // Non-numeric IDs simply keep the string form
  }
  return candidates;
}

export function buildAutoQuestFilter(
  userId: string,
  guildId: string = AUTOQUEST_GUILD_ID,
) {
  return {
    guild_id: { $in: snowflakeCandidates(guildId) },
    user_id: { $in: snowflakeCandidates(userId) },
  };
}

function docUpdatedAtMs(doc: AutoQuestAccessDoc): number {
  const iso = normalizeIsoTimestamp(doc.updated_at);
  if (!iso) return 0;
  const ms = new Date(iso).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

async function findAutoQuestDocForUser(
  col: Collection<AutoQuestAccessDoc>,
  userId: string,
  options: { rawKey?: unknown; nowMs: number },
): Promise<WithId<AutoQuestAccessDoc> | null> {
  const primaryDoc = await col.findOne(buildAutoQuestFilter(userId, AUTOQUEST_GUILD_ID));
  const hasKeyInput = Boolean(normalizeAutoQuestKey(options.rawKey));

  // Fast path: primary guild record exists and either no key was given or key matches it
  if (
    primaryDoc &&
    (!hasKeyInput ||
      (primaryDoc.status === "active" &&
        verifyLicenseKeyConstantTime(options.rawKey, primaryDoc.license_key_hash)))
  ) {
    return primaryDoc;
  }

  // Fallback across all guilds for this user_id (e.g. key purchased/granted in a secondary guild)
  const allDocs = await col
    .find({ user_id: { $in: snowflakeCandidates(userId) } })
    .toArray();
  if (allDocs.length === 0) {
    return primaryDoc;
  }

  // 1. If a license key was supplied, prefer an active record whose SHA-256 hash matches
  if (hasKeyInput) {
    const exactActiveMatch = allDocs.find(
      (d) =>
        d.status === "active" &&
        !computeExpiryState(normalizeIsoTimestamp(d.expires_at), options.nowMs).expired &&
        verifyLicenseKeyConstantTime(options.rawKey, d.license_key_hash),
    );
    if (exactActiveMatch) return exactActiveMatch;

    const exactAnyActive = allDocs.find(
      (d) =>
        d.status === "active" &&
        verifyLicenseKeyConstantTime(options.rawKey, d.license_key_hash),
    );
    if (exactAnyActive) return exactAnyActive;
  }

  // 2. Otherwise prefer primary guild if active & unexpired, else any active & unexpired record
  if (
    primaryDoc &&
    primaryDoc.status === "active" &&
    !computeExpiryState(normalizeIsoTimestamp(primaryDoc.expires_at), options.nowMs).expired
  ) {
    return primaryDoc;
  }

  const activeValid = allDocs
    .filter(
      (d) =>
        d.status === "active" &&
        !computeExpiryState(normalizeIsoTimestamp(d.expires_at), options.nowMs).expired,
    )
    .sort((a, b) => docUpdatedAtMs(b) - docUpdatedAtMs(a));
  if (activeValid.length > 0) return activeValid[0];

  if (primaryDoc) return primaryDoc;

  allDocs.sort((a, b) => docUpdatedAtMs(b) - docUpdatedAtMs(a));
  return allDocs[0] ?? null;
}

function normalizeIsoTimestamp(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString() : null;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const ms = new Date(trimmed).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
  }
  return null;
}

function normalizeNonNegInt(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    const trunc = Math.trunc(value);
    return trunc > 0 && Number.isSafeInteger(trunc) ? trunc : 0;
  }
  if (Long.isLong(value)) {
    const parsed = Number(value.toString());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
  }
  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

export function normalizeAutoQuestKey(raw: unknown): string {
  return typeof raw === "string" ? raw.trim().toUpperCase() : "";
}

export function hashAutoQuestKey(normalizedKey: string): Buffer {
  return createHash("sha256").update(normalizedKey, "utf8").digest();
}

export function hashAutoQuestKeyHex(rawKey: string): string {
  return hashAutoQuestKey(normalizeAutoQuestKey(rawKey)).toString("hex");
}

export function verifyLicenseKeyConstantTime(
  rawKey: unknown,
  storedHexHash: unknown,
): boolean {
  const key = normalizeAutoQuestKey(rawKey);
  if (!key || key.length > 128) return false;
  if (typeof storedHexHash !== "string") return false;
  const trimmedHash = storedHexHash.trim();
  if (!/^[0-9a-f]{64}$/i.test(trimmedHash)) return false;

  const actualBuf = hashAutoQuestKey(key);
  const expectedBuf = Buffer.from(trimmedHash.toLowerCase(), "hex");
  return actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
}

export function computeExpiryState(
  expiresAtIso: string | null,
  nowMs: number = Date.now(),
): {
  permanent: boolean;
  expired: boolean;
  expiresAt: string | null;
  remainingDays: number | null;
} {
  if (expiresAtIso === null) {
    return { permanent: true, expired: false, expiresAt: null, remainingDays: null };
  }
  const expMs = new Date(expiresAtIso).getTime();
  if (!Number.isFinite(expMs) || expMs <= nowMs) {
    return { permanent: false, expired: true, expiresAt: expiresAtIso, remainingDays: 0 };
  }
  return {
    permanent: false,
    expired: false,
    expiresAt: expiresAtIso,
    remainingDays: Math.max(1, Math.ceil((expMs - nowMs) / 86_400_000)),
  };
}

export function formatCooldownVi(remainingMs: number): string {
  const totalMinutes = Math.max(1, Math.ceil(remainingMs / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours} giờ ${minutes} phút`;
  if (hours > 0) return `${hours} giờ`;
  return `${minutes} phút`;
}

const AUTOQUEST_SESSION_TTL_SEC = 30 * 60;
const AUTOQUEST_DEV_FALLBACK_SECRET = "moonys-autoquest-dev-only-session-secret";

function normalizeAutoQuestEdition(raw?: string): AutoQuestEdition {
  return typeof raw === "string" && raw.trim().toLowerCase() === "banless"
    ? "banless"
    : "full";
}

function getAutoQuestSessionSecret(): string {
  const secret = (
    process.env.AUTOQUEST_SESSION_SECRET ||
    process.env.DASHBOARD_SESSION_SECRET ||
    ""
  ).trim();
  if (secret) return secret;
  if (process.env.NODE_ENV !== "production") {
    return AUTOQUEST_DEV_FALLBACK_SECRET;
  }
  throw new Error("Missing AUTOQUEST_SESSION_SECRET or DASHBOARD_SESSION_SECRET.");
}

export function signAutoQuestSessionToken(params: {
  userId: string;
  deviceId: string;
  edition: AutoQuestEdition;
  nowMs?: number;
}): string {
  const nowSec = Math.floor((params.nowMs ?? Date.now()) / 1000);
  const payload = {
    v: 1,
    uid: params.userId,
    did: params.deviceId,
    ed: params.edition,
    iat: nowSec,
    exp: nowSec + AUTOQUEST_SESSION_TTL_SEC,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sigB64 = createHmac("sha256", getAutoQuestSessionSecret())
    .update(payloadB64, "utf8")
    .digest("base64url");
  return `${payloadB64}.${sigB64}`;
}

export function buildAutoQuestRuntimeConfig(params: {
  userId: string;
  deviceId: string;
  edition: AutoQuestEdition;
  nowMs?: number;
}): AutoQuestRuntimeConfig {
  const isBanLess = params.edition === "banless";
  const endpoints: AutoQuestEndpointsConfig = {
    videoProgressPath: "/quests/{id}/video-progress",
    heartbeatPath: "/quests/{id}/heartbeat",
    enrollPath: "/quests/{id}/enroll",
    claimPath: "/quests/{id}/claim-reward",
    questsPath: "/quests/@me",
    enrollLocation: 11,
    streamKeyPrefix: "call:",
    streamKeySuffix: ":1",
    dispatchEvent: "QUESTS_USER_STATUS_UPDATE",
    supportedTasks: [
      "WATCH_VIDEO",
      "PLAY_ON_DESKTOP",
      "STREAM_ON_DESKTOP",
      "PLAY_ACTIVITY",
      "WATCH_VIDEO_ON_MOBILE",
    ],
  };

  const timing: AutoQuestFullTimingConfig | AutoQuestBanLessTimingConfig = isBanLess
    ? {
        heartbeatIntervalMs: 22000,
        stepCadenceMs: 4000,
        jitterRangeMs: [2000, 10000],
        maxBatchDelayMs: 1600,
        minGlobalGapMs: 1600,
        maxGlobalGapMs: 4000,
        slotJitterRangeMs: [200, 600],
        warmupRangeMs: [3000, 6000],
        videoStepIntervalRangeMs: [4000, 7000],
        videoMaxDeltaSec: 7.5,
        heartbeatIntervalRangeMs: [22000, 32000],
        cooldownRangeMs: [15000, 35000],
        circuitBreakerThreshold: 2,
      }
    : {
        heartbeatIntervalMs: 24000,
        stepCadenceMs: 650,
        jitterRangeMs: [180, 5000],
        maxBatchDelayMs: 1200,
        enrollGapMs: 1200,
        heartbeatBucketGapMs: 1200,
        watchdogMs: 55000,
        maxGamesAtOnce: 2,
        maxVideoWorkers: 6,
        maxFutureBufferSec: 9.5,
        profiles: {
          normal: {
            videoStep: 3,
            videoMaxCatchupStep: 5,
            videoIntervalMin: 2400,
            videoIntervalJitter: 400,
            heartbeatMin: 26000,
            heartbeatJitter: 4000,
            pacerFloorMs: 650,
            pacerStartMs: 800,
          },
          fast: {
            videoStep: 6,
            videoMaxCatchupStep: 10,
            videoIntervalMin: 1200,
            videoIntervalJitter: 250,
            heartbeatMin: 25000,
            heartbeatJitter: 4000,
            pacerFloorMs: 320,
            pacerStartMs: 450,
          },
          superfast: {
            videoStep: 7,
            videoMaxCatchupStep: 15,
            videoIntervalMin: 650,
            videoIntervalJitter: 180,
            heartbeatMin: 24000,
            heartbeatJitter: 5000,
            pacerFloorMs: 180,
            pacerStartMs: 260,
          },
        },
      };

  const featureFlags: AutoQuestFeatureFlags = isBanLess
    ? {
        allowVideo: true,
        allowPlay: true,
        allowStream: true,
        allowAutoEnroll: false,
        banLessMode: true,
      }
    : {
        allowVideo: true,
        allowPlay: true,
        allowStream: true,
        allowAutoEnroll: true,
        banLessMode: false,
      };

  return {
    sessionToken: signAutoQuestSessionToken(params),
    endpoints,
    timing,
    featureFlags,
  };
}

export async function verifyAutoQuestLicense(
  input: {
    userId: string;
    licenseKey?: string;
    deviceId?: string;
    edition?: string;
    product?: string;
    version?: string;
  },
  nowMs: number = Date.now(),
): Promise<{ httpStatus: number; body: AutoQuestVerifyBody }> {
  // 1. Validate Discord Snowflake userId
  const userId = typeof input.userId === "string" ? input.userId.trim() : "";
  if (!AUTOQUEST_SNOWFLAKE_RE.test(userId)) {
    return {
      httpStatus: 400,
      body: {
        allowed: false,
        reasonCode: "invalid_user",
        expiresAt: null,
        remainingDays: 0,
        message: "Discord User ID không hợp lệ.",
      },
    };
  }

  // 2. Validate non-empty licenseKey matching MNQ-XXXX-XXXX-XXXX
  const normalizedKey = normalizeAutoQuestKey(input.licenseKey);
  if (!AUTOQUEST_KEY_FORMAT_RE.test(normalizedKey)) {
    return {
      httpStatus: 200,
      body: {
        allowed: false,
        reasonCode: "invalid_key",
        expiresAt: null,
        remainingDays: 0,
        message:
          "Vui lòng nhập License Key hợp lệ (dạng MNQ-XXXX-XXXX-XXXX). Nếu chưa có, vào server Moonys gõ /buyauto (10,000,000 MoonCoin / 30 ngày) để mở khóa!",
      },
    };
  }

  // 3. Validate non-empty deviceId (strictly required for single-device binding)
  const cleanDeviceId =
    typeof input.deviceId === "string" ? input.deviceId.trim().slice(0, 128) : "";
  if (cleanDeviceId.length < 8) {
    return {
      httpStatus: 400,
      body: {
        allowed: false,
        reasonCode: "invalid_device",
        expiresAt: null,
        remainingDays: 0,
        message: "Thiếu mã định danh thiết bị (deviceId) hợp lệ.",
      },
    };
  }

  // 4. Look up exact user record in moonys_autoquest_access
  const col = await getAutoQuestCollection();
  const doc = await findAutoQuestDocForUser(col, userId, {
    rawKey: normalizedKey,
    nowMs,
  });

  if (!doc) {
    return {
      httpStatus: 200,
      body: {
        allowed: false,
        reasonCode: "not_found",
        expiresAt: null,
        remainingDays: 0,
        message:
          "Bạn chưa mua quyền truy cập AutoQuest. Vào server Moonys gõ /buyauto (10,000,000 MoonCoin / 30 ngày) để mở khóa!",
      },
    };
  }

  // 5. Require active status
  if (doc.status !== "active") {
    return {
      httpStatus: 200,
      body: {
        allowed: false,
        reasonCode: "revoked",
        expiresAt: null,
        remainingDays: 0,
        message:
          "Quyền truy cập AutoQuest của tài khoản này đã bị thu hồi bởi quản trị viên.",
      },
    };
  }

  // 6. Require permanent (null) or unexpired expires_at
  const expiresAtIso = normalizeIsoTimestamp(doc.expires_at);
  const expiry = computeExpiryState(expiresAtIso, nowMs);

  if (expiry.expired) {
    return {
      httpStatus: 200,
      body: {
        allowed: false,
        reasonCode: "expired",
        expiresAt: expiry.expiresAt,
        remainingDays: 0,
        message:
          "Gói AutoQuest của bạn đã hết hạn. Hãy gõ /buyauto trên Moonys BOT để gia hạn thêm 30 ngày!",
      },
    };
  }

  // 7. Constant-time SHA-256 verification of license_key_hash
  if (!verifyLicenseKeyConstantTime(normalizedKey, doc.license_key_hash)) {
    return {
      httpStatus: 200,
      body: {
        allowed: false,
        reasonCode: "invalid_key",
        expiresAt: expiry.expiresAt,
        remainingDays: expiry.remainingDays,
        message:
          "License Key chưa nhập hoặc không khớp với tài khoản Discord này. Kiểm tra DM từ Moonys BOT hoặc gõ /autokey!",
      },
    };
  }

  // 8. Strict single-device binding (bind atomically on first use, reject mismatch)
  const existingDevice =
    typeof doc.device_id === "string" ? doc.device_id.trim() : "";

  if (!existingDevice) {
    const bindResult = await col.updateOne(
      {
        _id: doc._id,
        $or: [
          { device_id: null },
          { device_id: "" },
          { device_id: { $exists: false } },
          { device_id: cleanDeviceId },
        ],
      },
      {
        $set: {
          device_id: cleanDeviceId,
          updated_at: new Date(nowMs).toISOString(),
        },
      },
    );
    if (bindResult.matchedCount === 0) {
      return {
        httpStatus: 200,
        body: {
          allowed: false,
          reasonCode: "device_mismatch",
          expiresAt: expiry.expiresAt,
          remainingDays: expiry.remainingDays,
          message:
            "License Key đang được gắn trên thiết bị khác. Vào web /moonys hoặc gõ /autokey để đặt lại thiết bị!",
        },
      };
    }
  } else if (existingDevice !== cleanDeviceId) {
    return {
      httpStatus: 200,
      body: {
        allowed: false,
        reasonCode: "device_mismatch",
        expiresAt: expiry.expiresAt,
        remainingDays: expiry.remainingDays,
        message:
          "License Key đang được gắn trên thiết bị khác. Vào web /moonys hoặc gõ /autokey để đặt lại thiết bị!",
      },
    };
  }

  const edition = normalizeAutoQuestEdition(input.edition);

  return {
    httpStatus: 200,
    body: {
      allowed: true,
      reasonCode: "ok",
      permanent: expiry.permanent,
      expiresAt: expiry.expiresAt,
      remainingDays: expiry.remainingDays,
      keyPrefix:
        typeof doc.license_key_prefix === "string" && doc.license_key_prefix.trim()
          ? doc.license_key_prefix.trim()
          : null,
      message: "Xác minh thành công! Đã mở khóa Silo AutoQuest.",
      runtimeConfig: buildAutoQuestRuntimeConfig({
        userId,
        deviceId: cleanDeviceId,
        edition,
        nowMs,
      }),
    },
  };
}

function computeResetCooldown(deviceResetAtIso: string | null, nowMs: number) {
  if (!deviceResetAtIso) {
    return { resetCooldownEndsAt: null, resetCooldownRemainingMs: 0 };
  }
  const lastResetMs = new Date(deviceResetAtIso).getTime();
  if (!Number.isFinite(lastResetMs)) {
    return { resetCooldownEndsAt: null, resetCooldownRemainingMs: 0 };
  }
  const elapsed = nowMs - lastResetMs;
  if (elapsed >= DEVICE_RESET_COOLDOWN_MS) {
    return { resetCooldownEndsAt: null, resetCooldownRemainingMs: 0 };
  }
  const remainingMs = Math.max(0, DEVICE_RESET_COOLDOWN_MS - elapsed);
  return {
    resetCooldownEndsAt: new Date(lastResetMs + DEVICE_RESET_COOLDOWN_MS).toISOString(),
    resetCooldownRemainingMs: remainingMs,
  };
}

export async function getAutoQuestUserStatus(
  userId: string,
  nowMs: number = Date.now(),
): Promise<AutoQuestUserStatus> {
  const cleanId = typeof userId === "string" ? userId.trim() : "";
  if (!AUTOQUEST_SNOWFLAKE_RE.test(cleanId)) {
    return {
      hasAccess: false,
      status: "none",
      permanent: false,
      expiresAt: null,
      remainingDays: 0,
      keyPrefix: null,
      deviceBound: false,
      totalMonthsBought: 0,
      source: null,
      deviceResetAt: null,
      resetCooldownEndsAt: null,
      resetCooldownRemainingMs: 0,
    };
  }

  const col = await getAutoQuestCollection();
  const doc = await findAutoQuestDocForUser(col, cleanId, { nowMs });

  if (!doc) {
    return {
      hasAccess: false,
      status: "none",
      permanent: false,
      expiresAt: null,
      remainingDays: 0,
      keyPrefix: null,
      deviceBound: false,
      totalMonthsBought: 0,
      source: null,
      deviceResetAt: null,
      resetCooldownEndsAt: null,
      resetCooldownRemainingMs: 0,
    };
  }

  const expiresAtIso = normalizeIsoTimestamp(doc.expires_at);
  const expiry = computeExpiryState(expiresAtIso, nowMs);
  const isActive = doc.status === "active";
  const status: AutoQuestUserStatus["status"] = !isActive
    ? "revoked"
    : expiry.expired
      ? "expired"
      : "active";
  const deviceResetAt = normalizeIsoTimestamp(doc.device_reset_at);
  const cooldown = computeResetCooldown(deviceResetAt, nowMs);

  return {
    hasAccess: isActive && !expiry.expired,
    status,
    permanent: isActive && expiry.expiresAt === null,
    expiresAt: expiry.expiresAt,
    remainingDays: status === "active" ? expiry.remainingDays : 0,
    keyPrefix:
      typeof doc.license_key_prefix === "string" && doc.license_key_prefix.trim()
        ? doc.license_key_prefix.trim()
        : null,
    deviceBound: Boolean(typeof doc.device_id === "string" && doc.device_id.trim()),
    totalMonthsBought: normalizeNonNegInt(doc.total_months_bought),
    source: typeof doc.source === "string" && doc.source.trim() ? doc.source.trim() : null,
    deviceResetAt,
    resetCooldownEndsAt: cooldown.resetCooldownEndsAt,
    resetCooldownRemainingMs: cooldown.resetCooldownRemainingMs,
  };
}

export async function resetAutoQuestUserDevice(
  userId: string,
  nowMs: number = Date.now(),
): Promise<
  | {
      ok: true;
      message: string;
      status: AutoQuestUserStatus;
    }
  | {
      ok: false;
      httpStatus: number;
      code: "invalid_user" | "not_found" | "revoked" | "cooldown";
      error: string;
      resetCooldownRemainingMs?: number;
      resetCooldownEndsAt?: string | null;
    }
> {
  const cleanId = typeof userId === "string" ? userId.trim() : "";
  if (!AUTOQUEST_SNOWFLAKE_RE.test(cleanId)) {
    return {
      ok: false,
      httpStatus: 400,
      code: "invalid_user",
      error: "Discord User ID không hợp lệ.",
    };
  }

  const col = await getAutoQuestCollection();
  const doc = await findAutoQuestDocForUser(col, cleanId, { nowMs });

  if (!doc) {
    return {
      ok: false,
      httpStatus: 404,
      code: "not_found",
      error: "Tài khoản của bạn chưa có gói AutoQuest nào.",
    };
  }

  if (doc.status !== "active") {
    return {
      ok: false,
      httpStatus: 403,
      code: "revoked",
      error: "Quyền truy cập AutoQuest đã bị thu hồi, không thể đặt lại thiết bị.",
    };
  }

  const deviceResetAt = normalizeIsoTimestamp(doc.device_reset_at);
  const cooldown = computeResetCooldown(deviceResetAt, nowMs);
  if (cooldown.resetCooldownRemainingMs > 0) {
    return {
      ok: false,
      httpStatus: 429,
      code: "cooldown",
      resetCooldownRemainingMs: cooldown.resetCooldownRemainingMs,
      resetCooldownEndsAt: cooldown.resetCooldownEndsAt,
      error: `Bạn vừa gỡ thiết bị gần đây. Vui lòng đợi ${formatCooldownVi(cooldown.resetCooldownRemainingMs)} nữa mới có thể đặt lại tiếp.`,
    };
  }

  const nowIso = new Date(nowMs).toISOString();
  await col.updateOne(
    { _id: doc._id },
    {
      $set: {
        device_id: null,
        device_reset_at: nowIso,
        updated_at: nowIso,
      },
    },
  );

  const status = await getAutoQuestUserStatus(cleanId, nowMs);
  return {
    ok: true,
    message:
      "Đã gỡ thiết bị cũ thành công! Mở Discord /quest-home trên thiết bị mới và bấm Kiểm tra lại để gắn máy.",
    status,
  };
}
