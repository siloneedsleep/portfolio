import assert from "node:assert/strict";
import test from "node:test";
import type { Db } from "mongodb";
import { assertCanManageGiftcodes, buildRbacPermissions } from "../src/lib/rbac.ts";
import { getTetHubStatus } from "../src/lib/tet-events.ts";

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
