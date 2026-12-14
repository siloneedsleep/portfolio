import { Long, type Db } from "mongodb";
import { moonysDb } from "../../lib/moonys/mongodb.ts";
import { snowflakeToLong } from "../../lib/moonys/snowflake.ts";
import { hydrateDiscordUsers } from "./discord-profiles.ts";
import {
  getConfiguredGuildId,
  getOwnerBotId,
  isValidSnowflake,
  longToString,
  recordDocId,
  resolveActiveGuildId,
  type DiscordGuildSummary,
  type MoonysRole,
  type StoredRecordDoc,
} from "./moonys-db.ts";

export const TESTER_ROLE_ID = "1580944503143923865";
export const ROLE_BQT_ID = "1574580603096014910";
export const ROLE_MANAGER_ID = "1574379377607704719";
export const ROLE_DEVELOPER_ID = "1574379371177705653";
export const ROLE_STAFF_ID = "1574379422499217428";
export const BUILTIN_BOT_ADMIN_ROLE_IDS = [ROLE_BQT_ID, ROLE_DEVELOPER_ID] as const;
export const BUILTIN_EVENT_MANAGER_ROLE_IDS = [
  ROLE_BQT_ID,
  ROLE_DEVELOPER_ID,
  ROLE_MANAGER_ID,
] as const;
export const BUILTIN_STAFF_ROLE_IDS = [
  ROLE_BQT_ID,
  ROLE_DEVELOPER_ID,
  ROLE_MANAGER_ID,
  ROLE_STAFF_ID,
] as const;
export const OFFICIAL_MOONYS_GUILD_ID = "1516046884609720350";

export type RbacTier =
  | "OWNER_BOT"
  | "OWNER_SERVER"
  | "BOT_ADMIN"
  | "EVENT_MANAGER"
  | "TESTER"
  | "MEMBER";

export type RbacPermissions = {
  tier: RbacTier;
  roleLabel: string;
  isOwner: boolean;
  isTester: boolean;
  hasTesterRole: boolean;
  canAccessBetaFeatures: boolean;
  canAccessAdminArea: boolean;
  canManageGiftcodes: boolean;
  canManageBotAdminTools: boolean;
  canUseFiniteSetBal: boolean;
  canUseInfiniteSetBal: boolean;
  canManageServerConfig: boolean;
  canManageRbac: boolean;
};

export function hasDiscordRoleId(
  roleIds: Iterable<unknown> | null | undefined,
  targetRoleId: string = TESTER_ROLE_ID,
): boolean {
  if (!roleIds) return false;
  const normalizedTarget = targetRoleId.trim();
  for (const raw of roleIds) {
    if (longToString(raw) === normalizedTarget) {
      return true;
    }
  }
  return false;
}

