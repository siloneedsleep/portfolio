import assert from "node:assert/strict";
import test from "node:test";
import { Long, type Db } from "mongodb";
import {
  clearDiscordProfileMemoryCache,
  hydrateDiscordUsers,
  hydrateGuildRoles,
} from "../src/lib/discord-profiles.ts";
import {
  getLeaderboards,
  getLiveUserProfile,
  isAdminRole,
  longToString,
  MOONYS_DEFAULT_GUILD_ID,
  MOONYS_DEFAULT_OWNER_ID,
  MOONYS_TESTER_ROLE_ID,
  roleBadgeMeta,
} from "../src/lib/moonys-db.ts";
import {
  assertCanAccessAdminArea,
  assertCanManageBotAdminTools,
  assertCanManageGiftcodes,
  assertCanManageOwnerOnly,
  assertCanSetBalanceOnTarget,
  mutateRbacAssignment,
  RbacForbiddenError,
  resolveLiveRbac,
  TESTER_ROLE_ID,
} from "../src/lib/rbac.ts";

type AnyDoc = Record<string, unknown>;

function matchesValue(docVal: unknown, filterVal: unknown): boolean {
  const norm = (v: unknown) => {
    if (Long.isLong(v)) return v.toString();
    if (v && typeof v === "object" && "low" in v && "high" in v) return longToString(v);
    return typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
  };

  if (filterVal && typeof filterVal === "object" && !Long.isLong(filterVal)) {
    const fObj = filterVal as Record<string, unknown>;
    if (Array.isArray(fObj.$in)) {
      const targetStr = norm(docVal);
      return fObj.$in.some((item) => norm(item) === targetStr);
    }
    if ("$ne" in fObj) {
      return norm(docVal) !== norm(fObj.$ne);
    }
  }
  return norm(docVal) === norm(filterVal);
}

function docMatches(doc: AnyDoc, filter: AnyDoc): boolean {
  for (const [k, v] of Object.entries(filter)) {
    const val = k.includes(".")
      ? k.split(".").reduce<unknown>((acc, part) => (acc && typeof acc === "object" ? (acc as AnyDoc)[part] : undefined), doc)
      : doc[k];
    if (!matchesValue(val, v)) return false;
  }
  return true;
}

function createFakeDb(seed: Record<string, AnyDoc[]>): Db {
  const store = new Map<string, AnyDoc[]>();
  for (const [col, docs] of Object.entries(seed)) {
    store.set(
      col,
      docs.map((d) => ({ ...d })),
    );
  }

  return {
    collection(name: string) {
      if (!store.has(name)) store.set(name, []);
      const rows = store.get(name)!;

      return {
        find(filter: AnyDoc = {}) {
          let matched = rows.filter((r) => docMatches(r, filter));
          const cursor = {
            sort() {
              return cursor;
            },
            limit(n: number) {
              matched = matched.slice(0, n);
              return cursor;
            },
            async toArray() {
              return matched;
            },
          };
          return cursor;
        },
        async findOne(filter: AnyDoc = {}) {
          return rows.find((r) => docMatches(r, filter)) ?? null;
        },
        async updateOne(filter: AnyDoc, update: AnyDoc, opts?: { upsert?: boolean }) {
          let existing = rows.find((r) => docMatches(r, filter));
          if (!existing && opts?.upsert) {
            existing = { ...filter };
            if (update.$setOnInsert && typeof update.$setOnInsert === "object") {
              for (const [k, v] of Object.entries(update.$setOnInsert as AnyDoc)) {
                if (k.startsWith("body.")) {
                  existing.body = (existing.body as AnyDoc) || {};
                  (existing.body as AnyDoc)[k.slice(5)] = v;
                } else {
                  existing[k] = v;
                }
              }
            }
            rows.push(existing);
          }
          if (existing && update.$set && typeof update.$set === "object") {
            for (const [k, v] of Object.entries(update.$set as AnyDoc)) {
              if (k.startsWith("body.")) {
                existing.body = (existing.body as AnyDoc) || {};
                (existing.body as AnyDoc)[k.slice(5)] = v;
              } else {
                existing[k] = v;
              }
            }
          }
          return { acknowledged: true };
        },
        async insertOne(doc: AnyDoc) {
          rows.push(doc);
          return { acknowledged: true };
        },
      };
    },
  } as unknown as Db;
}

