import { createHash, randomInt } from "node:crypto";
import { Long, type ClientSession, type Collection, type Db, type Document } from "mongodb";
import {
  ensureMoonysIndexes,
  mongoClient,
  moonysDb,
  pingDatabase,
  resolveMongoDbName,
} from "../../lib/moonys/mongodb.ts";
import { jsonSafe, snowflakeToLong } from "../../lib/moonys/snowflake.ts";
import { readRawActiveBotBan, type BotBanInfo } from "./bot-ban.ts";
import { hydrateDiscordUsers } from "./discord-profiles.ts";

export {
  ensureMoonysIndexes,
  jsonSafe,
  mongoClient,
  moonysDb,
  pingDatabase,
  resolveMongoDbName,
  snowflakeToLong,
};

export const MOONYS_DEFAULT_OWNER_ID = "914831312295165982";
export const MOONYS_DEFAULT_GUILD_ID = "1363104385135153192";
export const MOONYS_OFFICIAL_GUILD_ID = "1516046884609720350";
export const MOONYS_TESTER_ROLE_ID = "1580944503143923865";
export const INFINITE_RANK_BIGINT = 1n << 60n;
export const INFINITE_RANK_SCORE = Long.fromString(INFINITE_RANK_BIGINT.toString());
export const MAX_ADMIN_AMOUNT = 100_000_000_000;
export const REDEEM_CODE_RE = /^[A-Z0-9_-]{3,32}$/;

const DAILY_BASE = 500;
const DAILY_STREAK_STEP = 100;
const DAILY_STREAK_CAP = 30;
const DAILY_XP = 100;
const DAILY_XP_CAP = 3_600;
const LEVEL_REWARD_PER_LEVEL = 5_000;
const MARRIAGE_DAILY_BONUS = 500;
const WORK_COOLDOWN_SECONDS = 1_800;

const JOB_TITLES_VI = [
  "Thực tập sinh Ánh Trăng",
  "Thợ thủ công Moonys",
  "Chuyên gia Ngân Hà",
  "Bậc thầy Vũ Trụ",
] as const;

const HOUSE_TIER_NAMES_VI = [
  "Chưa có tổ ấm",
  "Nhà Gỗ Ấm Áp",
  "Căn Hộ Ánh Trăng",
  "Biệt Thự Sân Vườn",
  "Lâu Đài Pha Lê",
  "Cung Điện Ngân Hà",
] as const;

export type MoonysRole =
  | "OWNER_BOT"
  | "OWNER_SERVER"
  | "BOT_ADMIN"
  | "EVENT_MANAGER"
  | "TESTER"
  | "MEMBER";

export type RoleBadgeTone = "gold" | "lavender" | "emerald" | "cyan" | "neutral";

export type StoredRecordDoc = {
  _id: string;
  guild: Long | number;
  bucket: string;
  key: Long | number;
  score: Long | number;
  body: Document;
  infinite_balance?: boolean;
};

export type DiscordProfileDoc = {
  _id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
  role?: MoonysRole;
  session_version?: string;
  updated_at: Date;
  last_login_at?: Date;
};

export type DiscordGuildSummary = {
  id: string;
  name?: string;
  owner?: boolean;
  permissions?: string;
};

export function getOwnerBotId(): string {
  return (process.env.MOONYS_OWNER_ID || MOONYS_DEFAULT_OWNER_ID).trim();
}

export function getConfiguredGuildId(): string {
  return (process.env.MOONYS_GUILD_ID || MOONYS_DEFAULT_GUILD_ID).trim();
}

export function isValidSnowflake(value: unknown): value is string {
  if (typeof value !== "string" || !/^[1-9]\d{16,19}$/.test(value)) return false;
  try {
    return BigInt(value) <= 9223372036854775807n;
  } catch {
    return false;
  }
}

export function longToString(value: unknown): string {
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

export function asSignedInt(value: unknown, fallback = 0): number {
  if (Long.isLong(value)) {
    const num = Number(value.toString());
    if (!Number.isSafeInteger(num)) {
      throw new RangeError("Giá trị số nguyên vượt giới hạn an toàn JS.");
    }
    return num;
  }
  if (typeof value === "bigint") {
    const num = Number(value);
    if (!Number.isSafeInteger(num)) {
      throw new RangeError("Giá trị số nguyên vượt giới hạn an toàn JS.");
    }
    return num;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const truncated = Math.trunc(value);
    if (!Number.isSafeInteger(truncated)) {
      throw new RangeError("Giá trị số nguyên vượt giới hạn an toàn JS.");
    }
    return truncated;
  }
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    const num = Number(value.trim());
    if (Number.isSafeInteger(num)) return num;
  }
  return fallback;
}

export function asNonNegInt(value: unknown, fallback = 0): number {
  return Math.max(0, asSignedInt(value, fallback));
}

function asGiftcodeMaxUses(value: unknown): number {
  if (value === undefined || value === null) return 0;
  if (Long.isLong(value)) {
    if (value.lessThanOrEqual(Long.ZERO)) return 0;
    const big = BigInt(value.toString());
    return big > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(big);
  }
  if (typeof value === "bigint") {
    if (value <= 0n) return 0;
    return value > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(value);
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const truncated = Math.trunc(value);
    if (truncated <= 0) return 0;
    return Math.min(Number.MAX_SAFE_INTEGER, truncated);
  }
  if (typeof value === "string" && /^-?\d+$/.test(value.trim())) {
    const big = BigInt(value.trim());
    if (big <= 0n) return 0;
    return big > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(big);
  }
  return 1;
}

export function recordDocId(bucket: string, guildId: string | number, key: string | number = 0): string {
  return `${bucket}/${guildId}/${key}`;
}

export function isAdminRole(role: string | null | undefined): boolean {
  return (
    role === "OWNER_BOT" ||
    role === "OWNER_SERVER" ||
    role === "BOT_ADMIN" ||
    role === "EVENT_MANAGER" ||
    role === "owner" ||
    role === "staff"
  );
}

export function normalizeRoleTier(role: string | null | undefined): MoonysRole {
  if (role === "OWNER_BOT" || role === "owner") return "OWNER_BOT";
  if (role === "OWNER_SERVER") return "OWNER_SERVER";
  if (role === "BOT_ADMIN" || role === "staff") return "BOT_ADMIN";
  if (role === "EVENT_MANAGER") return "EVENT_MANAGER";
  if (role === "TESTER") return "TESTER";
  return "MEMBER";
}

export function roleBadgeMeta(role: string | null | undefined): {
  tier: MoonysRole;
  label: string;
  tone: RoleBadgeTone;
} {
  const tier = normalizeRoleTier(role);
  if (tier === "OWNER_BOT") {
    return { tier, label: "👑 Owner BOT", tone: "gold" };
  }
  if (tier === "OWNER_SERVER") {
    return { tier, label: "👑 Owner Server", tone: "gold" };
  }
  if (tier === "BOT_ADMIN") {
    return { tier, label: "🛡️ Admin", tone: "lavender" };
  }
  if (tier === "EVENT_MANAGER") {
    return { tier, label: "🎁 Quản Lý Sự Kiện", tone: "emerald" };
  }
  if (tier === "TESTER") {
    return { tier, label: "Tester", tone: "cyan" };
  }
  return { tier, label: "🌙 Thành Viên", tone: "neutral" };
}

export function rolePlainLabel(role: string | null | undefined): string {
  const tier = normalizeRoleTier(role);
  switch (tier) {
    case "OWNER_BOT":
      return "Owner BOT";
    case "OWNER_SERVER":
      return "Owner Server";
    case "BOT_ADMIN":
      return "Admin";
    case "EVENT_MANAGER":
      return "Quản Lý Sự Kiện";
    case "TESTER":
      return "Tester";
    default:
      return "Thành Viên";
  }
}

export function vnDateStr(nowSec = Math.floor(Date.now() / 1000)): string {
  const shiftedMs = (Math.floor(nowSec) + 7 * 3600) * 1000;
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

export function vnYesterdayStr(nowSec = Math.floor(Date.now() / 1000)): string {
  return vnDateStr(Math.floor(nowSec) - 86400);
}

export function vnNextMidnightTs(nowSec = Math.floor(Date.now() / 1000)): number {
  const datePart = vnDateStr(nowSec);
  const [y, m, d] = datePart.split("-").map(Number);
  const nextUtcMidnightMs = Date.UTC(y, m - 1, d + 1, 0, 0, 0) - 7 * 3600 * 1000;
  return Math.floor(nextUtcMidnightMs / 1000);
}

export function xpNeededForLevel(level: number): number {
  const lv = Math.max(1, Math.trunc(level));
  return 5 * lv * lv + 50 * lv + 100;
}

export function totalXpForLevel(level: number): number {
  const lv = Math.max(1, Math.trunc(level));
  const n = lv - 1;
  if (n <= 0) return 0;
  return Math.floor((5 * n * (n + 1) * (2 * n + 1)) / 6) + 25 * n * (n + 1) + 100 * n;
}

export function levelForCumulativeXp(totalXp: number): number {
  const xp = Math.max(0, Math.trunc(totalXp));
  let low = 0;
  let high = 1;
  const totalFor = (lv: number) =>
    lv <= 0
      ? 0
      : Math.floor((5 * lv * (lv - 1) * (2 * lv - 1)) / 6) + 25 * lv * (lv - 1) + 100 * lv;
  while (totalFor(high) <= xp) high *= 2;
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);
    if (totalFor(mid) <= xp) low = mid;
    else high = mid;
  }
  return low;
}

export function levelUpReward(newLevel: number): {
  coins: number;
  lootboxes: number;
  crates: number;
} {
  const lv = Math.max(1, Math.trunc(newLevel));
  return {
    coins: LEVEL_REWARD_PER_LEVEL * lv,
    lootboxes: lv,
    crates: lv,
  };
}

export function evaluateDebtClearance(
  oldWallet: number,
  oldInfinite: boolean,
  newWallet: number,
  newInfinite: boolean,
): boolean {
  return !oldInfinite && oldWallet < 0 && (newInfinite || newWallet >= 0);
}

export function formatMoonCoin(wallet: number, infinite = false): string {
  if (infinite) return "∞ MoonCoin (Vô Cực)";
  const val = Math.trunc(wallet);
  if (val < 0) return `${val.toLocaleString("vi-VN")} MoonCoin 🔴 (Đang nợ)`;
  return `${val.toLocaleString("vi-VN")} MoonCoin`;
}

export function normalizeRedeemCode(raw: string): string {
  return String(raw || "").trim().toUpperCase();
}

export function redeemCodeKeyBigInt(rawCode: string): bigint {
  const normalized = normalizeRedeemCode(rawCode);
  const digest = createHash("sha256").update(normalized, "utf8").digest();
  const val = digest.readBigUInt64BE(0) & 0x7fff_ffff_ffff_ffffn;
  return val === 0n ? 1n : val;
}

export function redeemCodeKeyLong(rawCode: string): Long {
  return Long.fromString(redeemCodeKeyBigInt(rawCode).toString());
}