function tierRoleLabel(tier: RbacTier): string {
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

export class RbacForbiddenError extends Error {
  readonly status = 403;
  constructor(message = "Bạn không có quyền thực hiện thao tác quản trị này.") {
    super(message);
    this.name = "RbacForbiddenError";
  }
}

export function buildRbacPermissions(
  tier: RbacTier,
  options?: { hasTesterRole?: boolean; roleLabelOverride?: string; hasStaffRole?: boolean },
): RbacPermissions {
  const isOwner = tier === "OWNER_BOT" || tier === "OWNER_SERVER";
  const isBotAdmin = tier === "BOT_ADMIN";
  const isEventManager = tier === "EVENT_MANAGER";
  const isTester = tier === "TESTER";
  const hasTesterRole = Boolean(options?.hasTesterRole || isTester);
  const hasStaffRole = Boolean(options?.hasStaffRole);

  return {
    tier,
    roleLabel: options?.roleLabelOverride || tierRoleLabel(tier),
    isOwner,
    isTester,
    hasTesterRole,
    canAccessBetaFeatures:
      isOwner || isBotAdmin || isEventManager || isTester || hasTesterRole || hasStaffRole,
    canAccessAdminArea: isOwner || isBotAdmin || isEventManager,
    canManageGiftcodes: isOwner || isBotAdmin || isEventManager,
    canManageBotAdminTools: isOwner || isBotAdmin,
    canUseFiniteSetBal: isOwner || isBotAdmin,
    canUseInfiniteSetBal: isOwner,
    canManageServerConfig: isOwner,
    canManageRbac: isOwner,
  };
}

export function normalizeRbacTier(raw: string | null | undefined): RbacTier {
  if (raw === "OWNER_BOT") return "OWNER_BOT";
  if (raw === "OWNER_SERVER") return "OWNER_SERVER";
  if (raw === " owner" || raw === "owner") return "OWNER_BOT";
  if (raw === "BOT_ADMIN" || raw === "staff") return "BOT_ADMIN";
  if (raw === "EVENT_MANAGER") return "EVENT_MANAGER";
  if (raw === "TESTER") return "TESTER";
  return "MEMBER";
}

export async function getGuildRbacConfigSnapshot(
  guildIdArg?: string | null,
  dbArg?: Db,
): Promise<{
  guildId: string;
  botAdminIds: Set<string>;
  staffRoleIds: Set<string>;
  eventManagerUserIds: Set<string>;
  eventManagerRoleIds: Set<string>;
}> {
  const db = dbArg ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(guildIdArg, db);
  const records = db.collection<StoredRecordDoc>("records");

  const [botSettingsDoc, guildConfigDoc] = await Promise.all([
    records.findOne(
      { _id: "bot_settings/0/0" },
      { projection: { "body.bot_admin_ids": 1 } },
    ),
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
  ]);

  const toIdSet = (arr: unknown): Set<string> => {
    if (!Array.isArray(arr)) return new Set();
    return new Set(arr.map(longToString).filter((id) => id !== "0" && isValidSnowflake(id)));
  };

  return {
    guildId,
    botAdminIds: toIdSet(botSettingsDoc?.body?.bot_admin_ids),
    staffRoleIds: toIdSet(guildConfigDoc?.body?.staff_roles),
    eventManagerUserIds: toIdSet(guildConfigDoc?.body?.event_manager_user_ids),
    eventManagerRoleIds: toIdSet(guildConfigDoc?.body?.event_manager_role_ids),
  };
}

export async function resolveLiveRbac(params: {
  discordId?: string | null;
  legacyRole?: string | null;
  guilds?: DiscordGuildSummary[];
  guildId?: string | null;
  db?: Db;
}): Promise<RbacPermissions> {
  const ownerBotId = getOwnerBotId();
  const discordId = params.discordId?.trim() || "";

  // Legacy emergency password account ("owner" / "staff") when not tied to a Discord ID
  if (!discordId || !isValidSnowflake(discordId)) {
    if (params.legacyRole === "owner" || params.legacyRole === "OWNER_BOT") {
      return buildRbacPermissions("OWNER_BOT");
    }
    if (params.legacyRole === "OWNER_SERVER") {
      return buildRbacPermissions("OWNER_SERVER");
    }
    if (params.legacyRole === "staff" || params.legacyRole === "BOT_ADMIN") {
      return buildRbacPermissions("BOT_ADMIN");
    }
    if (params.legacyRole === "EVENT_MANAGER") {
      return buildRbacPermissions("EVENT_MANAGER");
    }
    if (params.legacyRole === "TESTER") {
      return buildRbacPermissions("TESTER");
    }
    return buildRbacPermissions("MEMBER");
  }

  // Tier 1a: Owner BOT
  if (discordId === ownerBotId) {
    return buildRbacPermissions("OWNER_BOT");
  }

  const db = params.db ?? (await moonysDb());
  const configuredGuild = getConfiguredGuildId();
  const snapshot = await getGuildRbacConfigSnapshot(params.guildId, db);
  const { guildId } = snapshot;

  // Check OAuth guild ownership if passed during login
  const ownsViaOAuth = (params.guilds ?? []).some(
    (g) =>
      (g.id === configuredGuild ||
        g.id === guildId ||
        g.id === OFFICIAL_MOONYS_GUILD_ID) &&
      g.owner === true,
  );
  if (ownsViaOAuth) {
    return buildRbacPermissions("OWNER_SERVER");
  }

  const [hydratedMap, dashUser] = await Promise.all([
    hydrateDiscordUsers(guildId, [discordId], {
      db,
      allowRestFallback: false,
    }),
    db
      .collection("dashboard_users")
      .findOne({ discord_id: discordId }, { projection: { role: 1 } }),
  ]);

  const member = hydratedMap.get(discordId);
  const memberRoles = new Set((member?.roleIds ?? []).map(longToString));
  const hasTesterRole = hasDiscordRoleId(memberRoles, TESTER_ROLE_ID);

  // Tier 1b: Guild Owner from live Discord member sync or explicit dashboard_users record
  if (member?.isGuildOwner || dashUser?.role === "OWNER_SERVER") {
    return buildRbacPermissions("OWNER_SERVER", { hasTesterRole });
  }

  // If current session was minted right after OAuth verified OWNER_SERVER
  if (params.legacyRole === "OWNER_SERVER") {
    return buildRbacPermissions("OWNER_SERVER", { hasTesterRole });
  }

  const hasBqtRole = hasDiscordRoleId(memberRoles, ROLE_BQT_ID);
  const hasDevRole = hasDiscordRoleId(memberRoles, ROLE_DEVELOPER_ID);
  const hasManagerRole = hasDiscordRoleId(memberRoles, ROLE_MANAGER_ID);
  const hasBasicStaffRole = hasDiscordRoleId(memberRoles, ROLE_STAFF_ID);
  const hasDbStaffRole = Array.from(snapshot.staffRoleIds).some((rid) => memberRoles.has(rid));

  // Tier 2: Bot Admin (BQT, Developer, explicit bot_admin_ids, or DB staff_roles)
  if (
    snapshot.botAdminIds.has(discordId) ||
    hasBqtRole ||
    hasDevRole ||
    hasDbStaffRole ||
    (dashUser &&
      ["owner", "staff", "BOT_ADMIN", "OWNER_BOT"].includes(String(dashUser.role || "")))
  ) {
    const roleLabelOverride = hasBqtRole
      ? "BQT"
      : hasDevRole
        ? "Developer"
        : undefined;
    return buildRbacPermissions("BOT_ADMIN", {
      hasTesterRole,
      roleLabelOverride,
      hasStaffRole: true,
    });
  }

  // Tier 3: Event Manager (Manager role OR direct whitelist / DB event_manager_role_ids)
  const hasEventManagerRole =
    hasManagerRole ||
    Array.from(snapshot.eventManagerRoleIds).some((rid) => memberRoles.has(rid));
  if (snapshot.eventManagerUserIds.has(discordId) || hasEventManagerRole) {
    return buildRbacPermissions("EVENT_MANAGER", {
      hasTesterRole,
      roleLabelOverride: hasManagerRole ? "Manager" : undefined,
      hasStaffRole: hasManagerRole || hasBasicStaffRole,
    });
  }

  // Tier 4a: Server Staff (Beta/Staff access without /moonys/admin write privileges)
  if (hasBasicStaffRole) {
    return buildRbacPermissions("MEMBER", {
      hasTesterRole,
      roleLabelOverride: "Staff",
      hasStaffRole: true,
    });
  }

  // Tier 4b: Tester (Discord Role ID 1580944503143923865)
  if (hasTesterRole || dashUser?.role === "TESTER") {
    return buildRbacPermissions("TESTER", { hasTesterRole: true });
  }

  // Tier 5: Standard Member
  return buildRbacPermissions("MEMBER", { hasTesterRole: false });
}

export function assertCanAccessAdminArea(perms: RbacPermissions): void {
  if (!perms.canAccessAdminArea) {
    throw new RbacForbiddenError("Bạn không có quyền truy cập khu vực Quản Trị.");
  }
}

export function assertCanManageGiftcodes(perms: RbacPermissions): void {
  if (!perms.canManageGiftcodes) {
    throw new RbacForbiddenError("Bạn không có quyền quản lý kho Giftcode & Sự kiện.");
  }
}

export function assertCanManageBotAdminTools(perms: RbacPermissions): void {
  if (!perms.canManageBotAdminTools) {
    throw new RbacForbiddenError(
      "Quyền Quản Lý Sự Kiện chỉ được phép thao tác mục Giftcode. Khu vực này yêu cầu quyền Admin BOT hoặc Owner.",
    );
  }
}

export function assertCanManageOwnerOnly(perms: RbacPermissions): void {
  if (!perms.isOwner) {
    throw new RbacForbiddenError(
      "Thao tác này chỉ dành riêng cho Owner BOT hoặc Owner Server.",
    );
  }
}

export async function assertCanSetBalanceOnTarget(params: {
  actorPerms: RbacPermissions;
  mode: "set" | "add" | "remove" | "infinite";
  targetUserId: string;
  guildId?: string | null;
  db?: Db;
}): Promise<void> {
  const { actorPerms, mode, targetUserId } = params;
  if (!actorPerms.canUseFiniteSetBal) {
    throw new RbacForbiddenError("Bạn không có quyền sử dụng công cụ chỉnh sửa số dư (/setbal).");
  }

  if (mode === "infinite" && !actorPerms.canUseInfiniteSetBal) {
    throw new RbacForbiddenError(
      "Chỉ Owner BOT hoặc Owner Server mới được phép cấp số dư Vô Cực (∞).",
    );
  }

  if (!actorPerms.isOwner) {
    if (targetUserId === getOwnerBotId()) {
      throw new RbacForbiddenError(
        "Admin không được phép chỉnh sửa ví của Owner BOT.",
      );
    }

    const db = params.db ?? (await moonysDb());
    const guildId = await resolveActiveGuildId(params.guildId, db);
    const [targetPerms, walletDoc] = await Promise.all([
      resolveLiveRbac({ discordId: targetUserId, guildId, db }),
      db
        .collection<StoredRecordDoc>("records")
        .findOne(
          { _id: recordDocId("wallet", guildId, targetUserId) },
          { projection: { infinite_balance: 1, "body.infinite_balance": 1 } },
        ),
    ]);

    if (targetPerms.isOwner) {
      throw new RbacForbiddenError(
        "Admin không được phép chỉnh sửa số dư của Owner BOT hoặc Owner Server.",
      );
    }

    const targetIsInfinite = Boolean(
      walletDoc?.infinite_balance || walletDoc?.body?.infinite_balance,
    );
    if (targetIsInfinite) {
      throw new RbacForbiddenError(
        "Admin không được phép can thiệp tài khoản đang sở hữu số dư Vô Cực (∞).",
      );
    }
  }
}

export async function mutateRbacAssignment(params: {
  guildId?: string | null;
  action: "add" | "remove";
  group: "bot_admin" | "event_manager_user" | "event_manager_role";
  targetId: string;
  actorName: string;
  db?: Db;
}): Promise<{
  ok: true;
  botAdminIds: string[];
  eventManagerUserIds: string[];
  eventManagerRoleIds: string[];
}> {
  if (!isValidSnowflake(params.targetId)) {
    throw new Error("Discord ID / Role ID không hợp lệ (cần 17–19 chữ số Snowflake).");
  }
  if (params.action === "remove" && params.targetId === getOwnerBotId()) {
    throw new Error("Không thể gỡ quyền gốc của Owner BOT.");
  }

  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const guildLong = snowflakeToLong(guildId);
  const targetLong = snowflakeToLong(params.targetId);
  const records = db.collection<StoredRecordDoc>("records");

  if (params.group === "bot_admin") {
    const existing = await records.findOne({ _id: "bot_settings/0/0" });
    const currentSet = new Set<string>(
      Array.isArray(existing?.body?.bot_admin_ids)
        ? existing.body.bot_admin_ids.map(longToString).filter(isValidSnowflake)
        : [],
    );
    if (params.action === "add") currentSet.add(params.targetId);
    else currentSet.delete(params.targetId);

    const nextLongs = Array.from(currentSet).map((id) => snowflakeToLong(id));
    await records.updateOne(
      { _id: "bot_settings/0/0" },
      {
        $set: {
          guild: Long.ZERO,
          bucket: "bot_settings",
          key: Long.ZERO,
          score: 0,
          "body.guild_id": Long.ZERO,
          "body.id": Long.ZERO,
          "body.bot_admin_ids": nextLongs,
        },
      },
      { upsert: true },
    );
  } else {
    const fieldName =
      params.group === "event_manager_user"
        ? "event_manager_user_ids"
        : "event_manager_role_ids";
    const cfgId = recordDocId("config", guildId, 0);
    const existing = await records.findOne({ _id: cfgId });
    const currentRaw = existing?.body?.[fieldName];
    const currentSet = new Set<string>(
      Array.isArray(currentRaw) ? currentRaw.map(longToString).filter(isValidSnowflake) : [],
    );
    if (params.action === "add") currentSet.add(params.targetId);
    else currentSet.delete(params.targetId);

    const nextLongs = Array.from(currentSet).map((id) => snowflakeToLong(id));
    await records.updateOne(
      { _id: cfgId },
      {
        $set: {
          [`body.${fieldName}`]: nextLongs,
        },
        $setOnInsert: {
          guild: guildLong,
          bucket: "config",
          key: Long.ZERO,
          score: 0,
          "body.guild_id": guildLong,
          "body.id": Long.ZERO,
        },
      },
      { upsert: true },
    );
  }

  await db.collection("dashboard_audit_logs").insertOne({
    actor: params.actorName,
    action: `rbac.${params.group}.${params.action}`,
    guild_id: guildLong,
    target: longToString(targetLong),
    created_at: new Date(),
  });

  const updated = await getGuildRbacConfigSnapshot(guildId, db);
  return {
    ok: true,
    botAdminIds: Array.from(updated.botAdminIds),
    eventManagerUserIds: Array.from(updated.eventManagerUserIds),
    eventManagerRoleIds: Array.from(updated.eventManagerRoleIds),
  };
}
