import assert from "node:assert/strict";
import test from "node:test";
import type { Db, Document } from "mongodb";
import { assertCanManageGiftcodes, buildRbacPermissions } from "../src/lib/rbac.ts";
import { getTetHubStatus } from "../src/lib/tet-events.ts";
import {
  canEditTetSchedule,
  defaultTet2027Schedule,
  listTetSchedules,
  setTetReminder,
  updateTetSchedule,
} from "../src/lib/tet-schedule.ts";

function makeMockDb(opts: {
  tetEnabled: boolean;
  tetUnlockAt: number;
  argActive: boolean;
  argWebClue: string;
}): Db {
  const eventDoc = {
    guild_id: "1516046884609720350",
    arg_active: opts.argActive,
    arg_web_clue: opts.argWebClue,
    arg_npc_keyword: "thien co",
    arg_winners: [],
    xongdat_active: true,
    xongdat_winners: [],
    xongdat_chat_completed: [],
    seduyen_free_ring_active: true,
    uno_2v2_teams: [],
  };

  return {
    collection(name: string) {
      if (name === "records") {
        return {
          async findOne(query: Record<string, unknown>) {
            const id = String(query._id ?? "");
            if (id.startsWith("tet_config/")) {
              return {
                _id: id,
                enabled: opts.tetEnabled,
                tet_unlock_at: opts.tetUnlockAt,
              };
            }
            return null;
          },
          find() {
            return {
              sort() {
                return {
                  limit() {
                    return {
                      async toArray() {
                        return [];
                      },
                    };
                  },
                };
              },
            };
          },
        };
      }
      if (name === "tet_special_events") {
        return {
          async findOne() {
            return eventDoc;
          },
        };
      }
      return {
        async findOne() {
          return null;
        },
        find() {
          return {
            async toArray() {
              return [];
            },
          };
        },
      };
    },
  } as unknown as Db;
}

test("getTetHubStatus blocks MEMBER when EventGate locked but allows OWNER_BOT preview", async () => {
  const futureUnlock = Math.floor(Date.now() / 1000) + 7200;
  const db = makeMockDb({
    tetEnabled: false,
    tetUnlockAt: futureUnlock,
    argActive: true,
    argWebClue: "SECRET-WEB-CLUE",
  });

  const memberView = await getTetHubStatus({
    guildId: "1516046884609720350",
    viewerId: "111",
    viewerRole: "MEMBER",
    db,
  });
  assert.equal(memberView.hasAccess, false);
  assert.equal(memberView.isOwnerPreview, false);
  assert.equal(memberView.argWebClue, null);

  const ownerView = await getTetHubStatus({
    guildId: "1516046884609720350",
    viewerId: "914831312295165982",
    viewerRole: "OWNER_BOT",
    db,
  });
  assert.equal(ownerView.hasAccess, true);
  assert.equal(ownerView.isOwnerPreview, true);
  assert.equal(ownerView.argActive, true);
  assert.equal(ownerView.argWebClue, "SECRET-WEB-CLUE");
});

test("getTetHubStatus hides argWebClue when arg_active is false", async () => {
  const db = makeMockDb({
    tetEnabled: true,
    tetUnlockAt: 0,
    argActive: false,
    argWebClue: "SHOULD-NOT-LEAK",
  });

  const memberView = await getTetHubStatus({
    guildId: "1516046884609720350",
    viewerId: "111",
    viewerRole: "MEMBER",
    db,
  });
  assert.equal(memberView.hasAccess, true);
  assert.equal(memberView.argActive, false);
  assert.equal(memberView.argWebClue, null);
});

test("EVENT_MANAGER can manage Tết events while MEMBER gets 403", () => {
  const emCtx = buildRbacPermissions("EVENT_MANAGER");
  assert.equal(emCtx.tier, "EVENT_MANAGER");
  assert.doesNotThrow(() => assertCanManageGiftcodes(emCtx));

  const memberCtx = buildRbacPermissions("MEMBER");
  assert.equal(memberCtx.tier, "MEMBER");
  assert.throws(() => assertCanManageGiftcodes(memberCtx), { status: 403 });
});

function matchesInFilter(val: unknown, filterVal: unknown): boolean {
  if (
    filterVal &&
    typeof filterVal === "object" &&
    "$in" in (filterVal as Record<string, unknown>)
  ) {
    const arr = (filterVal as { $in: unknown[] }).$in.map((x) => String(x));
    return arr.includes(String(val));
  }
  return String(val) === String(filterVal);
}

