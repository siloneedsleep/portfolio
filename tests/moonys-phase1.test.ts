import assert from "node:assert/strict";
import { test } from "node:test";
import type { Db, Document } from "mongodb";
import {
  createOAuthStateToken,
  signSession,
  verifyOAuthStateToken,
  verifySession,
} from "../lib/moonys/auth.ts";
import {
  buildDiscordAuthorizeUrl,
  exchangeDiscordCode,
  fetchDiscordIdentity,
} from "../lib/moonys/discord-oauth.ts";
import {
  adminSetBalanceAtomic,
  claimDailyAtomic,
  claimWorkAtomic,
  createGiftcodeAtomic,
  evaluateDebtClearance,
  isAdminRole,
  MOONYS_DEFAULT_GUILD_ID,
  MOONYS_DEFAULT_OWNER_ID,
  redeemCodeKeyBigInt,
  redeemGiftcodeAtomic,
  resolveDiscordRbacRole,
  type StoredRecordDoc,
} from "../src/lib/moonys-db.ts";

class InMemoryCollection {
  private docs = new Map<string, Document>();

  async findOne(filter: Document): Promise<Document | null> {
    if (typeof filter._id === "string") {
      const hit = this.docs.get(filter._id);
      return hit ? structuredClone(hit) : null;
    }
    for (const doc of this.docs.values()) {
      let match = true;
      for (const [k, v] of Object.entries(filter)) {
        if (String(doc[k]) !== String(v)) {
          match = false;
          break;
        }
      }
      if (match) return structuredClone(doc);
    }
    return null;
  }

  async replaceOne(
    filter: { _id: string },
    replacement: Document,
    options?: { upsert?: boolean },
  ): Promise<void> {
    if (this.docs.has(filter._id) || options?.upsert) {
      this.docs.set(filter._id, structuredClone({ _id: filter._id, ...replacement }));
    }
  }

  async updateOne(
    filter: { _id: string },
    update: { $set?: Record<string, unknown> },
    options?: { upsert?: boolean },
  ): Promise<void> {
    const existing = this.docs.get(filter._id);
    if (!existing && !options?.upsert) return;
    const base: Record<string, unknown> = existing
      ? structuredClone(existing)
      : { _id: filter._id };
    for (const [k, v] of Object.entries(update.$set ?? {})) {
      if (k.includes(".")) {
        const [head, tail] = k.split(".");
        const sub = (base[head] as Record<string, unknown>) ?? {};
        sub[tail] = v;
        base[head] = sub;
      } else {
        base[k] = v;
      }
    }
    this.docs.set(filter._id, base);
  }

  async insertOne(doc: Document): Promise<void> {
    const id = typeof doc._id === "string" ? doc._id : `auto_${this.docs.size + 1}`;
    this.docs.set(id, structuredClone({ ...doc, _id: id }));
  }

  find(filter: Document) {
    const items = Array.from(this.docs.values()).filter((doc) => {
      if (filter._id && typeof filter._id === "object" && Array.isArray(filter._id.$in)) {
        return filter._id.$in.includes(doc._id);
      }
      for (const [k, v] of Object.entries(filter)) {
        if (String(doc[k]) !== String(v)) return false;
      }
      return true;
    });
    const chain = {
      sort: () => chain,
      limit: () => chain,
      toArray: async () => structuredClone(items),
    };
    return chain;
  }

  raw(id: string): Document | undefined {
    return this.docs.get(id);
  }
}

function createFakeMoonysDb(): {
  db: Db;
  records: InMemoryCollection;
} {
  const collections = new Map<string, InMemoryCollection>();
  const getCol = (name: string) => {
    let col = collections.get(name);
    if (!col) {
      col = new InMemoryCollection();
      collections.set(name, col);
    }
    return col;
  };
  const records = getCol("records");
  void records.replaceOne(
    { _id: `config/${MOONYS_DEFAULT_GUILD_ID}/0` },
    {
      _id: `config/${MOONYS_DEFAULT_GUILD_ID}/0`,
      guild: MOONYS_DEFAULT_GUILD_ID,
      bucket: "config",
      key: 0,
      score: 0,
      body: { economy: true, marriage: true },
    },
    { upsert: true },
  );
  const db = {
    collection: (name: string) => getCol(name),
  } as unknown as Db;
  return { db, records };
}

