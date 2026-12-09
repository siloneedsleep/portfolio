import assert from "node:assert/strict";
import test from "node:test";
import { Long, type Db } from "mongodb";
import {
  assertNotBotBanned,
  BotBanForbiddenError,
  BotBanValidationError,
  getActiveBotBan,
  listActiveBotBansHydrated,
  parseBotBanDurationSeconds,
  unbanUserAsAdmin,
  upsertBotBanAsAdmin,
} from "../src/lib/bot-ban.ts";
import { clearDiscordProfileMemoryCache } from "../src/lib/discord-profiles.ts";
import { assertGameWagerEligible, GameStoreError } from "../src/lib/games/game-core.ts";
import { submit2048Score } from "../src/lib/games/game2048-store.ts";
import {
  getLiveUserProfile,
  longToString,
  MOONYS_DEFAULT_GUILD_ID,
  MOONYS_DEFAULT_OWNER_ID,
  snowflakeToLong,
} from "../src/lib/moonys-db.ts";
import { buildRbacPermissions, RbacForbiddenError } from "../src/lib/rbac.ts";

type AnyDoc = Record<string, unknown>;

function matchesValue(docVal: unknown, filterVal: unknown): boolean {
  const norm = (v: unknown) => {
    if (Long.isLong(v)) return v.toString();
    if (v && typeof v === "object" && "low" in v && "high" in v) return longToString(v);
    return typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
  };

  if (filterVal && typeof filterVal === "object" && !Long.isLong(filterVal)) {
    const fObj = filterVal as Record<string, unknown>;
    if ("$type" in fObj) {
      return typeof docVal === fObj.$type;
    }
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
    if (k === "$or" && Array.isArray(v)) {
      if (!v.some((clause) => docMatches(doc, clause as AnyDoc))) return false;
      continue;
    }
    const val = k.includes(".")
      ? k
          .split(".")
          .reduce<unknown>(
            (acc, part) => (acc && typeof acc === "object" ? (acc as AnyDoc)[part] : undefined),
            doc,
          )
      : doc[k];
    if (!matchesValue(val, v)) return false;
  }
  return true;
}

function createFakeBotBanDb(seed: Record<string, AnyDoc[]>): Db {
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
            rows.push(existing);
          }
          if (existing && update.$set && typeof update.$set === "object") {
            Object.assign(existing, update.$set);
          }
          return { acknowledged: true };
        },
        async updateMany(filter: AnyDoc, update: AnyDoc) {
          let modified = 0;
          for (const row of rows) {
            if (docMatches(row, filter)) {
              if (update.$set && typeof update.$set === "object") {
                Object.assign(row, update.$set);
              }
              modified += 1;
            }
          }
          return { acknowledged: true, modifiedCount: modified };
        },
        async replaceOne(filter: AnyDoc, replacement: AnyDoc, opts?: { upsert?: boolean }) {
          const idx = rows.findIndex((r) => docMatches(r, filter));
          if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...replacement };
          } else if (opts?.upsert) {
            rows.push({ ...filter, ...replacement });
          }
          return { acknowledged: true, matchedCount: idx >= 0 ? 1 : 0 };
        },
        async deleteMany(filter: AnyDoc) {
          let deleted = 0;
          for (let i = rows.length - 1; i >= 0; i -= 1) {
            if (docMatches(rows[i], filter)) {
              rows.splice(i, 1);
              deleted += 1;
            }
          }
          return { acknowledged: true, deletedCount: deleted };
        },
        async insertOne(doc: AnyDoc) {
          rows.push(doc);
          return { acknowledged: true };
        },
        async createIndex() {
          return "ok";
        },
        async createIndexes() {
          return ["ok"];
        },
      };
    },
  } as unknown as Db;
}

