import { Long, type Db, type Document } from "mongodb";
import { moonysDb } from "../../lib/moonys/mongodb.ts";
import { snowflakeToLong } from "../../lib/moonys/snowflake.ts";
import { hydrateDiscordUsers } from "./discord-profiles.ts";
import {
  getOwnerBotId,
  isValidSnowflake,
  longToString,
  resolveActiveGuildId,
  type MoonysRole,
} from "./moonys-db.ts";
import {
  assertCanManageBotAdminTools,
  RbacForbiddenError,
  resolveLiveRbac,
  type RbacPermissions,
} from "./rbac.ts";

export type BotBanScope = "economy" | "full";

export const DEFAULT_BOT_BAN_REASON = "Vi phạm quy định sử dụng Moonys BOT";

export type BotBanInfo = {
  scope: BotBanScope;
  reason: string;
  bannedBy: string;
  createdAt: number;
  expiresAt: number | null;
};

export type HydratedBotBanEntry = BotBanInfo & {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  bannedByName: string;
  bannedByAvatarUrl: string;
};

type UserBotBanDoc = {
  _id?: unknown;
  guild_id: Long | number | string;
  user_id: Long | number | string;
  scope?: string;
  reason?: string;
  banned_by?: Long | number | string;
  created_at?: number;
  expires_at?: number | null;
  active?: boolean;
};

export class BotBanForbiddenError extends Error {
  readonly status = 403;
  readonly botBan: BotBanInfo;

  constructor(message: string, botBan: BotBanInfo) {
    super(message);
    this.name = "BotBanForbiddenError";
    this.botBan = botBan;
  }
}

export class BotBanValidationError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "BotBanValidationError";
    this.status = status;
  }
}

const PERMANENT_TOKENS = new Set([
  "perm",
  "permanent",
  "forever",
  "inf",
  "infinite",
  "none",
  "0",
  "vinhvien",
  "vĩnh viễn",
  "vinh vien",
  "vv",
]);

const DURATION_UNITS: Record<string, number> = {
  s: 1,
  m: 60,
  h: 3600,
  d: 86400,
  w: 604800,
};

const MIN_BAN_DURATION_SEC = 60;
const MAX_BAN_DURATION_SEC = 3650 * 86400;

export function parseBotBanDurationSeconds(raw: string | null | undefined): number | null {
  const cleaned = String(raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
  if (!cleaned || PERMANENT_TOKENS.has(cleaned)) {
    return null;
  }

  const tokenRe = /(\d+)\s*([smhdw])/gi;
  const matches = Array.from(cleaned.matchAll(tokenRe));
  const reconstructed = matches.map((m) => m[0].replace(/\s+/g, "")).join("");
  if (matches.length === 0 || reconstructed !== cleaned.replace(/\s+/g, "")) {
    throw new BotBanValidationError(
      "Thời hạn cấm không hợp lệ. Hãy nhập dạng 10m, 1h, 6h, 24h, 3d, 7d, 30d hoặc perm / vĩnh viễn.",
    );
  }

  let total = 0;
  for (const m of matches) {
    const qty = Number(m[1]);
    const unit = DURATION_UNITS[m[2].toLowerCase()] ?? 0;
    if (!Number.isFinite(qty) || unit <= 0) {
      throw new BotBanValidationError("Thời hạn cấm không hợp lệ.");
    }
    total += qty * unit;
  }

  if (total < MIN_BAN_DURATION_SEC || total > MAX_BAN_DURATION_SEC) {
    throw new BotBanValidationError(
      "Thời hạn cấm phải từ tối thiểu 1 phút (1m) đến tối đa 10 năm, hoặc chọn Vĩnh viễn (perm).",
    );
  }
  return total;
}

export function formatBotBanMessage(
  ban: BotBanInfo,
  context: "full" | "economy" | "wager" = ban.scope === "full" ? "full" : "economy",
): string {
  const expiryLabel =
    ban.expiresAt && ban.expiresAt > 0
      ? `Mở khóa lúc ${new Date(ban.expiresAt * 1000).toLocaleString("vi-VN")}`
      : "Thời hạn: Vĩnh viễn";
  if (context === "full" || ban.scope === "full") {
    return `🚫 Tài khoản đã bị cấm sử dụng toàn bộ Moonys BOT & Mini App. Lý do: ${ban.reason} (${expiryLabel}).`;
  }
  if (context === "wager") {
    return `🚫 Tài khoản đang bị Ban Economy — chỉ được chơi chế độ Giao hữu miễn phí (0 MoonCoin). Lý do: ${ban.reason} (${expiryLabel}).`;
  }
  return `🚫 Tài khoản đang bị cấm sử dụng các chức năng Economy (Daily, Work, Giftcode & Cược MoonCoin). Lý do: ${ban.reason} (${expiryLabel}).`;
}

function decodeBanDoc(doc: UserBotBanDoc): BotBanInfo {
  const scope: BotBanScope =
    String(doc.scope || "full").trim().toLowerCase() === "economy" ? "economy" : "full";
  const reason =
    typeof doc.reason === "string" && doc.reason.trim()
      ? doc.reason.trim().slice(0, 300)
      : DEFAULT_BOT_BAN_REASON;
  const bannedBy = doc.banned_by ? longToString(doc.banned_by) : "0";
  const createdAt =
    typeof doc.created_at === "number" && Number.isFinite(doc.created_at) && doc.created_at > 0
      ? doc.created_at
      : 0;
  const expiresAt =
    typeof doc.expires_at === "number" && Number.isFinite(doc.expires_at) && doc.expires_at > 0
      ? doc.expires_at
      : null;
  return {
    scope,
    reason,
    bannedBy,
    createdAt,
    expiresAt,
  };
}

export async function readRawActiveBotBan(params: {
  db: Db;
  guildId: string;
  userId: string;
  nowSec?: number;
}): Promise<BotBanInfo | null> {
  const { db, guildId, userId } = params;
  if (!isValidSnowflake(guildId) || !isValidSnowflake(userId)) {
    return null;
  }
  if (userId === getOwnerBotId()) {
    return null;
  }
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);
  const col = db.collection<UserBotBanDoc>("user_bot_bans");

  const doc = await col
    .findOne({
      guild_id: { $in: [guildLong, guildId] },
      user_id: { $in: [userLong, userId] },
    })
    .catch(() => null);

  if (!doc || !doc.active) {
    return null;
  }

  const ban = decodeBanDoc(doc);
  if (ban.expiresAt !== null && nowSec >= ban.expiresAt) {
    await col
      .updateMany(
        {
          guild_id: { $in: [guildLong, guildId] },
          user_id: { $in: [userLong, userId] },
        },
        { $set: { active: false } },
      )
      .catch(() => undefined);
    return null;
  }

  return ban;
}

