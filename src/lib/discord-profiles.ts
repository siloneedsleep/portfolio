import { Long, type Db } from "mongodb";
import { moonysDb } from "../../lib/moonys/mongodb.ts";
import { snowflakeToLong } from "../../lib/moonys/snowflake.ts";

export type HydratedDiscordUser = {
  userId: string;
  username: string;
  globalName: string | null;
  displayName: string;
  avatarUrl: string;
  roleIds: string[];
  isGuildOwner: boolean;
  isBot: boolean;
  source: "memory" | "mongo_cache" | "oauth_profile" | "discord_rest" | "fallback";
};

export type HydratedDiscordRole = {
  roleId: string;
  name: string;
  color: number;
  colorHex: string;
  position: number;
};

type DiscordUsersCacheDoc = {
  guild_id: Long | number | string;
  user_id: Long | number | string;
  username?: string;
  global_name?: string | null;
  display_name?: string;
  avatar_url?: string;
  role_ids?: Array<Long | number | string>;
  is_guild_owner?: boolean;
  is_bot?: boolean;
  updated_at?: number;
};

type DiscordRolesCacheDoc = {
  guild_id: Long | number | string;
  role_id: Long | number | string;
  name?: string;
  color?: number;
  position?: number;
  updated_at?: number;
};

type LegacyOAuthProfileDoc = {
  _id: string;
  username?: string;
  global_name?: string | null;
  avatar?: string | null;
};

const PROFILE_TTL_MS = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 2500;
const REST_TIMEOUT_MS = 1500;
const MAX_REST_FETCHES_PER_CALL = 8;

type MemoryEntry = {
  expiresAt: number;
  value: HydratedDiscordUser;
};

const profileMemoryCache = new Map<string, MemoryEntry>();

function isValidSnowflakeId(value: string): boolean {
  if (!/^[1-9]\d{16,19}$/.test(value)) return false;
  try {
    return BigInt(value) <= 9223372036854775807n;
  } catch {
    return false;
  }
}

function anySnowflakeToString(value: unknown): string {
  if (Long.isLong(value)) return value.toString();
  if (
    value !== null &&
    typeof value === "object" &&
    "low" in value &&
    "high" in value &&
    typeof (value as { low: unknown }).low === "number" &&
    typeof (value as { high: unknown }).high === "number"
  ) {
    const raw = value as { low: number; high: number; unsigned?: boolean };
    return new Long(raw.low, raw.high, Boolean(raw.unsigned)).toString();
  }
  if (typeof value === "bigint") return value.toString();
  if (typeof value === "number" && Number.isFinite(value)) return Math.trunc(value).toString();
  if (typeof value === "string") return value.trim();
  return "0";
}

const ALLOWED_AVATAR_HOSTS = new Set(["cdn.discordapp.com", "media.discordapp.net"]);