const GUILD_ID = MOONYS_DEFAULT_GUILD_ID;
const OWNER_BOT_ID = MOONYS_DEFAULT_OWNER_ID;
const OWNER_SERVER_ID = "222222222222222222";
const BOT_ADMIN_ID = "333333333333333333";
const EVENT_USER_ID = "444444444444444444";
const EVENT_ROLE_MEMBER_ID = "555555555555555555";
const REGULAR_MEMBER_ID = "666666666666666666";
const INF_MEMBER_ID = "777777777777777777";
const EVENT_ROLE_ID = "888888888888888888";

test("hydrateDiscordUsers resolves bot-synced MongoDB cache, OAuth profiles, and roles without raw IDs", async () => {
  clearDiscordProfileMemoryCache();
  const db = createFakeDb({
    discord_users_cache: [
      {
        guild_id: Long.fromString(GUILD_ID),
        user_id: Long.fromString(OWNER_SERVER_ID),
        username: "moonqueen",
        global_name: "Moon Queen",
        display_name: "👑 Nữ Hoàng Ánh Trăng",
        avatar_url: "https://cdn.discordapp.com/avatars/222/queen.png?size=128",
        role_ids: [Long.fromString(EVENT_ROLE_ID)],
        is_guild_owner: true,
        is_bot: false,
      },
    ],
    moonys_discord_profiles: [
      {
        _id: REGULAR_MEMBER_ID,
        username: "starlight",
        global_name: "Starlight VN",
        avatar: "abcdef123456",
      },
    ],
    discord_roles_cache: [
      {
        guild_id: Long.fromString(GUILD_ID),
        role_id: Long.fromString(EVENT_ROLE_ID),
        name: "Quản Lý Sự Kiện",
        color: 0x34d399,
        position: 8,
      },
    ],
  });

  const hydrated = await hydrateDiscordUsers(
    GUILD_ID,
    [OWNER_SERVER_ID, REGULAR_MEMBER_ID],
    { db, allowRestFallback: false },
  );

  const queen = hydrated.get(OWNER_SERVER_ID);
  assert.ok(queen);
  assert.equal(queen.displayName, "👑 Nữ Hoàng Ánh Trăng");
  assert.equal(queen.isGuildOwner, true);
  assert.equal(queen.source, "mongo_cache");
  assert.deepEqual(queen.roleIds, [EVENT_ROLE_ID]);

  const starlight = hydrated.get(REGULAR_MEMBER_ID);
  assert.ok(starlight);
  assert.equal(starlight.displayName, "Starlight VN");
  assert.equal(starlight.source, "oauth_profile");
  assert.match(starlight.avatarUrl, /cdn\.discordapp\.com\/avatars/);

  // Second call hits 5-minute memory cache with 0 extra DB misses
  const cachedHit = await hydrateDiscordUsers(GUILD_ID, [OWNER_SERVER_ID], {
    db,
    allowRestFallback: false,
  });
  assert.equal(cachedHit.get(OWNER_SERVER_ID)?.source, "memory");

  const roles = await hydrateGuildRoles(GUILD_ID, db);
  assert.equal(roles.length, 1);
  assert.equal(roles[0].name, "Quản Lý Sự Kiện");
  assert.equal(roles[0].colorHex, "#34D399");
});