export async function getActiveBotBan(params: {
  userId: string;
  guildId?: string | null;
  roleTier?: MoonysRole | null;
  nowSec?: number;
  db?: Db;
}): Promise<BotBanInfo | null> {
  const userId = params.userId?.trim() || "";
  if (!isValidSnowflake(userId)) {
    return null;
  }
  if (
    userId === getOwnerBotId() ||
    params.roleTier === "OWNER_BOT" ||
    params.roleTier === "OWNER_SERVER"
  ) {
    return null;
  }

  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);

  if (!params.roleTier) {
    const ownerDoc = await db
      .collection("discord_users_cache")
      .findOne(
        {
          guild_id: { $in: [guildLong, guildId] },
          user_id: { $in: [userLong, userId] },
          is_guild_owner: true,
        },
        { projection: { _id: 1 } },
      )
      .catch(() => null);
    if (ownerDoc) {
      return null;
    }
  }

  return readRawActiveBotBan({
    db,
    guildId,
    userId,
    nowSec: params.nowSec,
  });
}

export async function assertNotBotBanned(params: {
  userId: string;
  guildId?: string | null;
  roleTier?: MoonysRole | null;
  action: "full_only" | "economy" | "game_wager";
  wager?: number;
  nowSec?: number;
  db?: Db;
}): Promise<void> {
  const ban = await getActiveBotBan({
    userId: params.userId,
    guildId: params.guildId,
    roleTier: params.roleTier,
    nowSec: params.nowSec,
    db: params.db,
  });
  if (!ban) return;

  if (ban.scope === "full") {
    throw new BotBanForbiddenError(formatBotBanMessage(ban, "full"), ban);
  }

  if (params.action === "economy") {
    throw new BotBanForbiddenError(formatBotBanMessage(ban, "economy"), ban);
  }

  if (params.action === "game_wager" && (params.wager ?? 0) > 0) {
    throw new BotBanForbiddenError(formatBotBanMessage(ban, "wager"), ban);
  }
}

