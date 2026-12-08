import assert from "node:assert/strict";
import test from "node:test";
import { Long, type Db } from "mongodb";
import { validateDiscordAvatarUrl } from "../src/lib/discord-profiles.ts";
import {
  createConnect4Room,
  dispatchConnect4Action,
  joinConnect4Room,
  listConnect4Rooms,
  startConnect4Match,
} from "../src/lib/games/connect4-store.ts";
import { GameStoreError } from "../src/lib/games/game-core.ts";
import {
  createUnoRoom,
  listUnoRooms,
  UnoStoreError,
} from "../src/lib/games/uno-store.ts";
import {
  longToString,
  MOONYS_DEFAULT_GUILD_ID,
} from "../src/lib/moonys-db.ts";

type AnyDoc = Record<string, unknown>;

function normVal(v: unknown): string {
  if (Long.isLong(v)) return v.toString();
  if (v && typeof v === "object" && "low" in v && "high" in v) return longToString(v);
  return typeof v === "object" && v !== null ? JSON.stringify(v) : String(v);
}

function docMatches(doc: AnyDoc, filter: AnyDoc): boolean {
  for (const [k, fVal] of Object.entries(filter)) {
    const dVal = k.includes(".")
      ? k
          .split(".")
          .reduce<unknown>(
            (acc, part) => (acc && typeof acc === "object" ? (acc as AnyDoc)[part] : undefined),
            doc,
          )
      : doc[k];

    if (fVal && typeof fVal === "object" && !Long.isLong(fVal)) {
      const fObj = fVal as Record<string, unknown>;
      if (Array.isArray(fObj.$in)) {
        const target = normVal(dVal);
        if (!fObj.$in.some((item) => normVal(item) === target)) return false;
        continue;
      }
    }
    if (normVal(dVal) !== normVal(fVal)) return false;
  }
  return true;
}

function createMemoryDb(seed: Record<string, AnyDoc[]> = {}): Db {
  const store = new Map<string, AnyDoc[]>();
  for (const [name, rows] of Object.entries(seed)) {
    store.set(
      name,
      rows.map((r) => ({ ...r })),
    );
  }

  return {
    collection(name: string) {
      if (!store.has(name)) store.set(name, []);
      const rows = store.get(name)!;

      return {
        async createIndex() {
          return "idx";
        },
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
          const hit = rows.find((r) => docMatches(r, filter));
          return hit ? { ...hit } : null;
        },
        async countDocuments(filter: AnyDoc = {}) {
          return rows.filter((r) => docMatches(r, filter)).length;
        },
        async replaceOne(
          filter: AnyDoc,
          replacement: AnyDoc,
          opts?: { upsert?: boolean },
        ) {
          const idx = rows.findIndex((r) => docMatches(r, filter));
          if (idx >= 0) {
            const existingId = rows[idx]._id ?? filter._id;
            rows[idx] = { _id: existingId, ...replacement };
            return { matchedCount: 1, modifiedCount: 1 };
          }
          if (opts?.upsert) {
            rows.push({ _id: filter._id, ...replacement });
            return { matchedCount: 0, upsertedCount: 1 };
          }
          return { matchedCount: 0, modifiedCount: 0 };
        },
      };
    },
  } as unknown as Db;
}

const GUILD_ID = MOONYS_DEFAULT_GUILD_ID;
const HOST_ID = "111111111111111111";
const FRIEND_ID = "222222222222222222";
const BORROWER_ID = "333333333333333333";
const VOICE_CHANNEL_A = "999999999999999991";
const VOICE_CHANNEL_B = "999999999999999992";

