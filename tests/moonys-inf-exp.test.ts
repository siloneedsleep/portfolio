import assert from "node:assert/strict";
import { test } from "node:test";
import { Long, type Db, type Document } from "mongodb";
import {
  getLeaderboards,
  getLiveUserProfile,
  MOONYS_DEFAULT_GUILD_ID,
  MOONYS_DEFAULT_OWNER_ID,
  recordDocId,
  ringPresentation,
} from "../src/lib/moonys-db.ts";

class InMemoryCursor {
  private items: Document[];
  constructor(items: Document[]) {
    this.items = items;
  }
  sort(spec: Record<string, 1 | -1>) {
    this.items.sort((a, b) => {
      for (const [k, dir] of Object.entries(spec)) {
        const av = Number(a[k] ?? 0);
        const bv = Number(b[k] ?? 0);
        if (av !== bv) return dir === -1 ? bv - av : av - bv;
      }
      return 0;
    });
    return this;
  }
  limit(n: number) {
    this.items = this.items.slice(0, n);
    return this;
  }
  async toArray() {
    return this.items.map((d) => structuredClone(d));
  }
}

class InMemoryCollection {
  private docs = new Map<string, Document>();
  seed(doc: Document) {
    this.docs.set(String(doc._id), structuredClone(doc));
  }
  async findOne(filter: Document): Promise<Document | null> {
    if (typeof filter._id === "string") {
      const hit = this.docs.get(filter._id);
      return hit ? structuredClone(hit) : null;
    }
    return null;
  }
  find(filter: Document) {
    const matched: Document[] = [];
    for (const doc of this.docs.values()) {
      if (filter.bucket && doc.bucket !== filter.bucket) continue;
      matched.push(doc);
    }
    return new InMemoryCursor(matched);
  }
}

function createFakeDb() {
  const cols = new Map<string, InMemoryCollection>();
  const getCol = (name: string) => {
    let c = cols.get(name);
    if (!c) {
      c = new InMemoryCollection();
      cols.set(name, c);
    }
    return c;
  };
  return {
    getCol,
    db: {
      collection: (name: string) => getCol(name),
    } as unknown as Db,
  };
}

test("Infinite EXP renders 100% progress without NaN and ranks #1 on leaderboard", async () => {
  const { db, getCol } = createFakeDb();
  const guildLong = Long.fromString(MOONYS_DEFAULT_GUILD_ID);
  const ownerLong = Long.fromString(MOONYS_DEFAULT_OWNER_ID);
  const memberId = "123456789012345678";
  const memberLong = Long.fromString(memberId);

  const records = getCol("records");
  records.seed({
    _id: recordDocId("config", MOONYS_DEFAULT_GUILD_ID, 0),
    guild: guildLong,
    bucket: "config",
    key: Long.ZERO,
    score: 0,
    body: {},
  });
  records.seed({
    _id: recordDocId("wallet", MOONYS_DEFAULT_GUILD_ID, MOONYS_DEFAULT_OWNER_ID),
    guild: guildLong,
    bucket: "wallet",
    key: ownerLong,
    score: 1000,
    body: {
      wallet: 1000,
      infinite_balance: true,
      infinite_exp: true,
      level: 1,
      xp: 0,
    },
  });
  records.seed({
    _id: recordDocId("user_level_data", MOONYS_DEFAULT_GUILD_ID, MOONYS_DEFAULT_OWNER_ID),
    guild: guildLong,
    bucket: "user_level_data",
    key: ownerLong,
    score: 0,
    body: {
      xp: 0,
      infinite_exp: true,
      total_messages: 88,
      voice_minutes: 120,
    },
  });
  records.seed({
    _id: recordDocId("user_level_data", MOONYS_DEFAULT_GUILD_ID, memberId),
    guild: guildLong,
    bucket: "user_level_data",
    key: memberLong,
    score: 950_000,
    body: {
      xp: 950_000,
      infinite_exp: false,
      total_messages: 500,
      voice_minutes: 300,
    },
  });

  const profile = await getLiveUserProfile({
    userId: MOONYS_DEFAULT_OWNER_ID,
    guildId: MOONYS_DEFAULT_GUILD_ID,
    fallbackName: "SiloOwner",
    db,
  });
  assert.equal(profile.infiniteExp, true);
  assert.equal(profile.xpProgressPercent, 100);
  assert.equal(Number.isNaN(profile.xpProgressPercent), false);

  const lb = await getLeaderboards({
    guildId: MOONYS_DEFAULT_GUILD_ID,
    db,
  });
  assert.equal(lb.level.length, 2);
  assert.equal(lb.level[0]?.userId, MOONYS_DEFAULT_OWNER_ID);
  assert.equal(lb.level[0]?.infiniteExp, true);
  assert.equal(lb.level[1]?.userId, memberId);
  assert.equal(lb.level[1]?.infiniteExp, false);
});

test("ringPresentation respects customized shop ring on Owner couples", () => {
  const defaultOwner = ringPresentation("ring", true);
  assert.equal(defaultOwner.key, "owner_bot");

  const customizedDiamond = ringPresentation("diamond_ring", false);
  assert.equal(customizedDiamond.key, "diamond_ring");
  assert.equal(customizedDiamond.name, "Nhẫn Kim Cương");
});