export async function upsertBotBanAsAdmin(params: {
  actorPerms: RbacPermissions;
  actorDiscordId?: string | null;
  actorName: string;
  targetUserId: string;
  scope: BotBanScope;
  duration: string;
  reason?: string | null;
  guildId?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<{ guildId: string; ban: HydratedBotBanEntry }> {
  assertCanManageBotAdminTools(params.actorPerms);

  const targetUserId = params.targetUserId.trim();
  if (!isValidSnowflake(targetUserId)) {
    throw new BotBanValidationError("Discord User ID cần cấm không hợp lệ (17–19 chữ số).");
  }

  const actorDiscordId =
    params.actorDiscordId && isValidSnowflake(params.actorDiscordId)
      ? params.actorDiscordId
      : getOwnerBotId();

  if (targetUserId === actorDiscordId) {
    throw new BotBanValidationError("Bạn không thể tự cấm tài khoản của chính mình.");
  }

  const scope: BotBanScope = params.scope === "economy" ? "economy" : "full";
  const durationSeconds = parseBotBanDurationSeconds(params.duration);
  const cleanedReason =
    (typeof params.reason === "string" ? params.reason.trim() : "").slice(0, 300) ||
    DEFAULT_BOT_BAN_REASON;

  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);

  const [targetPerms, hydratedMap] = await Promise.all([
    resolveLiveRbac({
      discordId: targetUserId,
      guildId,
      db,
    }),
    hydrateDiscordUsers(guildId, [targetUserId, actorDiscordId], { db }),
  ]);

  const targetHydrated = hydratedMap.get(targetUserId);
  if (targetHydrated?.isBot) {
    throw new BotBanValidationError("Không thể áp dụng lệnh cấm bot lên tài khoản Bot.");
  }

  if (targetPerms.isOwner || targetUserId === getOwnerBotId()) {
    throw new RbacForbiddenError("Tuyệt đối không thể cấm Owner BOT hoặc Owner Server.");
  }

  if (!params.actorPerms.isOwner && targetPerms.tier === "BOT_ADMIN") {
    throw new RbacForbiddenError(
      "Chỉ Owner BOT hoặc Owner Server mới có quyền cấm một Bot Admin khác.",
    );
  }

  const expiresAt = durationSeconds === null ? null : nowSec + durationSeconds;
  const guildLong = snowflakeToLong(guildId);
  const targetLong = snowflakeToLong(targetUserId);
  const actorLong = snowflakeToLong(actorDiscordId);
  const col = db.collection<UserBotBanDoc & Document>("user_bot_bans");

  await col
    .deleteMany({
      guild_id: { $in: [guildLong, guildId] },
      user_id: { $in: [targetLong, targetUserId] },
      $or: [{ guild_id: { $type: "string" } }, { user_id: { $type: "string" } }],
    })
    .catch(() => undefined);

  await col.updateOne(
    { guild_id: guildLong, user_id: targetLong },
    {
      $set: {
        guild_id: guildLong,
        user_id: targetLong,
        scope,
        reason: cleanedReason,
        banned_by: actorLong,
        created_at: nowSec,
        expires_at: expiresAt,
        active: true,
      },
    },
    { upsert: true },
  );

  await db
    .collection("dashboard_audit_logs")
    .insertOne({
      actor: params.actorName,
      actor_id: actorLong,
      action: "bot_ban.apply",
      guild_id: guildLong,
      target: targetUserId,
      scope,
      reason: cleanedReason,
      expires_at: expiresAt,
      created_at: new Date(nowSec * 1000),
    })
    .catch(() => undefined);

  const actorHydrated = hydratedMap.get(actorDiscordId);
  return {
    guildId,
    ban: {
      userId: targetUserId,
      username: targetHydrated?.username || `user_${targetUserId.slice(-4)}`,
      displayName: targetHydrated?.displayName || `Thành viên #${targetUserId.slice(-4)}`,
      avatarUrl: targetHydrated?.avatarUrl || "/moonys/moonys-avatar.jpg",
      scope,
      reason: cleanedReason,
      bannedBy: actorDiscordId,
      bannedByName:
        actorHydrated?.displayName || params.actorName || `Admin #${actorDiscordId.slice(-4)}`,
      bannedByAvatarUrl: actorHydrated?.avatarUrl || "/moonys/moonys-avatar.jpg",
      createdAt: nowSec,
      expiresAt,
    },
  };
}

export async function unbanUserAsAdmin(params: {
  actorPerms: RbacPermissions;
  actorDiscordId?: string | null;
  actorName: string;
  targetUserId: string;
  reason?: string | null;
  guildId?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<{ ok: true; unbanned: boolean; guildId: string; userId: string }> {
  assertCanManageBotAdminTools(params.actorPerms);

  const targetUserId = params.targetUserId.trim();
  if (!isValidSnowflake(targetUserId)) {
    throw new BotBanValidationError("Discord User ID cần gỡ cấm không hợp lệ.");
  }

  const actorDiscordId =
    params.actorDiscordId && isValidSnowflake(params.actorDiscordId)
      ? params.actorDiscordId
      : getOwnerBotId();

  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);

  if (!params.actorPerms.isOwner) {
    if (targetUserId === actorDiscordId) {
      throw new RbacForbiddenError(
        "Chỉ Owner BOT hoặc Owner Server mới có quyền gỡ lệnh cấm cho tài khoản Bot Admin.",
      );
    }
    const targetPerms = await resolveLiveRbac({
      discordId: targetUserId,
      guildId,
      db,
    });
    if (targetPerms.tier === "BOT_ADMIN" || targetPerms.isOwner) {
      throw new RbacForbiddenError(
        "Chỉ Owner BOT hoặc Owner Server mới có quyền gỡ lệnh cấm cho tài khoản Bot Admin.",
      );
    }
  }

  const existing = await readRawActiveBotBan({
    db,
    guildId,
    userId: targetUserId,
    nowSec,
  });

  const guildLong = snowflakeToLong(guildId);
  const targetLong = snowflakeToLong(targetUserId);
  const actorLong = snowflakeToLong(actorDiscordId);
  const col = db.collection<UserBotBanDoc>("user_bot_bans");

  await col.updateMany(
    {
      guild_id: { $in: [guildLong, guildId] },
      user_id: { $in: [targetLong, targetUserId] },
    },
    { $set: { active: false } },
  );

  if (existing) {
    await db
      .collection("dashboard_audit_logs")
      .insertOne({
        actor: params.actorName,
        actor_id: actorLong,
        action: "bot_ban.unban",
        guild_id: guildLong,
        target: targetUserId,
        prev_scope: existing.scope,
        reason:
          (typeof params.reason === "string" ? params.reason.trim() : "").slice(0, 300) ||
          "Gỡ lệnh cấm bot từ Web Admin",
        created_at: new Date(nowSec * 1000),
      })
      .catch(() => undefined);
  }

  return {
    ok: true,
    unbanned: Boolean(existing),
    guildId,
    userId: targetUserId,
  };
}

export async function listActiveBotBansHydrated(params: {
  guildId?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<{ guildId: string; bans: HydratedBotBanEntry[] }> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const guildLong = snowflakeToLong(guildId);
  const col = db.collection<UserBotBanDoc>("user_bot_bans");

  const docs = await col
    .find({
      guild_id: { $in: [guildLong, guildId] },
      active: true,
    })
    .sort({ created_at: -1 })
    .limit(200)
    .toArray();

  const activeRows: Array<{ userId: string; info: BotBanInfo }> = [];
  const expiredValues: Array<Long | string> = [];
  const seenTargets = new Set<string>();

  for (const doc of docs) {
    const uid = longToString(doc.user_id);
    if (!isValidSnowflake(uid) || uid === getOwnerBotId()) continue;
    const info = decodeBanDoc(doc);
    if (info.expiresAt !== null && nowSec >= info.expiresAt) {
      expiredValues.push(snowflakeToLong(uid), uid);
      continue;
    }
    if (seenTargets.has(uid)) continue;
    seenTargets.add(uid);
    activeRows.push({ userId: uid, info });
  }

  if (expiredValues.length > 0) {
    await col
      .updateMany(
        {
          guild_id: { $in: [guildLong, guildId] },
          user_id: { $in: expiredValues },
        },
        { $set: { active: false } },
      )
      .catch(() => undefined);
  }

  const allUserIds = new Set<string>();
  for (const row of activeRows) {
    allUserIds.add(row.userId);
    if (isValidSnowflake(row.info.bannedBy)) {
      allUserIds.add(row.info.bannedBy);
    }
  }

  const hydrated =
    allUserIds.size > 0
      ? await hydrateDiscordUsers(guildId, Array.from(allUserIds), { db })
      : new Map();

  const bans: HydratedBotBanEntry[] = activeRows.map(({ userId, info }) => {
    const target = hydrated.get(userId);
    const mod = isValidSnowflake(info.bannedBy) ? hydrated.get(info.bannedBy) : undefined;
    return {
      userId,
      username: target?.username || `user_${userId.slice(-4)}`,
      displayName: target?.displayName || `Thành viên #${userId.slice(-4)}`,
      avatarUrl: target?.avatarUrl || "/moonys/moonys-avatar.jpg",
      scope: info.scope,
      reason: info.reason,
      bannedBy: info.bannedBy,
      bannedByName:
        mod?.displayName ||
        (isValidSnowflake(info.bannedBy) ? `Admin #${info.bannedBy.slice(-4)}` : "Hệ thống"),
      bannedByAvatarUrl: mod?.avatarUrl || "/moonys/moonys-avatar.jpg",
      createdAt: info.createdAt,
      expiresAt: info.expiresAt,
    };
  });

  return { guildId, bans };
}