export function discordAvatarUrl(
  userId: string,
  avatarHash?: string | null,
  size = 256,
): string {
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

export function ringPresentation(
  rawRing: string | null | undefined,
  isOwnerCouple: boolean,
): {
  key: string;
  name: string;
  icon: string;
  isRoyalGold: boolean;
} {
  const cleaned = String(rawRing || "ring").trim();
  if (cleaned === "owner_bot" || cleaned === "👑 Nhẫn Owner BOT") {
    return {
      key: "owner_bot",
      name: "Nhẫn Owner BOT",
      icon: "👑",
      isRoyalGold: true,
    };
  }
  switch (cleaned) {
    case "diamond_ring":
      return { key: "diamond_ring", name: "Nhẫn Kim Cương", icon: "💎", isRoyalGold: isOwnerCouple };
    case "gold_ring":
      return { key: "gold_ring", name: "Nhẫn Vàng", icon: "🥇", isRoyalGold: isOwnerCouple };
    case "silver_ring":
      return { key: "silver_ring", name: "Nhẫn Bạc", icon: "🥈", isRoyalGold: isOwnerCouple };
    default:
      if (isOwnerCouple) {
        return {
          key: "owner_bot",
          name: "Nhẫn Owner BOT",
          icon: "👑",
          isRoyalGold: true,
        };
      }
      return { key: "ring", name: "Nhẫn Cưới Ánh Trăng", icon: "💍", isRoyalGold: false };
  }
}

export function houseTierName(tier: number): string {
  const idx = Math.max(0, Math.min(HOUSE_TIER_NAMES_VI.length - 1, Math.trunc(tier)));
  return HOUSE_TIER_NAMES_VI[idx];
}

let ledgerSeq = 1;
function nextLedgerId(): number {
  const ms = BigInt(Date.now()) & ((1n << 40n) - 1n);
  ledgerSeq = (ledgerSeq + 1) & 0xfff;
  return Number((ms << 12n) | BigInt(ledgerSeq));
}

let cachedResolvedGuild: { value: string; expiresAt: number } | null = null;

export async function resolveActiveGuildId(
  requested?: string | null,
  dbArg?: Db,
): Promise<string> {
  if (requested && isValidSnowflake(requested.trim())) {
    return requested.trim();
  }
  const now = Date.now();
  if (!dbArg && cachedResolvedGuild && cachedResolvedGuild.expiresAt > now) {
    return cachedResolvedGuild.value;
  }
  const configured = getConfiguredGuildId();
  try {
    const db = dbArg ?? (await moonysDb());
    const records = db.collection<StoredRecordDoc>("records");
    const exact = await records.findOne(
      { _id: recordDocId("config", configured, 0) },
      { projection: { _id: 1 } },
    );
    if (exact) {
      if (!dbArg) cachedResolvedGuild = { value: configured, expiresAt: now + 60_000 };
      return configured;
    }

    const fallbackConfig = await records.findOne(
      { bucket: "config" },
      { projection: { guild: 1 } },
    );
    if (fallbackConfig?.guild) {
      const resolved = longToString(fallbackConfig.guild);
      if (isValidSnowflake(resolved)) {
        if (!dbArg) cachedResolvedGuild = { value: resolved, expiresAt: now + 60_000 };
        return resolved;
      }
    }

    const fallbackWallet = await records.findOne(
      { bucket: "wallet" },
      { projection: { guild: 1 } },
    );
    if (fallbackWallet?.guild) {
      const resolved = longToString(fallbackWallet.guild);
      if (isValidSnowflake(resolved)) {
        if (!dbArg) cachedResolvedGuild = { value: resolved, expiresAt: now + 60_000 };
        return resolved;
      }
    }
  } catch {
    return configured;
  }
  if (!dbArg) cachedResolvedGuild = { value: configured, expiresAt: now + 60_000 };
  return configured;
}

export async function getBotAdminIds(dbArg?: Db): Promise<Set<string>> {
  const db = dbArg ?? (await moonysDb());
  const doc = await db
    .collection<StoredRecordDoc>("records")
    .findOne({ _id: "bot_settings/0/0" }, { projection: { "body.bot_admin_ids": 1 } });
  const rawList = Array.isArray(doc?.body?.bot_admin_ids) ? doc.body.bot_admin_ids : [];
  return new Set(rawList.map(longToString).filter((id) => id !== "0"));
}

export async function resolveDiscordRbacRole(params: {
  discordId: string;
  guilds?: DiscordGuildSummary[];
  db?: Db;
}): Promise<MoonysRole> {
  const { discordId, guilds = [] } = params;
  if (discordId === getOwnerBotId()) {
    return "OWNER_BOT";
  }
  const db = params.db ?? (await moonysDb());
  const configuredGuild = getConfiguredGuildId();
  const activeGuild = await resolveActiveGuildId(null, db);

  const ownsOfficialGuild = guilds.some(
    (g) =>
      (g.id === configuredGuild ||
        g.id === activeGuild ||
        g.id === MOONYS_OFFICIAL_GUILD_ID) &&
      g.owner === true,
  );
  if (ownsOfficialGuild) {
    return "OWNER_SERVER";
  }

  const [botAdmins, dashUser, configDoc, hydratedMap] = await Promise.all([
    getBotAdminIds(db),
    db.collection("dashboard_users").findOne(
      { discord_id: discordId },
      { projection: { role: 1 } },
    ),
    db
      .collection<StoredRecordDoc>("records")
      .findOne(
        { _id: recordDocId("config", activeGuild, 0) },
        {
          projection: {
            "body.staff_roles": 1,
            "body.event_manager_user_ids": 1,
            "body.event_manager_role_ids": 1,
          },
        },
      ),
    hydrateDiscordUsers(activeGuild, [discordId], {
      db,
      allowRestFallback: false,
    }),
  ]);

  const member = hydratedMap.get(discordId);
  if (member?.isGuildOwner || dashUser?.role === "OWNER_SERVER") {
    return "OWNER_SERVER";
  }

  const memberRoles = new Set((member?.roleIds ?? []).map(longToString));
  const staffRoles = Array.isArray(configDoc?.body?.staff_roles)
    ? configDoc.body.staff_roles.map(longToString)
    : [];
  const hasStaffRole = staffRoles.some((rid) => memberRoles.has(rid));

  if (
    botAdmins.has(discordId) ||
    hasStaffRole ||
    (dashUser && ["owner", "staff", "BOT_ADMIN", "OWNER_BOT"].includes(String(dashUser.role || "")))
  ) {
    return "BOT_ADMIN";
  }

  const emUsers = new Set(
    Array.isArray(configDoc?.body?.event_manager_user_ids)
      ? configDoc.body.event_manager_user_ids.map(longToString)
      : [],
  );
  const emRoles = Array.isArray(configDoc?.body?.event_manager_role_ids)
    ? configDoc.body.event_manager_role_ids.map(longToString)
    : [];
  if (emUsers.has(discordId) || emRoles.some((rid) => memberRoles.has(rid))) {
    return "EVENT_MANAGER";
  }
  if (memberRoles.has(MOONYS_TESTER_ROLE_ID) || dashUser?.role === "TESTER") {
    return "TESTER";
  }
  return "MEMBER";
}

export async function upsertDiscordProfile(
  profile: {
    discordId: string;
    username: string;
    globalName?: string | null;
    avatar?: string | null;
    role?: MoonysRole;
    sessionVersion?: string;
  },
  dbArg?: Db,
): Promise<void> {
  const db = dbArg ?? (await moonysDb());
  const now = new Date();
  const setFields: Record<string, unknown> = {
    username: profile.username.slice(0, 64),
    global_name: profile.globalName ? profile.globalName.slice(0, 64) : null,
    avatar: profile.avatar ?? null,
    updated_at: now,
  };
  if (profile.role) setFields.role = profile.role;
  if (profile.sessionVersion) {
    setFields.session_version = profile.sessionVersion;
    setFields.last_login_at = now;
  }
  await db
    .collection<DiscordProfileDoc>("moonys_discord_profiles")
    .updateOne({ _id: profile.discordId }, { $set: setFields }, { upsert: true });
}

export async function getDiscordProfilesMap(
  userIds: string[],
  dbArg?: Db,
  guildIdArg?: string | null,
): Promise<
  Map<
    string,
    {
      userId: string;
      username: string;
      displayName: string;
      avatarUrl: string;
    }
  >
> {
  const unique = Array.from(new Set(userIds.filter((id) => isValidSnowflake(id))));
  const map = new Map<
    string,
    { userId: string; username: string; displayName: string; avatarUrl: string }
  >();
  if (unique.length === 0) return map;

  const db = dbArg ?? (await moonysDb());
  const guildId = guildIdArg || (await resolveActiveGuildId(null, db));
  const hydrated = await hydrateDiscordUsers(guildId, unique, { db });

  for (const [uid, entry] of hydrated.entries()) {
    map.set(uid, {
      userId: uid,
      username: entry.username,
      displayName: entry.displayName,
      avatarUrl: entry.avatarUrl,
    });
  }
  return map;
}

export type LiveMarriageInfo = {
  coupleId: string;
  partnerId: string;
  partnerName: string;
  partnerAvatarUrl: string;
  marriedAt: number;
  daysTogether: number;
  lovePoints: number;
  loveStreak: number;
  coupleBank: number;
  houseTier: number;
  houseName: string;
  ringKey: string;
  ringName: string;
  ringIcon: string;
  isRoyalGold: boolean;
};

export type LiveUserProfile = {
  guildId: string;
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string;
  role: MoonysRole;
  roleLabel: string;
  isTester: boolean;
  hasTesterRole: boolean;
  canAccessBetaFeatures: boolean;
  roleBadge: { tier: MoonysRole; label: string; tone: RoleBadgeTone };
  wallet: number;
  infiniteBalance: boolean;
  formattedWallet: string;
  inDebt: boolean;
  debtAmount: number;
  bank: number;
  level: number;
  xp: number;
  infiniteExp: boolean;
  xpRequired: number;
  xpProgressPercent: number;
  totalMessages: number;
  voiceMinutes: number;
  dailyStreak: number;
  dailyClaimedToday: boolean;
  dailyNextResetTs: number;
  workJobs: number;
  workTierTitle: string;
  workReadyAtTs: number;
  workCooldownRemainingSec: number;
  lootboxes: number;
  weaponCrates: number;
  winter: {
    snowflakes: number;
    snowflakesDonated: number;
    snowballsHit: number;
    vipFrostFrame: boolean;
    boughtEventRole: boolean;
  };
  marriage: LiveMarriageInfo | null;
  uno: LiveUnoStats;
  gameHub: LiveGameHubStats;
  loans: LiveUserLoan[];
  botBan: BotBanInfo | null;
};

export type LiveGameHubStats = {
  chessElo: number;
  chessGames: number;
  chessWins: number;
  chessLosses: number;
  chessDraws: number;
  caroGames: number;
  caroWins: number;
  connect4Games: number;
  connect4Wins: number;
  best2048: number;
  best2048Tile: number;
  games2048: number;
};

export type LiveUserLoan = {
  loanId: string;
  principal: number;
  remaining: number;
  reason: string | null;
  createdAt: number;
  dueAt: number;
  warned24h: boolean;
  status: "active" | "overdue";
};

export type LiveUnoStats = {
  games: number;
  wins: number;
  points: number;
  catches: number;
  challengesWon: number;
  winRatePercent: number;
};

export type UnoStatsDoc = {
  _id: string;
  guild_id?: Long | number;
  userIdStr?: string;
  user_id?: Long | number;
  uno_games?: number;
  uno_wins?: number;
  uno_points?: number;
  uno_uno_catches?: number;
  uno_challenges_won?: number;
  chess_elo?: number;
  chess_games?: number;
  chess_wins?: number;
  chess_losses?: number;
  chess_draws?: number;
  caro_games?: number;
  caro_wins?: number;
  connect4_games?: number;
  connect4_wins?: number;
  best_2048?: number;
  best_2048_tile?: number;
  games_2048?: number;
};

export function decodeGameHubStats(doc: Partial<UnoStatsDoc> | null | undefined): LiveGameHubStats {
  const rawElo = asSignedInt(doc?.chess_elo, 0);
  return {
    chessElo: rawElo > 0 ? rawElo : 1200,
    chessGames: asNonNegInt(doc?.chess_games, 0),
    chessWins: asNonNegInt(doc?.chess_wins, 0),
    chessLosses: asNonNegInt(doc?.chess_losses, 0),
    chessDraws: asNonNegInt(doc?.chess_draws, 0),
    caroGames: asNonNegInt(doc?.caro_games, 0),
    caroWins: asNonNegInt(doc?.caro_wins, 0),
    connect4Games: asNonNegInt(doc?.connect4_games, 0),
    connect4Wins: asNonNegInt(doc?.connect4_wins, 0),
    best2048: asNonNegInt(doc?.best_2048, 0),
    best2048Tile: asNonNegInt(doc?.best_2048_tile, 0),
    games2048: asNonNegInt(doc?.games_2048, 0),
  };
}

export function decodeUnoStats(doc: Partial<UnoStatsDoc> | null | undefined): LiveUnoStats {
  const games = asNonNegInt(doc?.uno_games, 0);
  const wins = asNonNegInt(doc?.uno_wins, 0);
  return {
    games,
    wins,
    points: asNonNegInt(doc?.uno_points, 0),
    catches: asNonNegInt(doc?.uno_uno_catches, 0),
    challengesWon: asNonNegInt(doc?.uno_challenges_won, 0),
    winRatePercent: games > 0 ? Math.round((wins / games) * 100) : 0,
  };
}

function decodeWalletState(doc: StoredRecordDoc | null) {
  const body = doc?.body ?? {};
  const rawWallet = body.wallet ?? body.balance ?? 0;
  const wallet = asSignedInt(rawWallet, 0);
  const infiniteBalance = Boolean(body.infinite_balance || doc?.infinite_balance);
  const bank = asNonNegInt(body.bank, 0);
  const level = Math.max(1, asNonNegInt(body.level, 1));
  const xp = asNonNegInt(body.xp, 0);
  const infiniteExp = Boolean(body.infinite_exp);
  const dailyStreak = Math.max(
    asNonNegInt(body.daily_streak, 0),
    asNonNegInt(body.streak, 0),
  );
  const dailyDayVn = typeof body.daily_day_vn === "string" ? body.daily_day_vn : "";
  const timers =
    body.timers && typeof body.timers === "object"
      ? (body.timers as Record<string, unknown>)
      : {};
  const jobs = asNonNegInt(body.jobs, 0);
  const coupleId = body.couple ? longToString(body.couple) : "0";
  const lootboxes = asNonNegInt(body.lootboxes, 0);
  const weaponCrates = asNonNegInt(body.weapon_crates, 0);

  return {
    body,
    wallet,
    infiniteBalance,
    bank,
    level,
    xp,
    infiniteExp,
    dailyStreak,
    dailyDayVn,
    timers,
    jobs,
    coupleId,
    lootboxes,
    weaponCrates,
  };
}

export async function getLiveUserProfile(params: {
  userId: string;
  guildId?: string | null;
  sessionRole?: MoonysRole | null;
  fallbackName?: string;
  fallbackAvatarUrl?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<LiveUserProfile> {
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const { userId } = params;
  const records = db.collection<StoredRecordDoc>("records");

  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);

  const [
    walletDoc,
    levelDoc,
    winterDoc,
    profileMap,
    botAdmins,
    configDoc,
    unoDoc,
    loanDocs,
    rawBotBan,
  ] = await Promise.all([
      records.findOne({ _id: recordDocId("wallet", guildId, userId) }),
      records.findOne(
        { _id: recordDocId("user_level_data", guildId, userId) },
        {
          projection: {
            "body.xp": 1,
            "body.infinite_exp": 1,
            "body.total_messages": 1,
            "body.voice_minutes": 1,
          },
        },
      ),
      records.findOne(
        { _id: recordDocId("user_winter_data", guildId, userId) },
        {
          projection: {
            "body.snowflakes": 1,
            "body.snowflakes_donated": 1,
            "body.snowballs_hit": 1,
            "body.vip_frost_frame": 1,
            "body.bought_event_role": 1,
          },
        },
      ),
      hydrateDiscordUsers(guildId, [userId], {
        db,
        // Never block /api/auth/me on external Discord REST calls when fallback identity is already known
        allowRestFallback: !params.fallbackName,
      }),
      getBotAdminIds(db),
      records.findOne(
        { _id: recordDocId("config", guildId, 0) },
        {
          projection: {
            "body.staff_roles": 1,
            "body.event_manager_user_ids": 1,
            "body.event_manager_role_ids": 1,
          },
        },
      ),
      db
        .collection<UnoStatsDoc>("user_game_stats")
        .findOne({ _id: `${guildId}:${userId}` })
        .catch(() => null),
      records
        .find(
          {
            guild: guildLong,
            bucket: "user_loan",
            "body.user_id": userLong,
            "body.status": { $in: ["active", "overdue"] },
          },
          {
            projection: {
              key: 1,
              "body.loan_id": 1,
              "body.principal": 1,
              "body.remaining": 1,
              "body.reason": 1,
              "body.created_at": 1,
              "body.due_at": 1,
              "body.warned_24h": 1,
              "body.status": 1,
            },
          },
        )
        .sort({ score: 1, key: 1 })
        .limit(20)
        .toArray()
        .catch(() => [] as StoredRecordDoc[]),
      readRawActiveBotBan({ db, guildId, userId, nowSec }),
    ]);

  const w = decodeWalletState(walletDoc);
  const cachedProfile = profileMap.get(userId);
  const memberRoleSet = new Set((cachedProfile?.roleIds ?? []).map(longToString));
  const hasTesterDiscordRole = memberRoleSet.has(MOONYS_TESTER_ROLE_ID);
  const hasBqtDiscordRole = memberRoleSet.has("1574580603096014910");
  const hasDevDiscordRole = memberRoleSet.has("1574379371177705653");
  const hasManagerDiscordRole = memberRoleSet.has("1574379377607704719");
  const hasStaffDiscordRole = memberRoleSet.has("1574379422499217428");
  const staffRoles = Array.isArray(configDoc?.body?.staff_roles)
    ? configDoc.body.staff_roles.map(longToString)
    : [];
  const emUsers = new Set(
    Array.isArray(configDoc?.body?.event_manager_user_ids)
      ? configDoc.body.event_manager_user_ids.map(longToString)
      : [],
  );
  const emRoles = Array.isArray(configDoc?.body?.event_manager_role_ids)
    ? configDoc.body.event_manager_role_ids.map(longToString)
    : [];

  let resolvedRole: MoonysRole = "MEMBER";
  if (userId === getOwnerBotId()) {
    resolvedRole = "OWNER_BOT";
  } else if (cachedProfile?.isGuildOwner || params.sessionRole === "OWNER_SERVER") {
    resolvedRole = "OWNER_SERVER";
  } else if (
    botAdmins.has(userId) ||
    hasBqtDiscordRole ||
    hasDevDiscordRole ||
    staffRoles.some((rid) => memberRoleSet.has(rid)) ||
    params.sessionRole === "BOT_ADMIN"
  ) {
    resolvedRole = "BOT_ADMIN";
  } else if (
    emUsers.has(userId) ||
    hasManagerDiscordRole ||
    emRoles.some((rid) => memberRoleSet.has(rid)) ||
    params.sessionRole === "EVENT_MANAGER"
  ) {
    resolvedRole = "EVENT_MANAGER";
  } else if (hasTesterDiscordRole || params.sessionRole === "TESTER") {
    resolvedRole = "TESTER";
  }

  const isTester = resolvedRole === "TESTER";
  const hasTesterRole = hasTesterDiscordRole || isTester;
  const canAccessBetaFeatures =
    isAdminRole(resolvedRole) || isTester || hasTesterRole || hasStaffDiscordRole;

  let level = w.level;
  let xp = w.xp;
  const infiniteExp = Boolean(w.infiniteExp || levelDoc?.body?.infinite_exp);
  const totalMessages = asNonNegInt(levelDoc?.body?.total_messages, 0);
  const voiceMinutes = asNonNegInt(levelDoc?.body?.voice_minutes, 0);
  if (levelDoc?.body) {
    const cumulativeXp = asNonNegInt(levelDoc.body.xp, 0);
    const derivedLevel = Math.max(1, levelForCumulativeXp(cumulativeXp));
    if (derivedLevel > level) {
      level = derivedLevel;
      const baseTotal =
        Math.floor((5 * level * (level - 1) * (2 * level - 1)) / 6) +
        25 * level * (level - 1) +
        100 * level;
      xp = Math.max(0, cumulativeXp - baseTotal);
    }
  }
  const xpRequired = xpNeededForLevel(level);
  const xpProgressPercent = infiniteExp
    ? 100
    : Math.min(
        100,
        Math.max(0, Math.round((xp / Math.max(1, xpRequired)) * 100)),
      );

  const todayVn = vnDateStr(nowSec);
  const lastDailyTimer = asNonNegInt(w.timers.daily, 0);
  const effectiveDailyDay =
    w.dailyDayVn || (lastDailyTimer > 0 ? vnDateStr(lastDailyTimer) : "");
  const dailyClaimedToday = effectiveDailyDay === todayVn;
  const dailyNextResetTs = vnNextMidnightTs(nowSec);

  const lastWorkTimer = asNonNegInt(w.timers.work, 0);
  const workReadyAtTs = lastWorkTimer > 0 ? lastWorkTimer + WORK_COOLDOWN_SECONDS : 0;
  const workCooldownRemainingSec = Math.max(0, workReadyAtTs - nowSec);
  const jobTier = Math.min(JOB_TITLES_VI.length - 1, Math.floor(w.jobs / 5));

  let marriage: LiveMarriageInfo | null = null;
  if (w.coupleId && w.coupleId !== "0") {
    const coupleDoc = await records.findOne({
      _id: recordDocId("couple", guildId, w.coupleId),
    });
    if (coupleDoc?.body) {
      const partnersRaw = Array.isArray(coupleDoc.body.partners)
        ? coupleDoc.body.partners.map(longToString)
        : [];
      const partnerId = partnersRaw.find((id) => id !== userId) || partnersRaw[0] || "0";
      const partnerMap =
        partnerId !== "0"
          ? await hydrateDiscordUsers(guildId, [partnerId], { db })
          : new Map();
      const partnerProfile = partnerMap.get(partnerId);

      const ownerBotId = getOwnerBotId();
      const isOwnerCouple =
        partnersRaw.includes(ownerBotId) ||
        coupleDoc.body.ring === "owner_bot" ||
        coupleDoc.body.ring === "👑 Nhẫn Owner BOT";
      const ringMeta = ringPresentation(
        typeof coupleDoc.body.ring === "string" ? coupleDoc.body.ring : "ring",
        isOwnerCouple && !Boolean(coupleDoc.body.ring_customized),
      );
      const marriedAt = asNonNegInt(coupleDoc.body.married_at, 0);
      const daysTogether =
        marriedAt > 0 ? Math.max(1, Math.floor((nowSec - marriedAt) / 86400) + 1) : 1;
      const houseTier = isOwnerCouple
        ? Math.max(5, asNonNegInt(coupleDoc.body.tier, 5))
        : asNonNegInt(coupleDoc.body.tier, 0);

      marriage = {
        coupleId: w.coupleId,
        partnerId,
        partnerName:
          partnerProfile?.displayName ||
          (partnerId !== "0" ? `Thành viên #${partnerId.slice(-4)}` : "Người thương"),
        partnerAvatarUrl:
          partnerProfile?.avatarUrl || discordAvatarUrl(partnerId, null),
        marriedAt,
        daysTogether,
        lovePoints: isOwnerCouple
          ? Math.max(999_999, asNonNegInt(coupleDoc.body.love_points, 0))
          : asNonNegInt(coupleDoc.body.love_points, 0),
        loveStreak: isOwnerCouple
          ? Math.max(365, asNonNegInt(coupleDoc.body.streak, 0))
          : asNonNegInt(coupleDoc.body.streak, 0),
        coupleBank: asNonNegInt(coupleDoc.body.bank, 0),
        houseTier,
        houseName: houseTierName(houseTier),
        ringKey: ringMeta.key,
        ringName: ringMeta.name,
        ringIcon: ringMeta.icon,
        isRoyalGold: ringMeta.isRoyalGold,
      };
    }
  }

  const inDebt = !w.infiniteBalance && w.wallet < 0;
  const loans: LiveUserLoan[] = loanDocs.map((doc) => {
    const b = doc.body ?? {};
    const rawStatus = String(b.status || "active").toLowerCase();
    return {
      loanId: String(b.loan_id || longToString(doc.key)),
      principal: asNonNegInt(b.principal, 0),
      remaining: asNonNegInt(b.remaining, 0),
      reason: typeof b.reason === "string" && b.reason.trim() ? b.reason.trim() : null,
      createdAt: asNonNegInt(b.created_at, 0),
      dueAt: asNonNegInt(b.due_at, 0),
      warned24h: Boolean(b.warned_24h),
      status: rawStatus === "overdue" ? "overdue" : "active",
    };
  });

  return {
    guildId,
    userId,
    username:
      cachedProfile && cachedProfile.source !== "fallback"
        ? cachedProfile.username
        : params.fallbackName || cachedProfile?.username || `user_${userId.slice(-4)}`,
    displayName:
      cachedProfile && cachedProfile.source !== "fallback"
        ? cachedProfile.displayName
        : params.fallbackName || cachedProfile?.displayName || `Thành viên #${userId.slice(-4)}`,
    avatarUrl:
      cachedProfile && cachedProfile.source !== "fallback"
        ? cachedProfile.avatarUrl
        : params.fallbackAvatarUrl || cachedProfile?.avatarUrl || discordAvatarUrl(userId, null),
    role: resolvedRole,
    roleLabel: rolePlainLabel(resolvedRole),
    isTester,
    hasTesterRole,
    canAccessBetaFeatures,
    roleBadge: roleBadgeMeta(resolvedRole),
    wallet: w.wallet,
    infiniteBalance: w.infiniteBalance,
    formattedWallet: formatMoonCoin(w.wallet, w.infiniteBalance),
    inDebt,
    debtAmount: inDebt ? Math.abs(w.wallet) : 0,
    bank: w.bank,
    level,
    xp,
    infiniteExp,
    xpRequired,
    xpProgressPercent,
    totalMessages,
    voiceMinutes,
    dailyStreak: w.dailyStreak,
    dailyClaimedToday,
    dailyNextResetTs,
    workJobs: w.jobs,
    workTierTitle: JOB_TITLES_VI[jobTier],
    workReadyAtTs,
    workCooldownRemainingSec,
    lootboxes: w.lootboxes,
    weaponCrates: w.weaponCrates,
    winter: {
      snowflakes: asNonNegInt(winterDoc?.body?.snowflakes, 0),
      snowflakesDonated: asNonNegInt(winterDoc?.body?.snowflakes_donated, 0),
      snowballsHit: asNonNegInt(winterDoc?.body?.snowballs_hit, 0),
      vipFrostFrame: Boolean(winterDoc?.body?.vip_frost_frame),
      boughtEventRole: Boolean(winterDoc?.body?.bought_event_role),
    },
    marriage,
    uno: decodeUnoStats(unoDoc),
    gameHub: decodeGameHubStats(unoDoc),
    loans,
    botBan:
      resolvedRole === "OWNER_BOT" || resolvedRole === "OWNER_SERVER"
        ? null
        : rawBotBan,
  };
}

function buildDefaultWalletBody(guildLong: Long, userLong: Long): Document {
  return {
    guild_id: guildLong,
    id: userLong,
    balance: 0,
    wallet: 0,
    infinite_balance: false,
    bank: 0,
    essence: 0,
    lootboxes: 0,
    weapon_crates: 0,
    weapon_shards: 0,
    xp: 0,
    level: 1,
    infinite_exp: false,
    xp_day_vn: "",
    xp_today: 0,
    chat_first_day_vn: "",
    xp_banned_until: 0,
    last_xp_at: 0,
    last_say_at: 0,
    daily_day_vn: "",
    daily_streak: 0,
    hunt_boxes_day_vn: "",
    hunt_boxes_today: 0,
    battle_crates_day_vn: "",
    battle_crates_today: 0,
    give_day_vn: "",
    give_sent_today: 0,
    give_recv_today: 0,
    cookies_received: 0,
    cookie_sent_day_vn: "",
    work_xp: 0,
    work_level: 1,
    luck_points: 0,
    game_token: "",
    cookies: 0,
    quest_date: "",
    quests: [],
    activity: {},
    quest_claims: [],
    daily_given_amount: 0,
    daily_received_amount: 0,
    daily_limit_date: "",
    inventory: {},
    pending_drops: {},
    timers: {},
    streak: 0,
    jobs: 0,
    couple: 0,
    color_role: 0,
  };
}

function applyXpToWalletBody(
  body: Document,
  rawXp: number,
  nowSec: number,
  clampDaily: boolean,
): {
  xpAdded: number;
  levelsGained: number[];
  coinsRewarded: number;
  boxesRewarded: number;
  cratesRewarded: number;
} {
  const todayVn = vnDateStr(nowSec);
  if (Boolean(body.infinite_exp)) {
    return {
      xpAdded: 0,
      levelsGained: [],
      coinsRewarded: 0,
      boxesRewarded: 0,
      cratesRewarded: 0,
    };
  }
  if (body.xp_day_vn !== todayVn) {
    body.xp_day_vn = todayVn;
    body.xp_today = 0;
    if (body.chat_first_day_vn !== todayVn) {
      body.chat_first_day_vn = `pending:${todayVn}`;
    }
  }
  const baseXp = Math.max(0, Math.trunc(rawXp));
  let xpAdded = baseXp;
  if (clampDaily) {
    const remaining = Math.max(0, DAILY_XP_CAP - asNonNegInt(body.xp_today, 0));
    xpAdded = Math.min(baseXp, remaining);
    body.xp_today = asNonNegInt(body.xp_today, 0) + xpAdded;
  }

  let currentXp = asNonNegInt(body.xp, 0) + xpAdded;
  let currentLevel = Math.max(1, asNonNegInt(body.level, 1));
  const levelsGained: number[] = [];
  let coinsRewarded = 0;
  let boxesRewarded = 0;
  let cratesRewarded = 0;

  while (currentXp >= xpNeededForLevel(currentLevel)) {
    currentXp -= xpNeededForLevel(currentLevel);
    currentLevel += 1;
    const reward = levelUpReward(currentLevel);
    levelsGained.push(currentLevel);
    coinsRewarded += reward.coins;
    boxesRewarded += reward.lootboxes;
    cratesRewarded += reward.crates;
  }

  body.xp = currentXp;
  body.level = currentLevel;
  if (coinsRewarded > 0) {
    const nextCash = asSignedInt(body.wallet ?? body.balance, 0) + coinsRewarded;
    body.wallet = nextCash;
    body.balance = nextCash;
  }
  if (boxesRewarded > 0) {
    body.lootboxes = asNonNegInt(body.lootboxes, 0) + boxesRewarded;
  }
  if (cratesRewarded > 0) {
    body.weapon_crates = asNonNegInt(body.weapon_crates, 0) + cratesRewarded;
  }

  return {
    xpAdded,
    levelsGained,
    coinsRewarded,
    boxesRewarded,
    cratesRewarded,
  };
}

async function upsertRecord(
  records: Collection<StoredRecordDoc>,
  doc: StoredRecordDoc,
  session?: ClientSession,
): Promise<void> {
  const { _id, ...withoutId } = doc;
  await records.replaceOne({ _id }, withoutId, { upsert: true, session });
}

export async function hasOverdueUserLoan(params: {
  db: Db;
  guildId: string;
  userId: string;
  nowSec?: number;
}): Promise<boolean> {
  if (!isValidSnowflake(params.guildId) || !isValidSnowflake(params.userId)) return false;
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const guildLong = snowflakeToLong(params.guildId);
  const userLong = snowflakeToLong(params.userId);
  const docs = await params.db
    .collection<StoredRecordDoc>("records")
    .find(
      {
        guild: guildLong,
        bucket: "user_loan",
        "body.user_id": userLong,
        "body.status": { $in: ["active", "overdue"] },
      },
      { projection: { "body.status": 1, "body.due_at": 1, "body.remaining": 1 } },
    )
    .limit(10)
    .toArray()
    .catch(() => [] as StoredRecordDoc[]);

  return docs.some((doc) => {
    const b = doc.body ?? {};
    const remaining = asNonNegInt(b.remaining, 1);
    if (remaining <= 0) return false;
    const status = String(b.status || "").toLowerCase();
    if (status === "overdue") return true;
    const dueAt = asNonNegInt(b.due_at, 0);
    return status === "active" && dueAt > 0 && nowSec >= dueAt;
  });
}

export async function markUserLoansRepaidInRecords(
  records: Collection<StoredRecordDoc>,
  guildLong: Long,
  userLong: Long,
  session?: ClientSession,
): Promise<number> {
  const activeLoans = await records
    .find(
      {
        guild: guildLong,
        bucket: "user_loan",
        "body.user_id": userLong,
        "body.status": { $in: ["active", "overdue"] },
      },
      { session },
    )
    .toArray()
    .catch(() => [] as StoredRecordDoc[]);
  let updated = 0;
  for (const doc of activeLoans) {
    const nextBody: Document = {
      ...(doc.body ?? {}),
      status: "repaid",
      remaining: 0,
    };
    await upsertRecord(
      records,
      {
        ...doc,
        score: 0,
        body: nextBody,
      },
      session,
    );
    updated += 1;
  }
  return updated;
}

async function writeLedgerEntry(
  records: Collection<StoredRecordDoc>,
  params: {
    guildId: string;
    guildLong: Long;
    userLong: Long;
    delta: number;
    account?: "wallet" | "bank";
    reason: string;
    balanceAfter: number;
    ts: number;
  },
  session?: ClientSession,
): Promise<void> {
  if (params.delta === 0) return;
  const id = nextLedgerId();
  const stamp = Math.max(1, Math.floor(params.ts));
  await upsertRecord(
    records,
    {
      _id: recordDocId("economy_ledger", params.guildId, id),
      guild: params.guildLong,
      bucket: "economy_ledger",
      key: id,
      score: stamp,
      body: {
        guild_id: params.guildLong,
        id,
        user_id: params.userLong,
        delta: Math.trunc(params.delta),
        account: params.account ?? "wallet",
        reason: params.reason.slice(0, 120),
        balance_after: Math.trunc(params.balanceAfter),
        ts: stamp,
      },
    },
    session,
  );
}

async function runInMongoSession<T>(
  work: (db: Db, session: ClientSession | undefined) => Promise<T>,
  injectedDb?: Db,
): Promise<T> {
  if (injectedDb) {
    return work(injectedDb, undefined);
  }
  const [client, db] = await Promise.all([mongoClient(), moonysDb()]);
  const session = client.startSession();
  try {
    let output!: T;
    await session.withTransaction(async () => {
      output = await work(db, session);
    });
    return output;
  } finally {
    await session.endSession();
  }
}

export type DailyClaimResult =
  | {
      status: "cooldown";
      nextResetTs: number;
    }
  | {
      status: "ok";
      streak: number;
      baseCoins: number;
      houseBonus: number;
      coupleDailyBonus: number;
      levelUpCoins: number;
      totalCoinsAdded: number;
      xpAdded: number;
      boxKind: "lootbox" | "crate";
      walletAfter: number;
      infiniteBalance: boolean;
      debt_cleared: boolean;
      nextResetTs: number;
    };

export async function claimDailyAtomic(params: {
  userId: string;
  guildId?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<DailyClaimResult> {
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const todayVn = vnDateStr(nowSec);
  const yesterdayVn = vnYesterdayStr(nowSec);
  const nextResetTs = vnNextMidnightTs(nowSec);

  return runInMongoSession(async (db, session) => {
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const guildLong = snowflakeToLong(guildId);
    const userLong = snowflakeToLong(params.userId);
    const records = db.collection<StoredRecordDoc>("records");

    const walletId = recordDocId("wallet", guildId, params.userId);
    const existing = await records.findOne({ _id: walletId }, { session });
    const body: Document = existing?.body
      ? { ...buildDefaultWalletBody(guildLong, userLong), ...existing.body }
      : buildDefaultWalletBody(guildLong, userLong);

    const oldWallet = asSignedInt(body.wallet ?? body.balance, 0);
    const oldInf = Boolean(body.infinite_balance || existing?.infinite_balance);

    const timers: Record<string, number> =
      body.timers && typeof body.timers === "object" ? { ...(body.timers as Record<string, number>) } : {};
    const lastDay =
      (typeof body.daily_day_vn === "string" && body.daily_day_vn) ||
      (timers.daily ? vnDateStr(asNonNegInt(timers.daily, 0)) : "");

    if (lastDay === todayVn) {
      return { status: "cooldown", nextResetTs };
    }

    const prevStreak = Math.max(
      asNonNegInt(body.daily_streak, 0),
      asNonNegInt(body.streak, 0),
    );
    const streak = lastDay === yesterdayVn ? prevStreak + 1 : 1;
    body.daily_day_vn = todayVn;
    body.daily_streak = streak;
    body.streak = streak;
    timers.daily = nowSec;
    body.timers = timers;

    const baseCoins =
      DAILY_BASE + Math.min(streak - 1, DAILY_STREAK_CAP) * DAILY_STREAK_STEP;

    let houseBonus = 0;
    let coupleDailyBonus = 0;
    let coupleLootboxBonus = 0;
    const coupleKey = body.couple ? longToString(body.couple) : "0";
    if (coupleKey !== "0") {
      const coupleDoc = await records.findOne(
        { _id: recordDocId("couple", guildId, coupleKey) },
        { session },
      );
      if (coupleDoc?.body) {
        const tier = asNonNegInt(coupleDoc.body.tier, 0);
        if (tier > 0) {
          houseBonus = Math.floor((baseCoins * 5 * tier) / 100);
        }
        const partners = Array.isArray(coupleDoc.body.partners)
          ? coupleDoc.body.partners.map(longToString)
          : [];
        const partnerId = partners.find((pid) => pid !== params.userId);
        if (partnerId) {
          const partnerWallet = await records.findOne(
            { _id: recordDocId("wallet", guildId, partnerId) },
            { session },
          );
          const pTimers =
            partnerWallet?.body?.timers && typeof partnerWallet.body.timers === "object"
              ? (partnerWallet.body.timers as Record<string, unknown>)
              : {};
          const pDay =
            (typeof partnerWallet?.body?.daily_day_vn === "string" &&
              partnerWallet.body.daily_day_vn) ||
            (pTimers.daily ? vnDateStr(asNonNegInt(pTimers.daily, 0)) : "");
          if (pDay === todayVn) {
            coupleDailyBonus = MARRIAGE_DAILY_BONUS;
            coupleLootboxBonus = 1;
          }
        }
      }
    }

    const primaryCoins = baseCoins + houseBonus + coupleDailyBonus;
    const afterDailyCash = oldWallet + primaryCoins;
    body.wallet = afterDailyCash;
    body.balance = afterDailyCash;
    body.infinite_balance = oldInf;

    const boxKind: "lootbox" | "crate" = randomInt(0, 2) === 0 ? "lootbox" : "crate";
    if (boxKind === "lootbox") {
      body.lootboxes = asNonNegInt(body.lootboxes, 0) + 1 + coupleLootboxBonus;
    } else {
      body.weapon_crates = asNonNegInt(body.weapon_crates, 0) + 1;
      body.lootboxes = asNonNegInt(body.lootboxes, 0) + coupleLootboxBonus;
    }

    const xpOutcome = applyXpToWalletBody(body, DAILY_XP, nowSec, true);
    const finalWallet = asSignedInt(body.wallet, 0);
    const score = oldInf ? INFINITE_RANK_SCORE : finalWallet;

    body.guild_id = guildLong;
    body.id = userLong;

    await upsertRecord(
      records,
      {
        _id: walletId,
        guild: guildLong,
        bucket: "wallet",
        key: userLong,
        score,
        body,
        infinite_balance: oldInf,
      },
      session,
    );

    await writeLedgerEntry(
      records,
      {
        guildId,
        guildLong,
        userLong,
        delta: primaryCoins + xpOutcome.coinsRewarded,
        reason: "daily_miniapp",
        balanceAfter: finalWallet,
        ts: nowSec,
      },
      session,
    );

    const debtCleared = evaluateDebtClearance(oldWallet, oldInf, finalWallet, oldInf);
    if (debtCleared) {
      await markUserLoansRepaidInRecords(records, guildLong, userLong, session);
    }
    return {
      status: "ok",
      streak,
      baseCoins,
      houseBonus,
      coupleDailyBonus,
      levelUpCoins: xpOutcome.coinsRewarded,
      totalCoinsAdded: primaryCoins + xpOutcome.coinsRewarded,
      xpAdded: xpOutcome.xpAdded,
      boxKind,
      walletAfter: finalWallet,
      infiniteBalance: oldInf,
      debt_cleared: debtCleared,
      nextResetTs,
    };
  }, params.db);
}

export type WorkClaimResult =
  | {
      status: "cooldown";
      readyAtTs: number;
      remainingSec: number;
    }
  | {
      status: "ok";
      jobTitle: string;
      jobsCompleted: number;
      basePayout: number;
      bonusCoins: number;
      totalCoinsAdded: number;
      walletAfter: number;
      infiniteBalance: boolean;
      debt_cleared: boolean;
      readyAtTs: number;
    };

export async function claimWorkAtomic(params: {
  userId: string;
  guildId?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<WorkClaimResult> {
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);

  return runInMongoSession(async (db, session) => {
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const guildLong = snowflakeToLong(guildId);
    const userLong = snowflakeToLong(params.userId);
    const records = db.collection<StoredRecordDoc>("records");

    const walletId = recordDocId("wallet", guildId, params.userId);
    const existing = await records.findOne({ _id: walletId }, { session });
    const body: Document = existing?.body
      ? { ...buildDefaultWalletBody(guildLong, userLong), ...existing.body }
      : buildDefaultWalletBody(guildLong, userLong);

    const oldWallet = asSignedInt(body.wallet ?? body.balance, 0);
    const oldInf = Boolean(body.infinite_balance || existing?.infinite_balance);
    const timers: Record<string, number> =
      body.timers && typeof body.timers === "object" ? { ...(body.timers as Record<string, number>) } : {};

    const lastWork = asNonNegInt(timers.work, 0);
    const readyAtTs = lastWork + WORK_COOLDOWN_SECONDS;
    if (lastWork > 0 && nowSec < readyAtTs) {
      return {
        status: "cooldown",
        readyAtTs,
        remainingSec: Math.max(1, readyAtTs - nowSec),
      };
    }

    const prevJobs = asNonNegInt(body.jobs, 0);
    const tier = Math.min(JOB_TITLES_VI.length - 1, Math.floor(prevJobs / 5));
    const basePayout = randomInt(55, 86) + 35 * tier;
    const jobsCompleted = prevJobs + 1;

    let coupleBonus = 0;
    const coupleKey = body.couple ? longToString(body.couple) : "0";
    if (coupleKey !== "0") {
      const coupleDoc = await records.findOne(
        { _id: recordDocId("couple", guildId, coupleKey) },
        { session },
      );
      if (coupleDoc?.body) {
        const houseTier = asNonNegInt(coupleDoc.body.tier, 0);
        coupleBonus = Math.floor((basePayout * 5 * houseTier) / 100);
      }
    }

    let tetBonus = 0;
    const tetDoc = await records.findOne(
      { _id: recordDocId("user_tet_data", guildId, params.userId) },
      { session },
    );
    if (
      tetDoc?.body?.active_buff_type === "work_boost" &&
      typeof tetDoc.body.active_buff_until === "number" &&
      nowSec < tetDoc.body.active_buff_until
    ) {
      const pct = asNonNegInt(tetDoc.body.active_buff_percent, 0);
      if (pct > 0) tetBonus = Math.floor((basePayout * pct) / 100);
    }

    const bonusCoins = coupleBonus + tetBonus;
    const totalCoinsAdded = basePayout + bonusCoins;
    const finalWallet = oldWallet + totalCoinsAdded;

    timers.work = nowSec;
    body.timers = timers;
    body.jobs = jobsCompleted;
    body.wallet = finalWallet;
    body.balance = finalWallet;
    body.infinite_balance = oldInf;
    body.guild_id = guildLong;
    body.id = userLong;

    const score = oldInf ? INFINITE_RANK_SCORE : finalWallet;
    const nextReadyAt = nowSec + WORK_COOLDOWN_SECONDS;

    await upsertRecord(
      records,
      {
        _id: walletId,
        guild: guildLong,
        bucket: "wallet",
        key: userLong,
        score,
        body,
        infinite_balance: oldInf,
      },
      session,
    );

    await writeLedgerEntry(
      records,
      {
        guildId,
        guildLong,
        userLong,
        delta: totalCoinsAdded,
        reason: "work_miniapp",
        balanceAfter: finalWallet,
        ts: nowSec,
      },
      session,
    );

    const debtCleared = evaluateDebtClearance(oldWallet, oldInf, finalWallet, oldInf);
    if (debtCleared) {
      await markUserLoansRepaidInRecords(records, guildLong, userLong, session);
    }
    return {
      status: "ok",
      jobTitle: JOB_TITLES_VI[tier],
      jobsCompleted,
      basePayout,
      bonusCoins,
      totalCoinsAdded,
      walletAfter: finalWallet,
      infiniteBalance: oldInf,
      debt_cleared: debtCleared,
      readyAtTs: nextReadyAt,
    };
  }, params.db);
}

export type RedeemCodeView = {
  code: string;
  mooncoin: number;
  xp: number;
  snowflakes: number;
  maxUses: number;
  usedCount: number;
  remainingUses: number | null;
  expiresAt: number | null;
  note: string | null;
  createdBy: string;
  createdAt: number;
  active: boolean;
};

export type RedeemClaimResult =
  | {
      status: "invalid_format" | "not_found" | "expired" | "already_claimed" | "exhausted";
      code: string;
    }
  | {
      status: "ok";
      code: string;
      note: string | null;
      mooncoin: number;
      xp: number;
      snowflakes: number;
      levelUpCoins: number;
      walletAfter: number;
      infiniteBalance: boolean;
      remainingUses: number | null;
      maxUses: number;
      debt_cleared: boolean;
    };

export async function redeemGiftcodeAtomic(params: {
  userId: string;
  code: string;
  guildId?: string | null;
  nowSec?: number;
  db?: Db;
}): Promise<RedeemClaimResult> {
  const normCode = normalizeRedeemCode(params.code);
  if (!REDEEM_CODE_RE.test(normCode)) {
    return { status: "invalid_format", code: normCode };
  }
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const keyBig = redeemCodeKeyBigInt(normCode);
  const keyStr = keyBig.toString();
  const keyLong = Long.fromString(keyStr);

  return runInMongoSession(async (db, session) => {
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const guildLong = snowflakeToLong(guildId);
    const userLong = snowflakeToLong(params.userId);
    const records = db.collection<StoredRecordDoc>("records");

    const codeDocId = recordDocId("redeem_code", guildId, keyStr);
    const codeDoc = await records.findOne({ _id: codeDocId }, { session });
    if (
      !codeDoc?.body ||
      normalizeRedeemCode(String(codeDoc.body.code || "")) !== normCode ||
      !codeDoc.body.active
    ) {
      return { status: "not_found", code: normCode };
    }

    const codeBody = { ...codeDoc.body };
    const expiresAt =
      typeof codeBody.expires_at === "number" && codeBody.expires_at > 0
        ? codeBody.expires_at
        : null;
    if (expiresAt !== null && nowSec >= expiresAt) {
      return { status: "expired", code: normCode };
    }

    const claimedByRaw: unknown[] = Array.isArray(codeBody.claimed_by)
      ? codeBody.claimed_by
      : [];
    const claimedSet = new Set(claimedByRaw.map(longToString));
    if (claimedSet.has(params.userId)) {
      return { status: "already_claimed", code: normCode };
    }

    const maxUses = asGiftcodeMaxUses(codeBody.max_uses);
    const usedCount = asNonNegInt(codeBody.used_count, 0);
    if (maxUses > 0 && usedCount >= maxUses) {
      return { status: "exhausted", code: normCode };
    }

    const nextUsed = usedCount + 1;
    codeBody.used_count = nextUsed;
    codeBody.claimed_by = [...claimedByRaw, userLong];
    codeBody.guild_id = guildLong;
    codeBody.id = keyLong;

    await upsertRecord(
      records,
      {
        _id: codeDocId,
        guild: guildLong,
        bucket: "redeem_code",
        key: keyLong,
        score: codeDoc.score ?? Math.max(1, Math.floor(asNonNegInt(codeBody.created_at, nowSec))),
        body: codeBody,
      },
      session,
    );

    const rewardCoins = asNonNegInt(codeBody.mooncoin, 0);
    const rewardXp = asNonNegInt(codeBody.xp, 0);
    const rewardSnowflakes = asNonNegInt(codeBody.snowflakes, 0);

    const walletId = recordDocId("wallet", guildId, params.userId);
    const existingWallet = await records.findOne({ _id: walletId }, { session });
    const walletBody: Document = existingWallet?.body
      ? { ...buildDefaultWalletBody(guildLong, userLong), ...existingWallet.body }
      : buildDefaultWalletBody(guildLong, userLong);

    const oldWallet = asSignedInt(walletBody.wallet ?? walletBody.balance, 0);
    const oldInf = Boolean(
      walletBody.infinite_balance || existingWallet?.infinite_balance,
    );

    if (rewardCoins > 0) {
      const nextCash = oldWallet + rewardCoins;
      walletBody.wallet = nextCash;
      walletBody.balance = nextCash;
    }

    let levelUpCoins = 0;
    if (rewardXp > 0) {
      const xpOut = applyXpToWalletBody(walletBody, rewardXp, nowSec, false);
      levelUpCoins = xpOut.coinsRewarded;

      const lvlId = recordDocId("user_level_data", guildId, params.userId);
      const existingLvl = await records.findOne({ _id: lvlId }, { session });
      const prevInfExp = Boolean(
        existingLvl?.body?.infinite_exp || walletBody.infinite_exp,
      );
      if (!prevInfExp) {
        const prevTotalXp = asNonNegInt(existingLvl?.body?.xp, 0);
        const nextTotalXp = prevTotalXp + rewardXp;
        const nextLvl = levelForCumulativeXp(nextTotalXp);
        const lvlBody: Document = {
          guild_id: guildLong,
          id: userLong,
          xp: nextTotalXp,
          level: nextLvl,
          infinite_exp: false,
          total_messages: asNonNegInt(existingLvl?.body?.total_messages, 0),
          voice_minutes: asNonNegInt(existingLvl?.body?.voice_minutes, 0),
          card_accent_hex: existingLvl?.body?.card_accent_hex || "#C8B6FF",
          card_bg_url: existingLvl?.body?.card_bg_url ?? null,
          last_message_at: existingLvl?.body?.last_message_at ?? 0,
          last_voice_bucket: existingLvl?.body?.last_voice_bucket ?? -1,
        };
        await upsertRecord(
          records,
          {
            _id: lvlId,
            guild: guildLong,
            bucket: "user_level_data",
            key: userLong,
            score: nextTotalXp,
            body: lvlBody,
          },
          session,
        );
      }
    }

    const finalWallet = asSignedInt(walletBody.wallet ?? walletBody.balance, 0);
    walletBody.wallet = finalWallet;
    walletBody.balance = finalWallet;
    walletBody.infinite_balance = oldInf;
    walletBody.guild_id = guildLong;
    walletBody.id = userLong;

    await upsertRecord(
      records,
      {
        _id: walletId,
        guild: guildLong,
        bucket: "wallet",
        key: userLong,
        score: oldInf ? INFINITE_RANK_SCORE : finalWallet,
        body: walletBody,
        infinite_balance: oldInf,
      },
      session,
    );

    if (rewardCoins + levelUpCoins > 0) {
      await writeLedgerEntry(
        records,
        {
          guildId,
          guildLong,
          userLong,
          delta: rewardCoins + levelUpCoins,
          reason: `redeem:${normCode}`,
          balanceAfter: finalWallet,
          ts: nowSec,
        },
        session,
      );
    }

    if (rewardSnowflakes > 0) {
      const winId = recordDocId("user_winter_data", guildId, params.userId);
      const existingWin = await records.findOne({ _id: winId }, { session });
      const prevSnow = asNonNegInt(existingWin?.body?.snowflakes, 0);
      const donated = asNonNegInt(existingWin?.body?.snowflakes_donated, 0);
      const hits = asNonNegInt(existingWin?.body?.snowballs_hit, 0);
      const winBody: Document = {
        guild_id: guildLong,
        id: userLong,
        snowflakes: prevSnow + rewardSnowflakes,
        snowflakes_donated: donated,
        snowballs_thrown: asNonNegInt(existingWin?.body?.snowballs_thrown, 0),
        snowballs_hit: hits,
        snowballs_received: asNonNegInt(existingWin?.body?.snowballs_received, 0),
        giftbox_streak: asNonNegInt(existingWin?.body?.giftbox_streak, 0),
        last_giftbox_at: existingWin?.body?.last_giftbox_at ?? null,
        vip_frost_frame: Boolean(existingWin?.body?.vip_frost_frame),
        winter_luck_charms: asNonNegInt(existingWin?.body?.winter_luck_charms, 0),
        bought_event_role: Boolean(existingWin?.body?.bought_event_role),
      };
      await upsertRecord(
        records,
        {
          _id: winId,
          guild: guildLong,
          bucket: "user_winter_data",
          key: userLong,
          score: donated * 10_000 + hits,
          body: winBody,
        },
        session,
      );
    }

    const debtCleared = evaluateDebtClearance(oldWallet, oldInf, finalWallet, oldInf);
    if (debtCleared) {
      await markUserLoansRepaidInRecords(records, guildLong, userLong, session);
    }
    return {
      status: "ok",
      code: normCode,
      note: typeof codeBody.note === "string" ? codeBody.note : null,
      mooncoin: rewardCoins,
      xp: rewardXp,
      snowflakes: rewardSnowflakes,
      levelUpCoins,
      walletAfter: finalWallet,
      infiniteBalance: oldInf,
      remainingUses: maxUses === 0 ? null : Math.max(0, maxUses - nextUsed),
      maxUses,
      debt_cleared: debtCleared,
    };
  }, params.db);
}

export async function listGiftcodes(params: {
  guildId?: string | null;
  activeOnly?: boolean;
  db?: Db;
}): Promise<RedeemCodeView[]> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const guildLong = snowflakeToLong(guildId);
  const rows = await db
    .collection<StoredRecordDoc>("records")
    .find({ guild: guildLong, bucket: "redeem_code" })
    .sort({ score: -1, key: 1 })
    .limit(100)
    .toArray();

  const items: RedeemCodeView[] = [];
  for (const row of rows) {
    const b = row.body ?? {};
    const active = Boolean(b.active);
    if (params.activeOnly !== false && !active) continue;
    const maxUses = asGiftcodeMaxUses(b.max_uses);
    const usedCount = asNonNegInt(b.used_count, 0);
    items.push({
      code: normalizeRedeemCode(String(b.code || "")),
      mooncoin: asNonNegInt(b.mooncoin, 0),
      xp: asNonNegInt(b.xp, 0),
      snowflakes: asNonNegInt(b.snowflakes, 0),
      maxUses,
      usedCount,
      remainingUses: maxUses === 0 ? null : Math.max(0, maxUses - usedCount),
      expiresAt:
        typeof b.expires_at === "number" && b.expires_at > 0 ? b.expires_at : null,
      note: typeof b.note === "string" && b.note.trim() ? b.note.trim() : null,
      createdBy: longToString(b.created_by),
      createdAt: asNonNegInt(b.created_at, 0),
      active,
    });
  }
  items.sort((a, b) => b.createdAt - a.createdAt || a.code.localeCompare(b.code));
  return items;
}

export async function createGiftcodeAtomic(params: {
  guildId?: string | null;
  code: string;
  mooncoin: number;
  xp: number;
  snowflakes: number;
  maxUses: number;
  expiresInSeconds?: number | null;
  note?: string | null;
  createdByDiscordId?: string | null;
  actorName: string;
  nowSec?: number;
  db?: Db;
}): Promise<RedeemCodeView> {
  const normCode = normalizeRedeemCode(params.code);
  if (!REDEEM_CODE_RE.test(normCode)) {
    throw new Error("Mã giftcode phải dài 3–32 ký tự (A-Z, 0-9, -, _).");
  }
  const mooncoin = Math.max(0, Math.trunc(params.mooncoin));
  const xp = Math.max(0, Math.trunc(params.xp));
  const snowflakes = Math.max(0, Math.trunc(params.snowflakes));
  if (mooncoin === 0 && xp === 0 && snowflakes === 0) {
    throw new Error("Giftcode cần ít nhất 1 phần thưởng (MoonCoin, EXP hoặc Bông Tuyết).");
  }
  if (mooncoin > MAX_ADMIN_AMOUNT || xp > 10_000_000 || snowflakes > 10_000_000) {
    throw new Error("Giá trị phần thưởng vượt giới hạn cho phép.");
  }
  const maxUses = Math.trunc(params.maxUses);
  if (!Number.isSafeInteger(maxUses) || maxUses < 0) {
    throw new Error("Số lượt nhập tối đa phải từ 0 trở lên (0 = ∞ Không giới hạn lượt nhập).");
  }

  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const expiresAt =
    params.expiresInSeconds && params.expiresInSeconds > 0
      ? nowSec + Math.trunc(params.expiresInSeconds)
      : null;
  const note = params.note?.trim() ? params.note.trim().slice(0, 200) : null;
  const keyBig = redeemCodeKeyBigInt(normCode);
  const keyStr = keyBig.toString();
  const keyLong = Long.fromString(keyStr);
  const createdByLong =
    params.createdByDiscordId && isValidSnowflake(params.createdByDiscordId)
      ? snowflakeToLong(params.createdByDiscordId)
      : Long.ZERO;

  return runInMongoSession(async (db, session) => {
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const guildLong = snowflakeToLong(guildId);
    const records = db.collection<StoredRecordDoc>("records");
    const docId = recordDocId("redeem_code", guildId, keyStr);

    const existing = await records.findOne({ _id: docId }, { session });
    if (
      existing?.body?.active &&
      normalizeRedeemCode(String(existing.body.code || "")) === normCode
    ) {
      throw new Error(`Mã giftcode ${normCode} đang tồn tại và còn hiệu lực.`);
    }

    const body: Document = {
      guild_id: guildLong,
      id: keyLong,
      code: normCode,
      mooncoin,
      xp,
      snowflakes,
      max_uses: maxUses,
      used_count: 0,
      claimed_by: [],
      expires_at: expiresAt,
      note,
      created_by: createdByLong,
      created_at: nowSec,
      active: true,
    };

    await upsertRecord(
      records,
      {
        _id: docId,
        guild: guildLong,
        bucket: "redeem_code",
        key: keyLong,
        score: Math.max(1, nowSec),
        body,
      },
      session,
    );

    await db.collection("dashboard_audit_logs").insertOne(
      {
        actor: params.actorName,
        action: "giftcode.create",
        guild_id: guildLong,
        target: normCode,
        mooncoin,
        xp,
        snowflakes,
        max_uses: maxUses,
        created_at: new Date(),
      },
      { session },
    );

    return {
      code: normCode,
      mooncoin,
      xp,
      snowflakes,
      maxUses,
      usedCount: 0,
      remainingUses: maxUses === 0 ? null : maxUses,
      expiresAt,
      note,
      createdBy: longToString(createdByLong),
      createdAt: nowSec,
      active: true,
    };
  }, params.db);
}

export async function deactivateGiftcodeAtomic(params: {
  guildId?: string | null;
  code: string;
  actorName: string;
  db?: Db;
}): Promise<boolean> {
  const normCode = normalizeRedeemCode(params.code);
  if (!REDEEM_CODE_RE.test(normCode)) return false;
  const keyStr = redeemCodeKeyBigInt(normCode).toString();

  return runInMongoSession(async (db, session) => {
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const guildLong = snowflakeToLong(guildId);
    const records = db.collection<StoredRecordDoc>("records");
    const docId = recordDocId("redeem_code", guildId, keyStr);

    const existing = await records.findOne({ _id: docId }, { session });
    if (
      !existing?.body ||
      normalizeRedeemCode(String(existing.body.code || "")) !== normCode ||
      !existing.body.active
    ) {
      return false;
    }

    await records.updateOne(
      { _id: docId },
      { $set: { "body.active": false, score: 0 } },
      { session },
    );

    await db.collection("dashboard_audit_logs").insertOne(
      {
        actor: params.actorName,
        action: "giftcode.deactivate",
        guild_id: guildLong,
        target: normCode,
        created_at: new Date(),
      },
      { session },
    );
    return true;
  }, params.db);
}

export async function adminSetBalanceAtomic(params: {
  guildId?: string | null;
  targetUserId: string;
  mode: "set" | "add" | "remove" | "infinite";
  amount?: number;
  reason: string;
  actorName: string;
  nowSec?: number;
  db?: Db;
}): Promise<{
  userId: string;
  walletBefore: number;
  infiniteBefore: boolean;
  walletAfter: number;
  infiniteAfter: boolean;
  formattedAfter: string;
  debt_cleared: boolean;
}> {
  if (!isValidSnowflake(params.targetUserId)) {
    throw new Error("Discord User ID không hợp lệ.");
  }
  const nowSec = params.nowSec ?? Math.floor(Date.now() / 1000);
  const rawAmt = Math.trunc(params.amount ?? 0);
  if (params.mode !== "infinite" && Math.abs(rawAmt) > MAX_ADMIN_AMOUNT) {
    throw new Error("Số MoonCoin vượt giới hạn quản trị (100.000.000.000).");
  }

  return runInMongoSession(async (db, session) => {
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const guildLong = snowflakeToLong(guildId);
    const userLong = snowflakeToLong(params.targetUserId);
    const records = db.collection<StoredRecordDoc>("records");

    const walletId = recordDocId("wallet", guildId, params.targetUserId);
    const existing = await records.findOne({ _id: walletId }, { session });
    const body: Document = existing?.body
      ? { ...buildDefaultWalletBody(guildLong, userLong), ...existing.body }
      : buildDefaultWalletBody(guildLong, userLong);

    const oldWallet = asSignedInt(body.wallet ?? body.balance, 0);
    const oldInf = Boolean(body.infinite_balance || existing?.infinite_balance);

    let nextWallet = oldWallet;
    let nextInf = oldInf;

    if (params.mode === "infinite") {
      nextInf = true;
    } else if (params.mode === "set") {
      nextInf = false;
      nextWallet = rawAmt;
    } else if (params.mode === "add") {
      nextInf = false;
      nextWallet = Math.max(
        -MAX_ADMIN_AMOUNT,
        Math.min(MAX_ADMIN_AMOUNT, oldWallet + rawAmt),
      );
    } else {
      nextInf = false;
      nextWallet = Math.max(
        -MAX_ADMIN_AMOUNT,
        Math.min(MAX_ADMIN_AMOUNT, oldWallet - Math.abs(rawAmt)),
      );
    }

    body.wallet = nextWallet;
    body.balance = nextWallet;
    body.infinite_balance = nextInf;
    body.guild_id = guildLong;
    body.id = userLong;

    const score = nextInf ? INFINITE_RANK_SCORE : nextWallet;
    await upsertRecord(
      records,
      {
        _id: walletId,
        guild: guildLong,
        bucket: "wallet",
        key: userLong,
        score,
        body,
        infinite_balance: nextInf,
      },
      session,
    );

    const delta = nextWallet - oldWallet;
    if (delta !== 0) {
      await writeLedgerEntry(
        records,
        {
          guildId,
          guildLong,
          userLong,
          delta,
          reason: `admin_setbal:${params.mode}`,
          balanceAfter: nextWallet,
          ts: nowSec,
        },
        session,
      );
    }

    await db.collection("dashboard_audit_logs").insertOne(
      {
        actor: params.actorName,
        action: `economy.setbal.${params.mode}`,
        guild_id: guildLong,
        target: params.targetUserId,
        before: oldInf ? "inf" : oldWallet,
        after: nextInf ? "inf" : nextWallet,
        reason: params.reason.slice(0, 200),
        created_at: new Date(),
      },
      { session },
    );

    const debtCleared = evaluateDebtClearance(oldWallet, oldInf, nextWallet, nextInf);
    if (debtCleared) {
      await markUserLoansRepaidInRecords(records, guildLong, userLong, session);
    }
    return {
      userId: params.targetUserId,
      walletBefore: oldWallet,
      infiniteBefore: oldInf,
      walletAfter: nextWallet,
      infiniteAfter: nextInf,
      formattedAfter: formatMoonCoin(nextWallet, nextInf),
      debt_cleared: debtCleared,
    };
  }, params.db);
}

export async function getLeaderboards(params: {
  guildId?: string | null;
  limit?: number;
  db?: Db;
}) {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const guildLong = snowflakeToLong(guildId);
  const limit = Math.max(5, Math.min(50, Math.trunc(params.limit ?? 25)));
  const records = db.collection<StoredRecordDoc>("records");

  const statsCollection = db.collection<UnoStatsDoc>("user_game_stats");
  const [
    walletDocs,
    levelDocs,
    coupleDocs,
    winterDocs,
    unoDocs,
    chessDocs,
    strategyRawDocs,
    puzzle2048Docs,
  ] = await Promise.all([
    records
      .find(
        { guild: guildLong, bucket: "wallet" },
        {
          projection: {
            key: 1,
            bucket: 1,
            score: 1,
            infinite_balance: 1,
            "body.wallet": 1,
            "body.balance": 1,
            "body.bank": 1,
            "body.infinite_balance": 1,
            "body.infinite_exp": 1,
            "body.level": 1,
            "body.xp": 1,
          },
        },
      )
      .sort({ score: -1, key: 1 })
      .limit(limit + 10)
      .toArray(),
    records
      .find(
        { guild: guildLong, bucket: "user_level_data" },
        {
          projection: {
            key: 1,
            bucket: 1,
            score: 1,
            "body.xp": 1,
            "body.infinite_exp": 1,
            "body.total_messages": 1,
            "body.voice_minutes": 1,
          },
        },
      )
      .sort({ score: -1, key: 1 })
      .limit(limit + 10)
      .toArray(),
    records
      .find(
        { guild: guildLong, bucket: "couple" },
        {
          projection: {
            key: 1,
            bucket: 1,
            score: 1,
            "body.partners": 1,
            "body.ring": 1,
            "body.ring_customized": 1,
            "body.love_points": 1,
            "body.streak": 1,
            "body.bank": 1,
            "body.tier": 1,
          },
        },
      )
      .sort({ score: -1, key: 1 })
      .limit(limit + 10)
      .toArray(),
    records
      .find(
        { guild: guildLong, bucket: "user_winter_data" },
        {
          projection: {
            key: 1,
            bucket: 1,
            score: 1,
            "body.snowflakes": 1,
            "body.snowflakes_donated": 1,
            "body.snowballs_hit": 1,
            "body.vip_frost_frame": 1,
          },
        },
      )
      .sort({ score: -1, key: 1 })
      .limit(limit + 10)
      .toArray(),
    statsCollection
      .find({ guild_id: guildLong, uno_games: { $gt: 0 } })
      .sort({ uno_wins: -1, uno_points: -1 })
      .limit(limit)
      .toArray()
      .catch(() => [] as UnoStatsDoc[]),
    statsCollection
      .find({ guild_id: guildLong, chess_games: { $gt: 0 } })
      .sort({ chess_elo: -1, chess_wins: -1 })
      .limit(limit)
      .toArray()
      .catch(() => [] as UnoStatsDoc[]),
    statsCollection
      .find({
        guild_id: guildLong,
        $or: [{ caro_games: { $gt: 0 } }, { connect4_games: { $gt: 0 } }],
      })
      .limit(limit * 3)
      .toArray()
      .catch(() => [] as UnoStatsDoc[]),
    statsCollection
      .find({ guild_id: guildLong, best_2048: { $gt: 0 } })
      .sort({ best_2048: -1, best_2048_tile: -1 })
      .limit(limit)
      .toArray()
      .catch(() => [] as UnoStatsDoc[]),
  ]);

  const strategyDocs = [...strategyRawDocs]
    .sort((a, b) => {
      const aWins = asNonNegInt(a.caro_wins, 0) + asNonNegInt(a.connect4_wins, 0);
      const bWins = asNonNegInt(b.caro_wins, 0) + asNonNegInt(b.connect4_wins, 0);
      if (bWins !== aWins) return bWins - aWins;
      const aGames = asNonNegInt(a.caro_games, 0) + asNonNegInt(a.connect4_games, 0);
      const bGames = asNonNegInt(b.caro_games, 0) + asNonNegInt(b.connect4_games, 0);
      return bGames - aGames;
    })
    .slice(0, limit);

  const unoUserId = (doc: UnoStatsDoc): string =>
    doc.userIdStr || (doc.user_id !== undefined ? longToString(doc.user_id) : doc._id.split(":")[1] || "0");

  const userIdsToResolve = new Set<string>();
  for (const d of walletDocs) userIdsToResolve.add(longToString(d.key));
  for (const d of levelDocs) userIdsToResolve.add(longToString(d.key));
  for (const d of winterDocs) userIdsToResolve.add(longToString(d.key));
  for (const d of unoDocs) userIdsToResolve.add(unoUserId(d));
  for (const d of chessDocs) userIdsToResolve.add(unoUserId(d));
  for (const d of strategyDocs) userIdsToResolve.add(unoUserId(d));
  for (const d of puzzle2048Docs) userIdsToResolve.add(unoUserId(d));
  for (const d of coupleDocs) {
    const partners = Array.isArray(d.body?.partners) ? d.body.partners : [];
    for (const pid of partners) userIdsToResolve.add(longToString(pid));
  }

  let levelSourceDocs = [...levelDocs].sort((a, b) => {
    const infDiff =
      (Boolean(b.body?.infinite_exp) ? 1 : 0) - (Boolean(a.body?.infinite_exp) ? 1 : 0);
    if (infDiff !== 0) return infDiff;
    return asNonNegInt(b.body?.xp, 0) - asNonNegInt(a.body?.xp, 0);
  });
  if (levelSourceDocs.length === 0 && walletDocs.length > 0) {
    levelSourceDocs = [...walletDocs].sort((a, b) => {
      const infDiff =
        (Boolean(b.body?.infinite_exp) ? 1 : 0) - (Boolean(a.body?.infinite_exp) ? 1 : 0);
      if (infDiff !== 0) return infDiff;
      const lvDiff = asNonNegInt(b.body?.level, 1) - asNonNegInt(a.body?.level, 1);
      return lvDiff !== 0
        ? lvDiff
        : asNonNegInt(b.body?.xp, 0) - asNonNegInt(a.body?.xp, 0);
    });
  }

  const [profiles, botAdmins, configDoc] = await Promise.all([
    hydrateDiscordUsers(guildId, Array.from(userIdsToResolve), { db }),
    getBotAdminIds(db),
    records
      .findOne(
        { _id: recordDocId("config", guildId, 0) },
        {
          projection: {
            "body.staff_roles": 1,
            "body.event_manager_user_ids": 1,
            "body.event_manager_role_ids": 1,
          },
        },
      )
      .catch(() => null),
  ]);
  const ownerBotId = getOwnerBotId();
  const lbStaffRoles = Array.isArray(configDoc?.body?.staff_roles)
    ? configDoc.body.staff_roles.map(longToString)
    : [];
  const lbEmUsers = new Set(
    Array.isArray(configDoc?.body?.event_manager_user_ids)
      ? configDoc.body.event_manager_user_ids.map(longToString)
      : [],
  );
  const lbEmRoles = Array.isArray(configDoc?.body?.event_manager_role_ids)
    ? configDoc.body.event_manager_role_ids.map(longToString)
    : [];

  const resolveLeaderboardBadge = (uid: string) => {
    const prof = profiles.get(uid);
    const roles = new Set((prof?.roleIds ?? []).map(longToString));
    let tier: MoonysRole = "MEMBER";
    if (uid === ownerBotId) tier = "OWNER_BOT";
    else if (prof?.isGuildOwner) tier = "OWNER_SERVER";
    else if (botAdmins.has(uid) || lbStaffRoles.some((r) => roles.has(r))) tier = "BOT_ADMIN";
    else if (lbEmUsers.has(uid) || lbEmRoles.some((r) => roles.has(r))) tier = "EVENT_MANAGER";
    else if (roles.has(MOONYS_TESTER_ROLE_ID)) tier = "TESTER";
    return tier === "MEMBER" ? null : roleBadgeMeta(tier);
  };

  const rawMooncoin = walletDocs.map((doc) => {
    const uid = longToString(doc.key);
    const prof = profiles.get(uid);
    const w = decodeWalletState(doc);
    const badge = resolveLeaderboardBadge(uid);
    const isOwnerOrInfinite =
      uid === ownerBotId ||
      uid === "914831312295165982" ||
      Boolean(prof?.isGuildOwner) ||
      w.infiniteBalance ||
      badge?.tier === "OWNER_BOT" ||
      badge?.tier === "OWNER_SERVER";
    const ownerPriority =
      uid === ownerBotId || uid === "914831312295165982" || badge?.tier === "OWNER_BOT"
        ? 0
        : prof?.isGuildOwner || badge?.tier === "OWNER_SERVER"
          ? 1
          : 2;
    return {
      isOwnerOrInfinite,
      ownerPriority,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: badge,
      roleLabel:
        badge?.tier === "OWNER_BOT"
          ? "Owner BOT"
          : badge?.tier === "OWNER_SERVER"
            ? "Owner Server"
            : w.infiniteBalance
              ? "Số dư vô cực"
              : "Owner",
      wallet: w.wallet,
      bank: w.bank,
      infiniteBalance: w.infiniteBalance,
      formattedWallet: formatMoonCoin(w.wallet, w.infiniteBalance),
      level: w.level,
      infiniteExp: w.infiniteExp,
    };
  });

  const mooncoin = rawMooncoin
    .filter((entry) => !entry.isOwnerOrInfinite)
    .sort((a, b) => {
      if (b.wallet !== a.wallet) return b.wallet - a.wallet;
      if (b.bank !== a.bank) return b.bank - a.bank;
      return a.userId.localeCompare(b.userId);
    })
    .slice(0, limit)
    .map(({ isOwnerOrInfinite: _io, ownerPriority: _op, roleLabel: _rl, ...rest }, idx) => ({
      rank: idx + 1,
      ...rest,
    }));

  const ownerEntries = rawMooncoin
    .filter((entry) => entry.isOwnerOrInfinite)
    .sort((a, b) => {
      if (a.ownerPriority !== b.ownerPriority) return a.ownerPriority - b.ownerPriority;
      if (b.wallet !== a.wallet) return b.wallet - a.wallet;
      return a.userId.localeCompare(b.userId);
    })
    .map(({ isOwnerOrInfinite: _io, ownerPriority: _op, ...rest }, idx) => ({
      rank: idx + 1,
      ...rest,
    }));

  const level = levelSourceDocs.map((doc, idx) => {
    const uid = longToString(doc.key);
    const prof = profiles.get(uid);
    const isLevelBucket = doc.bucket === "user_level_data";
    const totalXp = asNonNegInt(doc.body?.xp, 0);
    const infiniteExp = Boolean(doc.body?.infinite_exp);
    const lv = isLevelBucket
      ? Math.max(1, levelForCumulativeXp(totalXp))
      : Math.max(1, asNonNegInt(doc.body?.level, 1));
    return {
      rank: idx + 1,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: resolveLeaderboardBadge(uid),
      level: lv,
      xp: totalXp,
      infiniteExp,
      totalMessages: asNonNegInt(doc.body?.total_messages, 0),
      voiceMinutes: asNonNegInt(doc.body?.voice_minutes, 0),
    };
  });

  const couples = coupleDocs.map((doc, idx) => {
    const partners = Array.isArray(doc.body?.partners)
      ? doc.body.partners.map(longToString)
      : [];
    const p1 = partners[0] || "0";
    const p2 = partners[1] || "0";
    const prof1 = profiles.get(p1);
    const prof2 = profiles.get(p2);
    const isOwnerCouple =
      partners.includes(ownerBotId) ||
      doc.body?.ring === "owner_bot" ||
      doc.body?.ring === "👑 Nhẫn Owner BOT";
    const ringMeta = ringPresentation(
      typeof doc.body?.ring === "string" ? doc.body.ring : "ring",
      isOwnerCouple && !Boolean(doc.body?.ring_customized),
    );
    return {
      rank: idx + 1,
      coupleId: longToString(doc.key),
      partner1: {
        userId: p1,
        displayName: prof1?.displayName || `Thành viên #${p1.slice(-4)}`,
        avatarUrl: prof1?.avatarUrl || discordAvatarUrl(p1, null),
      },
      partner2: {
        userId: p2,
        displayName: prof2?.displayName || `Thành viên #${p2.slice(-4)}`,
        avatarUrl: prof2?.avatarUrl || discordAvatarUrl(p2, null),
      },
      lovePoints: isOwnerCouple
        ? Math.max(999_999, asNonNegInt(doc.body?.love_points, 0))
        : asNonNegInt(doc.body?.love_points, 0),
      streak: isOwnerCouple
        ? Math.max(365, asNonNegInt(doc.body?.streak, 0))
        : asNonNegInt(doc.body?.streak, 0),
      bank: asNonNegInt(doc.body?.bank, 0),
      houseName: houseTierName(
        isOwnerCouple ? 5 : asNonNegInt(doc.body?.tier, 0),
      ),
      ringName: ringMeta.name,
      ringIcon: ringMeta.icon,
      isRoyalGold: ringMeta.isRoyalGold,
    };
  });

  const winter = winterDocs.map((doc, idx) => {
    const uid = longToString(doc.key);
    const prof = profiles.get(uid);
    return {
      rank: idx + 1,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: resolveLeaderboardBadge(uid),
      snowflakes: asNonNegInt(doc.body?.snowflakes, 0),
      snowflakesDonated: asNonNegInt(doc.body?.snowflakes_donated, 0),
      snowballsHit: asNonNegInt(doc.body?.snowballs_hit, 0),
      vipFrostFrame: Boolean(doc.body?.vip_frost_frame),
    };
  });

  const uno = unoDocs.map((doc, idx) => {
    const uid = unoUserId(doc);
    const prof = profiles.get(uid);
    const s = decodeUnoStats(doc);
    return {
      rank: idx + 1,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: resolveLeaderboardBadge(uid),
      unoWins: s.wins,
      unoGames: s.games,
      unoPoints: s.points,
      unoCatches: s.catches,
      unoChallengesWon: s.challengesWon,
      winRatePercent: s.winRatePercent,
    };
  });

  const chess = chessDocs.map((doc, idx) => {
    const uid = unoUserId(doc);
    const prof = profiles.get(uid);
    const g = decodeGameHubStats(doc);
    return {
      rank: idx + 1,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: resolveLeaderboardBadge(uid),
      chessElo: g.chessElo,
      chessWins: g.chessWins,
      chessLosses: g.chessLosses,
      chessDraws: g.chessDraws,
      chessGames: g.chessGames,
    };
  });

  const strategy = strategyDocs.map((doc, idx) => {
    const uid = unoUserId(doc);
    const prof = profiles.get(uid);
    const g = decodeGameHubStats(doc);
    return {
      rank: idx + 1,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: resolveLeaderboardBadge(uid),
      totalStrategyWins: g.caroWins + g.connect4Wins,
      caroWins: g.caroWins,
      caroGames: g.caroGames,
      connect4Wins: g.connect4Wins,
      connect4Games: g.connect4Games,
    };
  });

  const puzzle2048 = puzzle2048Docs.map((doc, idx) => {
    const uid = unoUserId(doc);
    const prof = profiles.get(uid);
    const g = decodeGameHubStats(doc);
    return {
      rank: idx + 1,
      userId: uid,
      displayName: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
      avatarUrl: prof?.avatarUrl || discordAvatarUrl(uid, null),
      roleBadge: resolveLeaderboardBadge(uid),
      bestScore: g.best2048,
      bestTile: g.best2048Tile,
      games2048: g.games2048,
    };
  });

  return {
    guildId,
    mooncoin,
    ownerEntries,
    level,
    couples,
    winter,
    uno,
    chess,
    strategy,
    puzzle2048,
  };
}

export async function getAdminOverviewKpis(params: {
  guildId?: string | null;
  db?: Db;
}) {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const guildLong = snowflakeToLong(guildId);
  const records = db.collection<StoredRecordDoc>("records");
  const query = (bucket: string) => ({ guild: guildLong, bucket });

  const [
    health,
    wallets,
    circulationAgg,
    debtAgg,
    couples,
    tickets,
    openTickets,
    pendingConfessions,
    approvedConfessions,
    activeCodes,
    configDoc,
    panicDoc,
    logs,
  ] = await Promise.all([
    pingDatabase().catch(() => ({ ok: true as const, latencyMs: 0 })),
    records.countDocuments(query("wallet")),
    records
      .aggregate([
        {
          $match: {
            ...query("wallet"),
            infinite_balance: { $ne: true },
            "body.infinite_balance": { $ne: true },
            "body.wallet": { $gt: 0 },
          },
        },
        {
          $group: {
            _id: null,
            wallet: { $sum: "$body.wallet" },
            bank: { $sum: "$body.bank" },
          },
        },
      ])
      .next(),
    records
      .aggregate([
        {
          $match: {
            ...query("wallet"),
            infinite_balance: { $ne: true },
            "body.infinite_balance": { $ne: true },
            "body.wallet": { $lt: 0 },
          },
        },
        {
          $group: {
            _id: null,
            count: { $sum: 1 },
            totalDebt: { $sum: "$body.wallet" },
          },
        },
      ])
      .next(),
    records.countDocuments(query("couple")),
    records.countDocuments(query("ticket_record")),
    records.countDocuments({ ...query("ticket_record"), "body.status": "open" }),
    records.countDocuments({
      ...query("confession_entry"),
      "body.status": "pending",
    }),
    records.countDocuments({
      ...query("confession_entry"),
      "body.status": "approved",
    }),
    records.countDocuments({ ...query("redeem_code"), "body.active": true }),
    records.findOne({ _id: recordDocId("config", guildId, 0) }),
    records.findOne({ _id: recordDocId("panic", guildId, 0) }),
    db
      .collection("dashboard_audit_logs")
      .find({ guild_id: guildLong })
      .sort({ created_at: -1 })
      .limit(12)
      .toArray(),
  ]);

  const cfg = configDoc?.body ?? {};
  return jsonSafe({
    guildId,
    health,
    wallets,
    walletTotal: circulationAgg?.wallet ?? 0,
    bankTotal: circulationAgg?.bank ?? 0,
    indebtedUsers: debtAgg?.count ?? 0,
    totalDebt: debtAgg?.totalDebt ?? 0,
    couples,
    tickets,
    openTickets,
    pendingConfessions,
    approvedConfessions,
    activeGiftcodes: activeCodes,
    security: {
      raid: cfg.anti_raid_enabled ?? true,
      nuke: cfg.anti_nuke_enabled ?? true,
      scam: cfg.anti_scam_enabled ?? true,
      verify: cfg.verify_initialized ?? false,
      panic: panicDoc !== null,
    },
    logs,
  });
}