export function validateDiscordAvatarUrl(raw: string | null): URL | null {
  if (!raw || raw.length > 512) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:") return null;
    if (parsed.username || parsed.password || parsed.port) return null;
    if (!ALLOWED_AVATAR_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (
      !/^\/(avatars|embed\/avatars|guilds|icons|banners)\/[A-Za-z0-9/_.-]+$/i.test(
        parsed.pathname,
      )
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function buildDiscordCdnAvatar(
  userId: string,
  avatarHash?: string | null,
  size = 128,
): string {
  if (avatarHash && /^https?:\/\//i.test(avatarHash)) {
    return avatarHash;
  }
  if (avatarHash && /^[a-zA-Z0-9_]+$/.test(avatarHash)) {
    const ext = avatarHash.startsWith("a_") ? "gif" : "png";
    return `https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.${ext}?size=${size}`;
  }
  let idx = 0;
  try {
    idx = Number((BigInt(userId) >> 22n) % 6n);
  } catch {
    idx = 0;
  }
  return `https://cdn.discordapp.com/embed/avatars/${Math.abs(idx) % 6}.png`;
}

function cacheKey(guildId: string, userId: string): string {
  return `${guildId}:${userId}`;
}

function putInMemoryCache(guildId: string, user: HydratedDiscordUser, ttlMs = PROFILE_TTL_MS): void {
  if (profileMemoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = profileMemoryCache.keys().next().value;
    if (oldestKey) profileMemoryCache.delete(oldestKey);
  }
  profileMemoryCache.set(cacheKey(guildId, user.userId), {
    expiresAt: Date.now() + ttlMs,
    value: user,
  });
}

export function clearDiscordProfileMemoryCache(): void {
  profileMemoryCache.clear();
}

function cleanResolvedName(
  displayName?: string | null,
  globalName?: string | null,
  username?: string | null,
  userId = "0",
): string {
  const candidates = [displayName, globalName, username];
  for (const raw of candidates) {
    const trimmed = typeof raw === "string" ? raw.trim() : "";
    if (
      trimmed &&
      trimmed !== userId &&
      !/^Thành viên #\d+$/i.test(trimmed) &&
      !/^user_\d+$/i.test(trimmed)
    ) {
      return trimmed;
    }
  }
  return `Thành viên #${userId.slice(-4)}`;
}

async function fetchMissingViaDiscordRest(
  guildId: string,
  userId: string,
  botToken: string,
): Promise<HydratedDiscordUser | null> {
  const headers = {
    Authorization: `Bot ${botToken}`,
    "User-Agent": "MoonysHub (https://siloneedsleep.xyz, 1.0)",
  };
  try {
    const memberRes = await fetch(
      `https://discord.com/api/v10/guilds/${guildId}/members/${userId}`,
      {
        headers,
        signal: AbortSignal.timeout(REST_TIMEOUT_MS),
        cache: "no-store",
      },
    );
    if (memberRes.ok) {
      const m = (await memberRes.json()) as {
        nick?: string | null;
        avatar?: string | null;
        roles?: string[];
        user?: {
          id?: string;
          username?: string;
          global_name?: string | null;
          avatar?: string | null;
          bot?: boolean;
        };
      };
      const u = m.user ?? {};
      const username = (u.username || `member_${userId.slice(-4)}`).trim();
      const globalName = u.global_name?.trim() || null;
      const displayName = cleanResolvedName(m.nick, globalName, username, userId);
      const avatarUrl = m.avatar
        ? `https://cdn.discordapp.com/guilds/${guildId}/users/${userId}/avatars/${m.avatar}.${
            m.avatar.startsWith("a_") ? "gif" : "png"
          }?size=128`
        : buildDiscordCdnAvatar(userId, u.avatar ?? null, 128);
      return {
        userId,
        username,
        globalName,
        displayName,
        avatarUrl,
        roleIds: Array.isArray(m.roles) ? m.roles.map(String) : [],
        isGuildOwner: false,
        isBot: Boolean(u.bot),
        source: "discord_rest",
      };
    }

    const userRes = await fetch(`https://discord.com/api/v10/users/${userId}`, {
      headers,
      signal: AbortSignal.timeout(REST_TIMEOUT_MS),
      cache: "no-store",
    });
    if (userRes.ok) {
      const u = (await userRes.json()) as {
        username?: string;
        global_name?: string | null;
        avatar?: string | null;
        bot?: boolean;
      };
      const username = (u.username || `member_${userId.slice(-4)}`).trim();
      const globalName = u.global_name?.trim() || null;
      return {
        userId,
        username,
        globalName,
        displayName: cleanResolvedName(null, globalName, username, userId),
        avatarUrl: buildDiscordCdnAvatar(userId, u.avatar ?? null, 128),
        roleIds: [],
        isGuildOwner: false,
        isBot: Boolean(u.bot),
        source: "discord_rest",
      };
    }
  } catch {
    // Graceful timeout / network fallback
  }
  return null;
}

export async function upsertDiscordUserCacheFromAuth(params: {
  guildId: string;
  userId: string;
  username: string;
  globalName?: string | null;
  displayName?: string | null;
  avatarHashOrUrl?: string | null;
  isGuildOwner?: boolean;
  db?: Db;
}): Promise<void> {
  if (!isValidSnowflakeId(params.guildId) || !isValidSnowflakeId(params.userId)) return;
  const db = params.db ?? (await moonysDb());
  const guildLong = snowflakeToLong(params.guildId);
  const userLong = snowflakeToLong(params.userId);
  const cleanUsername = (params.username || `member_${params.userId.slice(-4)}`).slice(0, 64);
  const globalName = params.globalName ? params.globalName.slice(0, 64) : null;
  const displayName = cleanResolvedName(
    params.displayName,
    globalName,
    cleanUsername,
    params.userId,
  );
  const avatarUrl = buildDiscordCdnAvatar(params.userId, params.avatarHashOrUrl, 128);
  const nowSec = Date.now() / 1000;

  const setOnInsertFields: Record<string, unknown> = {
    role_ids: [],
    is_bot: false,
  };
  const setFields: Record<string, unknown> = {
    guild_id: guildLong,
    user_id: userLong,
    username: cleanUsername,
    global_name: globalName,
    avatar_url: avatarUrl,
    updated_at: nowSec,
  };
  if (typeof params.isGuildOwner === "boolean") {
    setFields.is_guild_owner = params.isGuildOwner;
  } else {
    setOnInsertFields.is_guild_owner = false;
  }

  const col = db.collection<DiscordUsersCacheDoc>("discord_users_cache");
  const existing = await col.findOne(
    { guild_id: { $in: [guildLong, params.guildId] }, user_id: { $in: [userLong, params.userId] } },
    { projection: { display_name: 1, role_ids: 1, is_guild_owner: 1 } },
  );

  // Preserve server nickname from bot sync if already cached, otherwise set display_name
  if (!existing?.display_name) {
    setFields.display_name = displayName;
  }

  await col.updateOne(
    { guild_id: guildLong, user_id: userLong },
    {
      $set: setFields,
      $setOnInsert: setOnInsertFields,
    },
    { upsert: true },
  );

  const hydrated: HydratedDiscordUser = {
    userId: params.userId,
    username: cleanUsername,
    globalName,
    displayName: existing?.display_name || displayName,
    avatarUrl,
    roleIds: Array.isArray(existing?.role_ids)
      ? existing.role_ids.map(anySnowflakeToString)
      : [],
    isGuildOwner:
      typeof params.isGuildOwner === "boolean"
        ? params.isGuildOwner
        : Boolean(existing?.is_guild_owner),
    isBot: false,
    source: "mongo_cache",
  };
  putInMemoryCache(params.guildId, hydrated);
}

export async function hydrateDiscordUsers(
  guildId: string,
  userIds: string[],
  options?: {
    db?: Db;
    allowRestFallback?: boolean;
    bypassMemoryCache?: boolean;
  },
): Promise<Map<string, HydratedDiscordUser>> {
  const result = new Map<string, HydratedDiscordUser>();
  const uniqueIds = Array.from(new Set(userIds.filter((id) => isValidSnowflakeId(id))));
  if (uniqueIds.length === 0) return result;

  const now = Date.now();
  const missingIds: string[] = [];

  if (!options?.bypassMemoryCache) {
    for (const uid of uniqueIds) {
      const cached = profileMemoryCache.get(cacheKey(guildId, uid));
      if (cached && cached.expiresAt > now) {
        result.set(uid, { ...cached.value, source: "memory" });
      } else {
        missingIds.push(uid);
      }
    }
  } else {
    missingIds.push(...uniqueIds);
  }

  if (missingIds.length === 0) return result;

  const db = options?.db ?? (await moonysDb());
  const longIds = missingIds.map((id) => snowflakeToLong(id));
  const guildMatchValues: Array<Long | string> = isValidSnowflakeId(guildId)
    ? [snowflakeToLong(guildId), guildId]
    : [guildId];

  const [cacheDocs, anyGuildCacheDocs, oauthDocs] = await Promise.all([
    db
      .collection<DiscordUsersCacheDoc>("discord_users_cache")
      .find(
        {
          guild_id: { $in: guildMatchValues },
          user_id: { $in: [...longIds, ...missingIds] },
        },
        {
          projection: {
            user_id: 1,
            username: 1,
            global_name: 1,
            display_name: 1,
            avatar_url: 1,
            role_ids: 1,
            is_guild_owner: 1,
            is_bot: 1,
          },
        },
      )
      .toArray()
      .catch(() => [] as DiscordUsersCacheDoc[]),
    db
      .collection<DiscordUsersCacheDoc>("discord_users_cache")
      .find(
        {
          user_id: { $in: [...longIds, ...missingIds] },
        },
        {
          projection: {
            guild_id: 1,
            user_id: 1,
            username: 1,
            global_name: 1,
            display_name: 1,
            avatar_url: 1,
          },
        },
      )
      .toArray()
      .catch(() => [] as DiscordUsersCacheDoc[]),
    db
      .collection<LegacyOAuthProfileDoc>("moonys_discord_profiles")
      .find(
        { _id: { $in: missingIds } },
        { projection: { _id: 1, username: 1, global_name: 1, avatar: 1 } },
      )
      .toArray()
      .catch(() => [] as LegacyOAuthProfileDoc[]),
  ]);

  const exactCacheByUser = new Map<string, DiscordUsersCacheDoc>();
  for (const doc of cacheDocs) {
    exactCacheByUser.set(anySnowflakeToString(doc.user_id), doc);
  }

  const anyCacheByUser = new Map<string, DiscordUsersCacheDoc>();
  for (const doc of anyGuildCacheDocs) {
    const uid = anySnowflakeToString(doc.user_id);
    if (!anyCacheByUser.has(uid)) {
      anyCacheByUser.set(uid, doc);
    }
  }

  const oauthByUser = new Map<string, LegacyOAuthProfileDoc>();
  for (const doc of oauthDocs) {
    oauthByUser.set(String(doc._id), doc);
  }

  const stillMissingForRest: string[] = [];

  for (const uid of missingIds) {
    const exact = exactCacheByUser.get(uid);
    const oauth = oauthByUser.get(uid);
    const crossGuild = anyCacheByUser.get(uid);

    if (exact) {
      const username = (exact.username || oauth?.username || `member_${uid.slice(-4)}`).trim();
      const globalName = exact.global_name ?? oauth?.global_name ?? null;
      const displayName = cleanResolvedName(exact.display_name, globalName, username, uid);
      const avatarUrl =
        exact.avatar_url && /^https?:\/\//i.test(exact.avatar_url)
          ? exact.avatar_url
          : buildDiscordCdnAvatar(uid, oauth?.avatar ?? null, 128);
      const hydrated: HydratedDiscordUser = {
        userId: uid,
        username,
        globalName,
        displayName,
        avatarUrl,
        roleIds: Array.isArray(exact.role_ids)
          ? exact.role_ids.map(anySnowflakeToString)
          : [],
        isGuildOwner: Boolean(exact.is_guild_owner),
        isBot: Boolean(exact.is_bot),
        source: "mongo_cache",
      };
      result.set(uid, hydrated);
      putInMemoryCache(guildId, hydrated);
      continue;
    }

    if (oauth || crossGuild) {
      const username = (
        oauth?.username ||
        crossGuild?.username ||
        `member_${uid.slice(-4)}`
      ).trim();
      const globalName = oauth?.global_name ?? crossGuild?.global_name ?? null;
      const displayName = cleanResolvedName(
        crossGuild?.display_name,
        globalName,
        username,
        uid,
      );
      const avatarUrl = oauth?.avatar
        ? buildDiscordCdnAvatar(uid, oauth.avatar, 128)
        : crossGuild?.avatar_url && /^https?:\/\//i.test(crossGuild.avatar_url)
          ? crossGuild.avatar_url
          : buildDiscordCdnAvatar(uid, null, 128);
      const hydrated: HydratedDiscordUser = {
        userId: uid,
        username,
        globalName,
        displayName,
        avatarUrl,
        roleIds: [],
        isGuildOwner: false,
        isBot: false,
        source: "oauth_profile",
      };
      result.set(uid, hydrated);
      putInMemoryCache(guildId, hydrated);
      continue;
    }

    stillMissingForRest.push(uid);
  }

  const botToken = process.env.DISCORD_BOT_TOKEN?.trim() || "";
  if (
    stillMissingForRest.length > 0 &&
    options?.allowRestFallback !== false &&
    botToken &&
    isValidSnowflakeId(guildId)
  ) {
    const targets = stillMissingForRest.slice(0, MAX_REST_FETCHES_PER_CALL);
    const settled = await Promise.allSettled(
      targets.map((uid) => fetchMissingViaDiscordRest(guildId, uid, botToken)),
    );
    const guildLong = snowflakeToLong(guildId);
    const upserts: Array<{
      updateOne: {
        filter: Record<string, unknown>;
        update: Record<string, unknown>;
        upsert: true;
      };
    }> = [];
    const nowSec = Date.now() / 1000;

    for (let i = 0; i < targets.length; i += 1) {
      const outcome = settled[i];
      if (outcome.status === "fulfilled" && outcome.value) {
        const resolved = outcome.value;
        result.set(resolved.userId, resolved);
        putInMemoryCache(guildId, resolved);
        upserts.push({
          updateOne: {
            filter: {
              guild_id: guildLong,
              user_id: snowflakeToLong(resolved.userId),
            },
            update: {
              $set: {
                guild_id: guildLong,
                user_id: snowflakeToLong(resolved.userId),
                username: resolved.username,
                global_name: resolved.globalName,
                display_name: resolved.displayName,
                avatar_url: resolved.avatarUrl,
                role_ids: resolved.roleIds
                  .filter(isValidSnowflakeId)
                  .map((rid) => snowflakeToLong(rid)),
                is_bot: resolved.isBot,
                updated_at: nowSec,
              },
              $setOnInsert: {
                is_guild_owner: false,
              },
            },
            upsert: true,
          },
        });
      }
    }

    if (upserts.length > 0) {
      await db
        .collection("discord_users_cache")
        .bulkWrite(upserts, { ordered: false })
        .catch(() => undefined);
    }
  }

  for (const uid of stillMissingForRest) {
    if (!result.has(uid)) {
      const fallback: HydratedDiscordUser = {
        userId: uid,
        username: `user_${uid.slice(-4)}`,
        globalName: null,
        displayName: `Thành viên #${uid.slice(-4)}`,
        avatarUrl: buildDiscordCdnAvatar(uid, null, 128),
        roleIds: [],
        isGuildOwner: false,
        isBot: false,
        source: "fallback",
      };
      result.set(uid, fallback);
      // Cache negative fallback briefly (20s) so bursts don't re-hit DB repeatedly
      putInMemoryCache(guildId, fallback, 20_000);
    }
  }

  return result;
}

export async function hydrateGuildRoles(
  guildId: string,
  dbArg?: Db,
): Promise<HydratedDiscordRole[]> {
  if (!isValidSnowflakeId(guildId)) return [];
  const db = dbArg ?? (await moonysDb());
  const guildLong = snowflakeToLong(guildId);
  const docs = await db
    .collection<DiscordRolesCacheDoc>("discord_roles_cache")
    .find(
      { guild_id: { $in: [guildLong, guildId] } },
      { projection: { role_id: 1, name: 1, color: 1, position: 1 } },
    )
    .sort({ position: -1 })
    .limit(250)
    .toArray()
    .catch(() => [] as DiscordRolesCacheDoc[]);

  return docs
    .map((doc) => {
      const roleId = anySnowflakeToString(doc.role_id);
      const color = typeof doc.color === "number" && Number.isFinite(doc.color) ? doc.color : 0;
      const colorHex =
        color > 0 ? `#${color.toString(16).padStart(6, "0").toUpperCase()}` : "#9AA5CE";
      return {
        roleId,
        name: String(doc.name || `Role #${roleId.slice(-4)}`),
        color,
        colorHex,
        position: typeof doc.position === "number" ? doc.position : 0,
      };
    })
    .filter((r) => r.name !== "@everyone");
}

export async function searchCachedGuildMembers(params: {
  guildId: string;
  query: string;
  limit?: number;
  db?: Db;
}): Promise<HydratedDiscordUser[]> {
  const q = params.query.trim();
  const limit = Math.max(1, Math.min(25, params.limit ?? 12));
  const db = params.db ?? (await moonysDb());
  const guildMatch = isValidSnowflakeId(params.guildId)
    ? [snowflakeToLong(params.guildId), params.guildId]
    : [params.guildId];

  if (!q) {
    const docs = await db
      .collection<DiscordUsersCacheDoc>("discord_users_cache")
      .find({ guild_id: { $in: guildMatch }, is_bot: { $ne: true } })
      .sort({ updated_at: -1 })
      .limit(limit)
      .toArray()
      .catch(() => [] as DiscordUsersCacheDoc[]);
    const ids = docs.map((d) => anySnowflakeToString(d.user_id)).filter(isValidSnowflakeId);
    const hydrated = await hydrateDiscordUsers(params.guildId, ids, {
      db,
      allowRestFallback: false,
    });
    return ids.map((id) => hydrated.get(id)).filter((u): u is HydratedDiscordUser => Boolean(u));
  }

  if (isValidSnowflakeId(q)) {
    const hydrated = await hydrateDiscordUsers(params.guildId, [q], { db });
    const found = hydrated.get(q);
    return found ? [found] : [];
  }

  const escaped = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const rx = new RegExp(escaped, "i");
  const [cacheHits, oauthHits] = await Promise.all([
    db
      .collection<DiscordUsersCacheDoc>("discord_users_cache")
      .find(
        {
          guild_id: { $in: guildMatch },
          $or: [{ display_name: rx }, { global_name: rx }, { username: rx }],
        },
        { projection: { user_id: 1 } },
      )
      .limit(limit)
      .toArray()
      .catch(() => [] as DiscordUsersCacheDoc[]),
    db
      .collection<LegacyOAuthProfileDoc>("moonys_discord_profiles")
      .find(
        { $or: [{ global_name: rx }, { username: rx }] },
        { projection: { _id: 1 } },
      )
      .limit(limit)
      .toArray()
      .catch(() => [] as LegacyOAuthProfileDoc[]),
  ]);

  const ids = Array.from(
    new Set([
      ...cacheHits.map((d) => anySnowflakeToString(d.user_id)),
      ...oauthHits.map((d) => String(d._id)),
    ]),
  )
    .filter(isValidSnowflakeId)
    .slice(0, limit);

  const map = await hydrateDiscordUsers(params.guildId, ids, {
    db,
    allowRestFallback: false,
  });
  return ids.map((id) => map.get(id)).filter((u): u is HydratedDiscordUser => Boolean(u));
}