test("4-tier RBAC enforces exact permissions across OWNER_BOT, OWNER_SERVER, BOT_ADMIN, EVENT_MANAGER, and MEMBER", async () => {
  clearDiscordProfileMemoryCache();
  const db = createFakeDb({
    records: [
      {
        _id: `config/${GUILD_ID}/0`,
        guild: Long.fromString(GUILD_ID),
        bucket: "config",
        key: Long.ZERO,
        body: {
          staff_roles: [],
          event_manager_user_ids: [Long.fromString(EVENT_USER_ID)],
          event_manager_role_ids: [Long.fromString(EVENT_ROLE_ID)],
        },
      },
      {
        _id: "bot_settings/0/0",
        guild: Long.ZERO,
        bucket: "bot_settings",
        key: Long.ZERO,
        body: {
          bot_admin_ids: [Long.fromString(BOT_ADMIN_ID)],
        },
      },
      {
        _id: `wallet/${GUILD_ID}/${INF_MEMBER_ID}`,
        guild: Long.fromString(GUILD_ID),
        bucket: "wallet",
        key: Long.fromString(INF_MEMBER_ID),
        infinite_balance: true,
        body: {
          wallet: 0,
          infinite_balance: true,
        },
      },
    ],
    discord_users_cache: [
      {
        guild_id: Long.fromString(GUILD_ID),
        user_id: Long.fromString(OWNER_SERVER_ID),
        username: "server_owner",
        display_name: "Server Owner",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/1.png",
        role_ids: [],
        is_guild_owner: true,
      },
      {
        guild_id: Long.fromString(GUILD_ID),
        user_id: Long.fromString(EVENT_ROLE_MEMBER_ID),
        username: "event_staff",
        display_name: "Event Staff",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/2.png",
        role_ids: [Long.fromString(EVENT_ROLE_ID)],
        is_guild_owner: false,
      },
    ],
    dashboard_users: [],
    dashboard_audit_logs: [],
  });

  // 1. MEMBER -> blocked from everything admin
  const memberRbac = await resolveLiveRbac({
    discordId: REGULAR_MEMBER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(memberRbac.tier, "MEMBER");
  assert.throws(() => assertCanAccessAdminArea(memberRbac), RbacForbiddenError);
  assert.throws(() => assertCanManageGiftcodes(memberRbac), RbacForbiddenError);

  // 2. EVENT_MANAGER (both direct user ID and Discord role ID) -> Giftcodes ONLY
  const emDirect = await resolveLiveRbac({
    discordId: EVENT_USER_ID,
    guildId: GUILD_ID,
    db,
  });
  const emByRole = await resolveLiveRbac({
    discordId: EVENT_ROLE_MEMBER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(emDirect.tier, "EVENT_MANAGER");
  assert.equal(emByRole.tier, "EVENT_MANAGER");
  assert.doesNotThrow(() => assertCanAccessAdminArea(emByRole));
  assert.doesNotThrow(() => assertCanManageGiftcodes(emByRole));
  assert.throws(() => assertCanManageBotAdminTools(emByRole), RbacForbiddenError);
  await assert.rejects(
    () =>
      assertCanSetBalanceOnTarget({
        actorPerms: emByRole,
        mode: "add",
        targetUserId: REGULAR_MEMBER_ID,
        guildId: GUILD_ID,
        db,
      }),
    RbacForbiddenError,
  );

  // 3. BOT_ADMIN -> Finite/debt setbal OK on members, 403 on infinite, 403 on Owners/infinite targets, 403 on Owner config/RBAC
  const adminRbac = await resolveLiveRbac({
    discordId: BOT_ADMIN_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(adminRbac.tier, "BOT_ADMIN");
  assert.doesNotThrow(() => assertCanManageBotAdminTools(adminRbac));
  assert.throws(() => assertCanManageOwnerOnly(adminRbac), RbacForbiddenError);

  await assert.doesNotReject(() =>
    assertCanSetBalanceOnTarget({
      actorPerms: adminRbac,
      mode: "set",
      targetUserId: REGULAR_MEMBER_ID,
      guildId: GUILD_ID,
      db,
    }),
  );
  await assert.rejects(
    () =>
      assertCanSetBalanceOnTarget({
        actorPerms: adminRbac,
        mode: "infinite",
        targetUserId: REGULAR_MEMBER_ID,
        guildId: GUILD_ID,
        db,
      }),
    RbacForbiddenError,
  );
  await assert.rejects(
    () =>
      assertCanSetBalanceOnTarget({
        actorPerms: adminRbac,
        mode: "set",
        targetUserId: OWNER_BOT_ID,
        guildId: GUILD_ID,
        db,
      }),
    RbacForbiddenError,
  );
  await assert.rejects(
    () =>
      assertCanSetBalanceOnTarget({
        actorPerms: adminRbac,
        mode: "remove",
        targetUserId: OWNER_SERVER_ID,
        guildId: GUILD_ID,
        db,
      }),
    RbacForbiddenError,
  );
  await assert.rejects(
    () =>
      assertCanSetBalanceOnTarget({
        actorPerms: adminRbac,
        mode: "set",
        targetUserId: INF_MEMBER_ID,
        guildId: GUILD_ID,
        db,
      }),
    RbacForbiddenError,
  );

  // 4. OWNER_BOT & OWNER_SERVER -> Full supreme access including infinite & RBAC mutations
  const ownerBotRbac = await resolveLiveRbac({
    discordId: OWNER_BOT_ID,
    guildId: GUILD_ID,
    db,
  });
  const ownerServerRbac = await resolveLiveRbac({
    discordId: OWNER_SERVER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(ownerBotRbac.tier, "OWNER_BOT");
  assert.equal(ownerServerRbac.tier, "OWNER_SERVER");
  assert.equal(ownerBotRbac.isOwner, true);
  assert.equal(ownerServerRbac.isOwner, true);
  assert.doesNotThrow(() => assertCanManageOwnerOnly(ownerServerRbac));

  await assert.doesNotReject(() =>
    assertCanSetBalanceOnTarget({
      actorPerms: ownerServerRbac,
      mode: "infinite",
      targetUserId: REGULAR_MEMBER_ID,
      guildId: GUILD_ID,
      db,
    }),
  );

  // Live RBAC mutation promotes REGULAR_MEMBER_ID to BOT_ADMIN immediately
  const mutated = await mutateRbacAssignment({
    guildId: GUILD_ID,
    action: "add",
    group: "bot_admin",
    targetId: REGULAR_MEMBER_ID,
    actorName: "Owner",
    db,
  });
  assert.ok(mutated.botAdminIds.includes(REGULAR_MEMBER_ID));

  const promotedRbac = await resolveLiveRbac({
    discordId: REGULAR_MEMBER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(promotedRbac.tier, "BOT_ADMIN");
});

test("5-tier RBAC resolves TESTER (1580944503143923865) with beta access while blocking all admin endpoints (403)", async () => {
  clearDiscordProfileMemoryCache();
  assert.equal(TESTER_ROLE_ID, "1580944503143923865");
  assert.equal(MOONYS_TESTER_ROLE_ID, "1580944503143923865");
  assert.equal(isAdminRole("TESTER"), false);
  assert.deepEqual(roleBadgeMeta("TESTER"), {
    tier: "TESTER",
    label: "Tester",
    tone: "cyan",
  });

  const TESTER_LONG_USER_ID = "900000000000000001";
  const TESTER_STR_USER_ID = "900000000000000002";
  const EM_AND_TESTER_USER_ID = "900000000000000003";

  const db = createFakeDb({
    records: [
      {
        _id: `config/${GUILD_ID}/0`,
        guild: Long.fromString(GUILD_ID),
        bucket: "config",
        key: Long.ZERO,
        body: {
          staff_roles: [],
          event_manager_user_ids: [],
          event_manager_role_ids: [Long.fromString(EVENT_ROLE_ID)],
        },
      },
      {
        _id: `wallet/${GUILD_ID}/${TESTER_LONG_USER_ID}`,
        guild: Long.fromString(GUILD_ID),
        bucket: "wallet",
        key: Long.fromString(TESTER_LONG_USER_ID),
        score: 25000,
        body: {
          wallet: 25000,
          bank: 5000,
          level: 4,
          xp: 120,
        },
      },
    ],
    discord_users_cache: [
      {
        guild_id: Long.fromString(GUILD_ID),
        user_id: Long.fromString(TESTER_LONG_USER_ID),
        username: "beta_tester_long",
        display_name: "Beta Tester Long",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/3.png",
        role_ids: [Long.fromString(TESTER_ROLE_ID)],
        is_guild_owner: false,
      },
      {
        guild_id: Long.fromString(GUILD_ID),
        user_id: Long.fromString(TESTER_STR_USER_ID),
        username: "beta_tester_str",
        display_name: "Beta Tester Str",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/4.png",
        role_ids: [TESTER_ROLE_ID],
        is_guild_owner: false,
      },
      {
        guild_id: Long.fromString(GUILD_ID),
        user_id: Long.fromString(EM_AND_TESTER_USER_ID),
        username: "em_plus_tester",
        display_name: "Event & Tester",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/5.png",
        role_ids: [Long.fromString(EVENT_ROLE_ID), Long.fromString(TESTER_ROLE_ID)],
        is_guild_owner: false,
      },
    ],
    user_game_stats: [],
    dashboard_users: [],
  });

  const testerLongRbac = await resolveLiveRbac({
    discordId: TESTER_LONG_USER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(testerLongRbac.tier, "TESTER");
  assert.equal(testerLongRbac.roleLabel, "Tester");
  assert.equal(testerLongRbac.isTester, true);
  assert.equal(testerLongRbac.hasTesterRole, true);
  assert.equal(testerLongRbac.canAccessBetaFeatures, true);
  assert.equal(testerLongRbac.canAccessAdminArea, false);
  assert.equal(testerLongRbac.canManageGiftcodes, false);

  // String representation in role_ids also resolves to TESTER
  const testerStrRbac = await resolveLiveRbac({
    discordId: TESTER_STR_USER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(testerStrRbac.tier, "TESTER");
  assert.equal(testerStrRbac.canAccessBetaFeatures, true);

  // Higher staff tier (EVENT_MANAGER) takes precedence over TESTER while preserving hasTesterRole
  const emTesterRbac = await resolveLiveRbac({
    discordId: EM_AND_TESTER_USER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(emTesterRbac.tier, "EVENT_MANAGER");
  assert.equal(emTesterRbac.hasTesterRole, true);
  assert.equal(emTesterRbac.canAccessBetaFeatures, true);

  // Strict 403 Forbidden boundary across all admin assertions for TESTER
  assert.throws(
    () => assertCanAccessAdminArea(testerLongRbac),
    (err: unknown) => err instanceof RbacForbiddenError && err.status === 403,
  );
  assert.throws(
    () => assertCanManageGiftcodes(testerLongRbac),
    (err: unknown) => err instanceof RbacForbiddenError && err.status === 403,
  );
  assert.throws(
    () => assertCanManageBotAdminTools(testerLongRbac),
    (err: unknown) => err instanceof RbacForbiddenError && err.status === 403,
  );
  assert.throws(
    () => assertCanManageOwnerOnly(testerLongRbac),
    (err: unknown) => err instanceof RbacForbiddenError && err.status === 403,
  );
  await assert.rejects(
    () =>
      assertCanSetBalanceOnTarget({
        actorPerms: testerLongRbac,
        mode: "add",
        targetUserId: REGULAR_MEMBER_ID,
        guildId: GUILD_ID,
        db,
      }),
    (err: unknown) => err instanceof RbacForbiddenError && err.status === 403,
  );

  // LiveUserProfile & Leaderboards expose Tester Cyan badge
  const liveProfile = await getLiveUserProfile({
    userId: TESTER_LONG_USER_ID,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(liveProfile.role, "TESTER");
  assert.equal(liveProfile.roleLabel, "Tester");
  assert.equal(liveProfile.isTester, true);
  assert.equal(liveProfile.hasTesterRole, true);
  assert.equal(liveProfile.canAccessBetaFeatures, true);
  assert.equal(liveProfile.roleBadge.tone, "cyan");

  const boards = await getLeaderboards({ guildId: GUILD_ID, limit: 10, db });
  assert.equal(boards.mooncoin[0]?.userId, TESTER_LONG_USER_ID);
  assert.deepEqual(boards.mooncoin[0]?.roleBadge, {
    tier: "TESTER",
    label: "Tester",
    tone: "cyan",
  });
});