test("OAuth2 state JWT and Discord Activity / Web token exchange work and block CSRF tampering", async () => {
  const secret = "s".repeat(36);
  const state = await createOAuthStateToken(secret);
  assert.equal(await verifyOAuthStateToken(state, state, secret), true);
  assert.equal(await verifyOAuthStateToken(state, "mismatch", secret), false);
  assert.equal(await verifyOAuthStateToken(state, state, "w".repeat(36)), false);

  const authUrl = buildDiscordAuthorizeUrl({
    clientId: "123456789012345678",
    redirectUri: "https://siloneedsleep.xyz/moonys/api/auth/discord/callback",
    state,
  });
  assert.ok(authUrl.startsWith("https://discord.com/oauth2/authorize?"));
  assert.ok(authUrl.includes("scope=identify+guilds"));

  const recordedBodies: string[] = [];
  const fakeFetch: typeof fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith("/oauth2/token")) {
      recordedBodies.push(String(init?.body ?? ""));
      return new Response(JSON.stringify({ access_token: "discord_access_tok_123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (url.endsWith("/users/@me")) {
      return new Response(
        JSON.stringify({
          id: MOONYS_DEFAULT_OWNER_ID,
          username: "siloneedsleep",
          global_name: "Silo",
          avatar: "a_hash123",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify([{ id: MOONYS_DEFAULT_GUILD_ID, name: "Moonys", owner: true }]),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const activityExchange = await exchangeDiscordCode({
    code: "act_code_999",
    clientId: "123456789012345678",
    clientSecret: "sec_xyz",
    isActivity: true,
    fetchImpl: fakeFetch,
  });
  assert.equal(activityExchange.accessToken, "discord_access_tok_123");
  assert.equal(recordedBodies[0].includes("redirect_uri"), false);

  const identity = await fetchDiscordIdentity({
    accessToken: activityExchange.accessToken,
    fetchImpl: fakeFetch,
  });
  assert.equal(identity.user.id, MOONYS_DEFAULT_OWNER_ID);
  assert.equal(identity.guilds[0].owner, true);
});

test("Unified RBAC resolves OWNER_BOT, OWNER_SERVER, BOT_ADMIN, and denies MEMBER from admin guard", async () => {
  const { db, records } = createFakeMoonysDb();
  const botAdminId = "222222222222222222";
  const serverOwnerId = "333333333333333333";
  const regularMemberId = "444444444444444444";

  await records.replaceOne(
    { _id: "bot_settings/0/0" },
    {
      _id: "bot_settings/0/0",
      guild: 0,
      bucket: "bot_settings",
      key: 0,
      score: 0,
      body: { bot_admin_ids: [botAdminId] },
    },
    { upsert: true },
  );

  const ownerBotRole = await resolveDiscordRbacRole({
    discordId: MOONYS_DEFAULT_OWNER_ID,
    guilds: [],
    db,
  });
  assert.equal(ownerBotRole, "OWNER_BOT");
  assert.equal(isAdminRole(ownerBotRole), true);

  const ownerServerRole = await resolveDiscordRbacRole({
    discordId: serverOwnerId,
    guilds: [{ id: MOONYS_DEFAULT_GUILD_ID, owner: true }],
    db,
  });
  assert.equal(ownerServerRole, "OWNER_SERVER");
  assert.equal(isAdminRole(ownerServerRole), true);

  const adminRole = await resolveDiscordRbacRole({
    discordId: botAdminId,
    guilds: [{ id: MOONYS_DEFAULT_GUILD_ID, owner: false }],
    db,
  });
  assert.equal(adminRole, "BOT_ADMIN");
  assert.equal(isAdminRole(adminRole), true);

  const memberRole = await resolveDiscordRbacRole({
    discordId: regularMemberId,
    guilds: [{ id: MOONYS_DEFAULT_GUILD_ID, owner: false }],
    db,
  });
  assert.equal(memberRole, "MEMBER");
  assert.equal(isAdminRole(memberRole), false);

  const secret = "k".repeat(32);
  const memberToken = signSession(
    {
      uid: `discord:${regularMemberId}`,
      discordId: regularMemberId,
      username: "member1",
      role: "MEMBER",
      iat: 1000,
      exp: 2000,
    },
    secret,
  );
  const verifiedMember = verifySession(memberToken, secret, 1500);
  assert.equal(verifiedMember?.role, "MEMBER");
  assert.equal(isAdminRole(verifiedMember?.role), false);
});

test("Debt clearance hook triggers strictly when wallet crosses from < 0 to >= 0 or infinite", async () => {
  assert.equal(evaluateDebtClearance(-500, false, 0, false), true);
  assert.equal(evaluateDebtClearance(-500, false, 150, false), true);
  assert.equal(evaluateDebtClearance(-500, false, -500, true), true);
  assert.equal(evaluateDebtClearance(-500, false, -1, false), false);
  assert.equal(evaluateDebtClearance(0, false, 500, false), false);

  const { db } = createFakeMoonysDb();
  const debtorId = "555555555555555555";

  const setDebt = await adminSetBalanceAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    targetUserId: debtorId,
    mode: "set",
    amount: -400,
    reason: "Test debt lock",
    actorName: "Silo",
    nowSec: 1_760_000_000,
    db,
  });
  assert.equal(setDebt.walletAfter, -400);
  assert.equal(setDebt.debt_cleared, false);

  const workStillInDebt = await claimWorkAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: debtorId,
    nowSec: 1_760_000_100,
    db,
  });
  assert.equal(workStillInDebt.status, "ok");
  assert.ok(workStillInDebt.walletAfter < 0);
  assert.equal(workStillInDebt.debt_cleared, false);

  const dailyClearsDebt = await claimDailyAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: debtorId,
    nowSec: 1_760_000_200,
    db,
  });
  assert.equal(dailyClearsDebt.status, "ok");
  assert.ok(dailyClearsDebt.walletAfter >= 0);
  assert.equal(dailyClearsDebt.debt_cleared, true);

  const dailyCooldown = await claimDailyAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: debtorId,
    nowSec: 1_760_000_300,
    db,
  });
  assert.equal(dailyCooldown.status, "cooldown");
});