test("Avatar Proxy strictly whitelists Discord CDN hosts and blocks SSRF / arbitrary origins", () => {
  const validCdn = validateDiscordAvatarUrl(
    "https://cdn.discordapp.com/avatars/914831312295165982/a_5f44e4362ab3c92ad934db40254e4d72.gif?size=128",
  );
  assert.ok(validCdn);
  assert.equal(validCdn.hostname, "cdn.discordapp.com");

  const validEmbed = validateDiscordAvatarUrl(
    "https://cdn.discordapp.com/embed/avatars/3.png",
  );
  assert.ok(validEmbed);

  // Reject non-https, non-Discord hosts, credentials, custom ports, and traversal
  assert.equal(
    validateDiscordAvatarUrl("http://cdn.discordapp.com/embed/avatars/1.png"),
    null,
  );
  assert.equal(
    validateDiscordAvatarUrl("https://evil.example.com/avatars/1/2.png"),
    null,
  );
  assert.equal(
    validateDiscordAvatarUrl("https://user:pass@cdn.discordapp.com/embed/avatars/1.png"),
    null,
  );
  assert.equal(
    validateDiscordAvatarUrl("https://cdn.discordapp.com:8443/embed/avatars/1.png"),
    null,
  );
  assert.equal(
    validateDiscordAvatarUrl("https://169.254.169.254/latest/meta-data"),
    null,
  );
});

test("Voice Channel Room Matching tags, filters, and pins rooms in the same Discord Voice Channel", async () => {
  const db = createMemoryDb({
    records: [
      {
        _id: `config/${GUILD_ID}/0`,
        guild: Long.fromString(GUILD_ID),
        bucket: "config",
        key: Long.ZERO,
        body: {},
      },
    ],
  });

  const host = {
    userId: HOST_ID,
    displayName: "Host Voice A",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/1.png",
  };

  // Room 1 in Voice Channel B, Room 2 in Voice Channel A, Room 3 Solo vs AI (must strip discordChannelId)
  await createUnoRoom({
    host,
    mode: "classic",
    maxPlayers: 4,
    format: "single",
    wager: 0,
    botDifficulty: "normal",
    isPrivate: false,
    autoFillBots: true,
    discordChannelId: VOICE_CHANNEL_B,
    guildId: GUILD_ID,
    nowMs: 1_000,
    db,
  });

  const voiceARoom = await createUnoRoom({
    host,
    mode: "classic",
    maxPlayers: 4,
    format: "single",
    wager: 0,
    botDifficulty: "normal",
    isPrivate: true, // Even private friend rooms in the same Voice Channel are discoverable to voice-mates!
    autoFillBots: true,
    discordChannelId: VOICE_CHANNEL_A,
    guildId: GUILD_ID,
    nowMs: 2_000,
    db,
  });

  const soloRoom = await createConnect4Room({
    host,
    wager: 0,
    botDifficulty: "normal",
    isPrivate: true,
    autoFillBot: true,
    quickSolo: true,
    discordChannelId: VOICE_CHANNEL_A,
    guildId: GUILD_ID,
    nowMs: 3_000,
    db,
  });
  assert.equal(soloRoom.discordChannelId, null);

  const listedForFriendInVoiceA = await listUnoRooms({
    viewerUserId: FRIEND_ID,
    guildId: GUILD_ID,
    channelId: VOICE_CHANNEL_A,
    db,
  });
  assert.equal(listedForFriendInVoiceA.rooms[0]?.roomId, voiceARoom.roomId);
  assert.equal(listedForFriendInVoiceA.rooms[0]?.discordChannelId, VOICE_CHANNEL_A);

  const listedForOutsider = await listConnect4Rooms({
    viewerUserId: FRIEND_ID,
    guildId: GUILD_ID,
    channelId: VOICE_CHANNEL_A,
    db,
  });
  assert.equal(listedForOutsider.rooms.length, 0);
});