test("Bot Ban RBAC hierarchy rules, duration parsing, hydration, and unban flow", async () => {
  clearDiscordProfileMemoryCache();
  assert.equal(parseBotBanDurationSeconds("1h"), 3600);
  assert.equal(parseBotBanDurationSeconds("24h"), 86400);
  assert.equal(parseBotBanDurationSeconds("7d"), 7 * 86400);
  assert.equal(parseBotBanDurationSeconds("perm"), null);
  assert.equal(parseBotBanDurationSeconds("vĩnh viễn"), null);
  assert.throws(() => parseBotBanDurationSeconds("5s"), BotBanValidationError);

  const guildId = MOONYS_DEFAULT_GUILD_ID;
  const guildLong = snowflakeToLong(guildId);
  const ownerServerId = "222222222222222222";
  const adminOneId = "333333333333333333";
  const adminTwoId = "444444444444444444";
  const memberId = "555555555555555555";
  const botAccountId = "666666666666666666";

  const db = createFakeBotBanDb({
    records: [
      {
        _id: "bot_settings/0/0",
        guild: Long.ZERO,
        bucket: "bot_settings",
        key: Long.ZERO,
        score: 0,
        body: {
          bot_admin_ids: [snowflakeToLong(adminOneId), snowflakeToLong(adminTwoId)],
        },
      },
      {
        _id: `config/${guildId}/0`,
        guild: guildLong,
        bucket: "config",
        key: Long.ZERO,
        score: 0,
        body: { staff_roles: [], event_manager_user_ids: [], event_manager_role_ids: [] },
      },
    ],
    discord_users_cache: [
      {
        guild_id: guildLong,
        user_id: snowflakeToLong(ownerServerId),
        username: "guild_master",
        display_name: "Chủ Máy Chủ Moonys",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/1.png",
        role_ids: [],
        is_guild_owner: true,
        is_bot: false,
      },
      {
        guild_id: guildLong,
        user_id: snowflakeToLong(adminOneId),
        username: "admin_one",
        display_name: "Quản Trị Viên Một",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/2.png",
        role_ids: [],
        is_guild_owner: false,
        is_bot: false,
      },
      {
        guild_id: guildLong,
        user_id: snowflakeToLong(adminTwoId),
        username: "admin_two",
        display_name: "Quản Trị Viên Hai",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/3.png",
        role_ids: [],
        is_guild_owner: false,
        is_bot: false,
      },
      {
        guild_id: guildLong,
        user_id: snowflakeToLong(memberId),
        username: "moon_player",
        display_name: "Người Chơi Ánh Trăng",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/4.png",
        role_ids: [],
        is_guild_owner: false,
        is_bot: false,
      },
      {
        guild_id: guildLong,
        user_id: snowflakeToLong(botAccountId),
        username: "helper_bot",
        display_name: "Helper BOT",
        avatar_url: "https://cdn.discordapp.com/embed/avatars/5.png",
        role_ids: [],
        is_guild_owner: false,
        is_bot: true,
      },
    ],
  });

  const nowSec = 1_780_000_000;

  // MEMBER and EVENT_MANAGER get 403
  for (const tier of ["MEMBER", "EVENT_MANAGER"] as const) {
    await assert.rejects(
      upsertBotBanAsAdmin({
        actorPerms: buildRbacPermissions(tier),
        actorDiscordId: memberId,
        actorName: "NoAccess",
        targetUserId: adminTwoId,
        scope: "economy",
        duration: "1h",
        guildId,
        nowSec,
        db,
      }),
      RbacForbiddenError,
    );
  }

  const botAdminPerms = buildRbacPermissions("BOT_ADMIN");
  const ownerPerms = buildRbacPermissions("OWNER_SERVER");

  // Self-ban & Bot target rejected
  await assert.rejects(
    upsertBotBanAsAdmin({
      actorPerms: botAdminPerms,
      actorDiscordId: adminOneId,
      actorName: "AdminOne",
      targetUserId: adminOneId,
      scope: "full",
      duration: "24h",
      guildId,
      nowSec,
      db,
    }),
    BotBanValidationError,
  );
  await assert.rejects(
    upsertBotBanAsAdmin({
      actorPerms: botAdminPerms,
      actorDiscordId: adminOneId,
      actorName: "AdminOne",
      targetUserId: botAccountId,
      scope: "full",
      duration: "24h",
      guildId,
      nowSec,
      db,
    }),
    BotBanValidationError,
  );

  // Cannot ban Owner BOT or Owner Server
  for (const protectedOwnerId of [MOONYS_DEFAULT_OWNER_ID, ownerServerId]) {
    await assert.rejects(
      upsertBotBanAsAdmin({
        actorPerms: ownerPerms,
        actorDiscordId: ownerServerId === protectedOwnerId ? MOONYS_DEFAULT_OWNER_ID : ownerServerId,
        actorName: "Owner",
        targetUserId: protectedOwnerId,
        scope: "full",
        duration: "perm",
        guildId,
        nowSec,
        db,
      }),
      RbacForbiddenError,
    );
  }

  // Non-owner Bot Admin cannot ban another Bot Admin
  await assert.rejects(
    upsertBotBanAsAdmin({
      actorPerms: botAdminPerms,
      actorDiscordId: adminOneId,
      actorName: "AdminOne",
      targetUserId: adminTwoId,
      scope: "economy",
      duration: "24h",
      guildId,
      nowSec,
      db,
    }),
    RbacForbiddenError,
  );

  // Owner Server CAN ban AdminTwo, and Bot Admin cannot unban AdminTwo
  await upsertBotBanAsAdmin({
    actorPerms: ownerPerms,
    actorDiscordId: ownerServerId,
    actorName: "OwnerServer",
    targetUserId: adminTwoId,
    scope: "economy",
    duration: "7d",
    reason: "Lạm quyền",
    guildId,
    nowSec,
    db,
  });
  await assert.rejects(
    unbanUserAsAdmin({
      actorPerms: botAdminPerms,
      actorDiscordId: adminOneId,
      actorName: "AdminOne",
      targetUserId: adminTwoId,
      guildId,
      nowSec,
      db,
    }),
    RbacForbiddenError,
  );

  // Bot Admin bans regular member cleanly and listActiveBotBansHydrated hydrates names & avatars
  const created = await upsertBotBanAsAdmin({
    actorPerms: botAdminPerms,
    actorDiscordId: adminOneId,
    actorName: "AdminOne",
    targetUserId: memberId,
    scope: "full",
    duration: "24h",
    reason: "Spam lệnh liên tục",
    guildId,
    nowSec,
    db,
  });
  assert.equal(created.ban.displayName, "Người Chơi Ánh Trăng");
  assert.equal(created.ban.bannedByName, "Quản Trị Viên Một");
  assert.equal(created.ban.expiresAt, nowSec + 86400);

  const listed = await listActiveBotBansHydrated({ guildId, nowSec, db });
  assert.equal(listed.bans.length, 2);

  // Unban member lifts ban immediately
  const unbanned = await unbanUserAsAdmin({
    actorPerms: botAdminPerms,
    actorDiscordId: adminOneId,
    actorName: "AdminOne",
    targetUserId: memberId,
    guildId,
    nowSec,
    db,
  });
  assert.equal(unbanned.unbanned, true);
  assert.equal(await getActiveBotBan({ userId: memberId, guildId, nowSec, db }), null);
});