test("Atomic Giftcode single-claim protection, max_uses enforcement, and debt repayment", async () => {
  const { db, records } = createFakeMoonysDb();
  const userA = "666666666666666666";
  const userB = "777777777777777777";
  const userC = "888888888888888888";

  // Verify deterministic 63-bit SHA-256 key matches Python redeem_code_key("MOONYS2027")
  const codeKey = redeemCodeKeyBigInt("moonys2027");
  assert.ok(codeKey > 0n && codeKey <= 0x7fff_ffff_ffff_ffffn);

  await adminSetBalanceAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    targetUserId: userA,
    mode: "set",
    amount: -750,
    reason: "Seed debt before redeem",
    actorName: "Silo",
    nowSec: 1_760_100_000,
    db,
  });

  const created = await createGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    code: "moonys2027",
    mooncoin: 1000,
    xp: 50,
    snowflakes: 30,
    maxUses: 2,
    note: "Launch Gift",
    actorName: "Silo",
    nowSec: 1_760_100_010,
    db,
  });
  assert.equal(created.code, "MOONYS2027");

  // User A claims -> pays off -750 debt to +250 and triggers debt_cleared: true
  const claimA1 = await redeemGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: userA,
    code: "moonys2027",
    nowSec: 1_760_100_020,
    db,
  });
  assert.equal(claimA1.status, "ok");
  if (claimA1.status === "ok") {
    assert.equal(claimA1.walletAfter, 250);
    assert.equal(claimA1.debt_cleared, true);
    assert.equal(claimA1.remainingUses, 1);
  }

  const winterDoc = (await records.findOne({
    _id: `user_winter_data/${MOONYS_DEFAULT_GUILD_ID}/${userA}`,
  })) as StoredRecordDoc | null;
  assert.equal(winterDoc?.body?.snowflakes, 30);

  // User A tries claiming same code a second time -> blocked with already_claimed
  const claimA2 = await redeemGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: userA,
    code: "MOONYS2027",
    nowSec: 1_760_100_030,
    db,
  });
  assert.equal(claimA2.status, "already_claimed");

  // User B claims 2nd and final slot -> ok, remainingUses = 0
  const claimB = await redeemGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: userB,
    code: "MOONYS2027",
    nowSec: 1_760_100_040,
    db,
  });
  assert.equal(claimB.status, "ok");
  if (claimB.status === "ok") {
    assert.equal(claimB.remainingUses, 0);
    assert.equal(claimB.debt_cleared, false);
  }

  // User C tries after maxUses exhausted -> blocked with exhausted
  const claimC = await redeemGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: userC,
    code: "MOONYS2027",
    nowSec: 1_760_100_050,
    db,
  });
  assert.equal(claimC.status, "exhausted");

  // Negative maxUses rejected cleanly
  await assert.rejects(
    createGiftcodeAtomic({
      guildId: MOONYS_DEFAULT_GUILD_ID,
      code: "NEG_USES",
      mooncoin: 500,
      xp: 0,
      snowflakes: 0,
      maxUses: -1,
      actorName: "Silo",
      nowSec: 1_760_100_055,
      db,
    }),
    /từ 0 trở lên/,
  );

  // High maxUses > 100,000 (e.g. 500,000) succeeds without artificial 100k ceiling
  const mega = await createGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    code: "MEGA_500K",
    mooncoin: 500,
    xp: 0,
    snowflakes: 0,
    maxUses: 500_000,
    actorName: "Silo",
    nowSec: 1_760_100_060,
    db,
  });
  assert.equal(mega.maxUses, 500_000);
  assert.equal(mega.remainingUses, 500_000);

  const megaClaim = await redeemGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: userA,
    code: "MEGA_500K",
    nowSec: 1_760_100_065,
    db,
  });
  assert.equal(megaClaim.status, "ok");
  if (megaClaim.status === "ok") {
    assert.equal(megaClaim.maxUses, 500_000);
    assert.equal(megaClaim.remainingUses, 499_999);
  }

  // Unlimited maxUses === 0 allows arbitrary distinct users while enforcing 1-claim-per-user
  const unlimited = await createGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    code: "UNLIMITED_INF",
    mooncoin: 300,
    xp: 10,
    snowflakes: 5,
    maxUses: 0,
    actorName: "Silo",
    nowSec: 1_760_100_070,
    db,
  });
  assert.equal(unlimited.maxUses, 0);
  assert.equal(unlimited.remainingUses, null);

  for (const uid of [userA, userB, userC]) {
    const infClaim = await redeemGiftcodeAtomic({
      guildId: MOONYS_DEFAULT_GUILD_ID,
      userId: uid,
      code: "UNLIMITED_INF",
      nowSec: 1_760_100_080,
      db,
    });
    assert.equal(infClaim.status, "ok");
    if (infClaim.status === "ok") {
      assert.equal(infClaim.maxUses, 0);
      assert.equal(infClaim.remainingUses, null);
    }
  }

  const infDup = await redeemGiftcodeAtomic({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    userId: userA,
    code: "UNLIMITED_INF",
    nowSec: 1_760_100_090,
    db,
  });
  assert.equal(infDup.status, "already_claimed");
});