test("Overdue /voan loan blocks wager > 0 with 403 while permitting wager === 0 free play", async () => {
  const db = createMemoryDb({
    records: [
      {
        _id: `config/${GUILD_ID}/0`,
        guild: Long.fromString(GUILD_ID),
        bucket: "config",
        key: Long.ZERO,
        body: {},
      },
      {
        _id: `wallet/${GUILD_ID}/${BORROWER_ID}`,
        guild: Long.fromString(GUILD_ID),
        bucket: "wallet",
        key: Long.fromString(BORROWER_ID),
        body: {
          wallet: 50_000,
          balance: 50_000,
          infinite_balance: false,
        },
      },
      {
        _id: `user_loan/${GUILD_ID}/101`,
        guild: Long.fromString(GUILD_ID),
        bucket: "user_loan",
        key: Long.fromNumber(101),
        body: {
          loan_id: "loan_overdue_1",
          user_id: Long.fromString(BORROWER_ID),
          principal: 20_000,
          remaining: 20_000,
          due_at: 1_700_000_000,
          status: "overdue",
        },
      },
    ],
  });

  const borrower = {
    userId: BORROWER_ID,
    displayName: "Borrower",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/2.png",
  };

  // Wager > 0 blocked with 403 on both shared games and UNO
  await assert.rejects(
    () =>
      createConnect4Room({
        host: borrower,
        wager: 1_000,
        botDifficulty: "normal",
        isPrivate: false,
        autoFillBot: false,
        guildId: GUILD_ID,
        db,
      }),
    (err: unknown) => err instanceof GameStoreError && err.status === 403,
  );

  await assert.rejects(
    () =>
      createUnoRoom({
        host: borrower,
        mode: "classic",
        maxPlayers: 2,
        format: "single",
        wager: 500,
        botDifficulty: "normal",
        isPrivate: false,
        autoFillBots: true,
        guildId: GUILD_ID,
        db,
      }),
    (err: unknown) => err instanceof UnoStoreError && err.status === 403,
  );

  // Wager === 0 free play ALWAYS succeeds!
  const freeRoom = await createConnect4Room({
    host: borrower,
    wager: 0,
    botDifficulty: "normal",
    isPrivate: false,
    autoFillBot: true,
    guildId: GUILD_ID,
    db,
  });
  assert.equal(freeRoom.wager, 0);
});

test("Optimistic CAS payout guard settles PvP wager pot exactly ONCE and prevents double-payout", async () => {
  const db = createMemoryDb({
    records: [
      {
        _id: `config/${GUILD_ID}/0`,
        guild: Long.fromString(GUILD_ID),
        bucket: "config",
        key: Long.ZERO,
        body: {},
      },
      {
        _id: `wallet/${GUILD_ID}/${HOST_ID}`,
        guild: Long.fromString(GUILD_ID),
        bucket: "wallet",
        key: Long.fromString(HOST_ID),
        body: { wallet: 10_000, balance: 10_000, infinite_balance: false },
      },
      {
        _id: `wallet/${GUILD_ID}/${FRIEND_ID}`,
        guild: Long.fromString(GUILD_ID),
        bucket: "wallet",
        key: Long.fromString(FRIEND_ID),
        body: { wallet: 10_000, balance: 10_000, infinite_balance: false },
      },
    ],
  });

  const p1 = {
    userId: HOST_ID,
    displayName: "Player 1",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/1.png",
  };
  const p2 = {
    userId: FRIEND_ID,
    displayName: "Player 2",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/2.png",
  };

  const created = await createConnect4Room({
    host: p1,
    wager: 1_000,
    botDifficulty: "normal",
    isPrivate: false,
    autoFillBot: false,
    guildId: GUILD_ID,
    db,
  });

  await joinConnect4Room({
    roomId: created.roomId,
    player: p2,
    db,
  });

  await startConnect4Match({
    roomId: created.roomId,
    actorUserId: HOST_ID,
    db,
  });

  // Both players locked 1,000 MC escrow -> each has 9,000 MC, pot = 2,000 MC
  const recordsCol = db.collection<{ _id: string; body?: AnyDoc }>("records");
  const w1During = await recordsCol.findOne({ _id: `wallet/${GUILD_ID}/${HOST_ID}` });
  assert.equal(w1During?.body?.wallet, 9_000);

  // Two concurrent resign actions fire simultaneously — at most ONE settles the 2,000 MC pot!
  await Promise.allSettled([
    dispatchConnect4Action({
      roomId: created.roomId,
      actorUserId: FRIEND_ID,
      payload: { type: "resign" },
      db,
    }),
    dispatchConnect4Action({
      roomId: created.roomId,
      actorUserId: FRIEND_ID,
      payload: { type: "resign" },
      db,
    }),
  ]);

  const w1After = await recordsCol.findOne({ _id: `wallet/${GUILD_ID}/${HOST_ID}` });
  const w2After = await recordsCol.findOne({ _id: `wallet/${GUILD_ID}/${FRIEND_ID}` });
  assert.equal(w1After?.body?.wallet, 11_000);
  assert.equal(w2After?.body?.wallet, 9_000);
});