function makeScheduleMemoryDb(): {
  db: Db;
  scheduleDocs: Document[];
  reminderDocs: Document[];
} {
  const scheduleDocs: Document[] = [];
  const reminderDocs: Document[] = [];

  const matchesDoc = (doc: Document, filter: Document) =>
    Object.entries(filter).every(([k, fVal]) => matchesInFilter(doc[k], fVal));

  const db = {
    collection(name: string) {
      const store = name === "tet_event_schedules" ? scheduleDocs : reminderDocs;
      return {
        find(filter: Document = {}) {
          return {
            async toArray() {
              return store.filter((d) => matchesDoc(d, filter));
            },
          };
        },
        aggregate() {
          return {
            async toArray() {
              const counts = new Map<string, number>();
              for (const r of reminderDocs) {
                const k = String(r.event_key);
                counts.set(k, (counts.get(k) ?? 0) + 1);
              }
              return Array.from(counts.entries()).map(([_id, total]) => ({
                _id,
                total,
              }));
            },
          };
        },
        async updateOne(
          filter: Document,
          update: { $set?: Document; $setOnInsert?: Document },
          opts?: { upsert?: boolean },
        ) {
          const hit = store.find((d) => matchesDoc(d, filter));
          if (hit) {
            if (update.$set) Object.assign(hit, update.$set);
            return { matchedCount: 1, modifiedCount: 1 };
          }
          if (opts?.upsert) {
            const doc: Document = {
              ...(update.$setOnInsert ?? {}),
              ...(update.$set ?? {}),
            };
            store.push(doc);
            return { matchedCount: 0, upsertedCount: 1 };
          }
          return { matchedCount: 0, modifiedCount: 0 };
        },
        async updateMany(filter: Document, update: { $set?: Document }) {
          let modified = 0;
          for (const d of store) {
            if (matchesDoc(d, filter) && update.$set) {
              Object.assign(d, update.$set);
              modified += 1;
            }
          }
          return { modifiedCount: modified };
        },
        async deleteMany(filter: Document) {
          for (let i = store.length - 1; i >= 0; i -= 1) {
            if (matchesDoc(store[i], filter)) store.splice(i, 1);
          }
          return { deletedCount: 1 };
        },
      };
    },
  } as unknown as Db;

  return { db, scheduleDocs, reminderDocs };
}

test("auto-seeded Tết 2027 schedule, DM reminder toggle, reschedule reset & RBAC", async () => {
  const defaults = defaultTet2027Schedule();
  assert.equal(defaults.length, 4);
  const byKey = new Map(defaults.map((d) => [d.eventKey, d]));
  assert.equal(byKey.get("daugia")?.startAt, Date.parse("2027-02-04T20:30:00+07:00") / 1000);
  assert.equal(byKey.get("arg")?.startAt, Date.parse("2027-02-05T23:00:00+07:00") / 1000);
  assert.equal(byKey.get("xongdat")?.startAt, 1801846800);
  assert.equal(byKey.get("seduyen")?.startAt, Date.parse("2027-02-07T20:00:00+07:00") / 1000);

  const { db, scheduleDocs, reminderDocs } = makeScheduleMemoryDb();
  const guildId = "1516046884609720350";
  const userId = "914831312295165982";

  const seeded = await listTetSchedules({ db, guildId, viewerId: userId });
  assert.equal(seeded.length, 4);
  assert.equal(seeded.every((s) => !s.viewerSubscribed && s.subscriberCount === 0), true);

  await setTetReminder({
    db,
    guildId,
    userId,
    eventKey: "arg",
    subscribe: true,
    nowSec: 1800000000,
  });
  let afterOne = await listTetSchedules({ db, guildId, viewerId: userId });
  const argRow = afterOne.find((s) => s.eventKey === "arg");
  assert.equal(argRow?.viewerSubscribed, true);
  assert.equal(argRow?.subscriberCount, 1);

  await setTetReminder({
    db,
    guildId,
    userId,
    eventKey: "all",
    subscribe: true,
    nowSec: 1800000000,
  });
  afterOne = await listTetSchedules({ db, guildId, viewerId: userId });
  assert.equal(afterOne.every((s) => s.viewerSubscribed && s.subscriberCount === 1), true);

  // Mark notified & reminded_5m, then reschedule into future -> flags must reset!
  const targetSched = scheduleDocs.find((d) => d.event_key === "arg")!;
  targetSched.reminded_5m = true;
  targetSched.started_notified = true;
  const targetRem = reminderDocs.find((d) => d.event_key === "arg")!;
  targetRem.notified_5m = true;

  await updateTetSchedule({
    db,
    guildId,
    eventKey: "arg",
    startAt: 1805000360,
    channelId: "1516046884609720350",
    nowSec: 1805000000,
  });
  assert.equal(targetSched.reminded_5m, false);
  assert.equal(targetSched.started_notified, false);
  assert.equal(targetRem.notified_5m, false);

  await setTetReminder({
    db,
    guildId,
    userId,
    eventKey: "all",
    subscribe: false,
    nowSec: 1800000000,
  });
  const afterUnsub = await listTetSchedules({ db, guildId, viewerId: userId });
  assert.equal(afterUnsub.every((s) => !s.viewerSubscribed && s.subscriberCount === 0), true);

  assert.equal(canEditTetSchedule("OWNER_BOT"), true);
  assert.equal(canEditTetSchedule("OWNER_SERVER"), true);
  assert.equal(canEditTetSchedule("EVENT_MANAGER"), true);
  assert.equal(canEditTetSchedule("BOT_ADMIN"), false);
  assert.equal(canEditTetSchedule("MEMBER"), false);
});