test("Economy vs Full Ban API enforcement, /api/auth/me profile sync, and automatic timeout expiry", async () => {
  clearDiscordProfileMemoryCache();
  const guildId = MOONYS_DEFAULT_GUILD_ID;
  const guildLong = snowflakeToLong(guildId);
  const adminId = "333333333333333333";
  const playerId = "777777777777777777";
  const nowSec = 1_785_000_000;

  const db = createFakeBotBanDb({
    records: [
      {
        _id: "bot_settings/0/0",
        guild: Long.ZERO,
        bucket: "bot_settings",
        key: Long.ZERO,
        score: 0,
        body: { bot_admin_ids: [snowflakeToLong(adminId)] },
      },
      {
        _id: `config/${guildId}/0`,
        guild: guildLong,
        bucket: "config",
        key: Long.ZERO,
        score: 0,
        body: { staff_roles: [], event_manager_user_ids: [], event_manager_role_ids: [] },
      },
      {
        _id: `wallet/${guildId}/${playerId}`,
        guild: guildLong,
        bucket: "wallet",
        key: snowflakeToLong(playerId),
        score: 50_000,
        body: { wallet: 50_000, balance: 50_000, infinite_balance: false },
      },
    ],
  });

  // 1) Economy Ban (1h timeout):
  await upsertBotBanAsAdmin({
    actorPerms: buildRbacPermissions("BOT_ADMIN"),
    actorDiscordId: adminId,
    actorName: "Admin",
    targetUserId: playerId,
    scope: "economy",
    duration: "1h",
    reason: "Cày clone MoonCoin",
    guildId,
    nowSec,
    db,
  });

  // Profile (backing GET /moonys/api/auth/me) exposes active botBan
  const econProfile = await getLiveUserProfile({
    userId: playerId,
    guildId,
    nowSec: nowSec + 10,
    db,
  });
  assert.deepEqual(econProfile.botBan, {
    scope: "economy",
    reason: "Cày clone MoonCoin",
    bannedBy: adminId,
    createdAt: nowSec,
    expiresAt: nowSec + 3600,
  });

  // Blocks Daily/Work/Redeem ("economy") & wager > 0 with 403
  await assert.rejects(
    assertNotBotBanned({ userId: playerId, guildId, action: "economy", nowSec: nowSec + 10, db }),
    BotBanForbiddenError,
  );
  await assert.rejects(
    assertGameWagerEligible({ db, guildId, userId: playerId, wager: 500, nowSec: nowSec + 10 }),
    (err: unknown) => err instanceof GameStoreError && err.status === 403,
  );

  // Allows free-play wager === 0 & 2048 free-play high score (with 0 MoonCoin payout)
  await assert.doesNotReject(
    assertGameWagerEligible({ db, guildId, userId: playerId, wager: 0, nowSec: nowSec + 15 }),
  );
  const run2048 = await submit2048Score({
    userId: playerId,
    guildId,
    score: 6400,
    maxTile: 512,
    moves: 220,
    durationSec: 65,
    nowMs: (nowSec + 20) * 1000,
    db,
  });
  assert.equal(run2048.bestScore, 6400);
  assert.equal(run2048.coinsRewarded, 0);

  // Automatic Timeout Expiry: once nowSec >= expiresAt, unlocks instantaneously!
  const afterExpiry = await getActiveBotBan({
    userId: playerId,
    guildId,
    nowSec: nowSec + 3601,
    db,
  });
  assert.equal(afterExpiry, null);
  await assert.doesNotReject(
    assertNotBotBanned({
      userId: playerId,
      guildId,
      action: "economy",
      nowSec: nowSec + 3601,
      db,
    }),
  );

  // 2) Full Ban: blocks ALL actions including wager === 0 free play and 2048
  await upsertBotBanAsAdmin({
    actorPerms: buildRbacPermissions("BOT_ADMIN"),
    actorDiscordId: adminId,
    actorName: "Admin",
    targetUserId: playerId,
    scope: "full",
    duration: "perm",
    reason: "Phá hoại hệ thống",
    guildId,
    nowSec: nowSec + 4000,
    db,
  });

  await assert.rejects(
    assertNotBotBanned({
      userId: playerId,
      guildId,
      action: "full_only",
      nowSec: nowSec + 4010,
      db,
    }),
    BotBanForbiddenError,
  );
  await assert.rejects(
    assertGameWagerEligible({ db, guildId, userId: playerId, wager: 0, nowSec: nowSec + 4010 }),
    (err: unknown) => err instanceof GameStoreError && err.status === 403,
  );
  await assert.rejects(
    submit2048Score({
      userId: playerId,
      guildId,
      score: 1200,
      maxTile: 128,
      moves: 80,
      durationSec: 25,
      nowMs: (nowSec + 4020) * 1000,
      db,
    }),
    (err: unknown) => err instanceof GameStoreError && err.status === 403,
  );
});
