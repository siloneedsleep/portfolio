import assert from "node:assert/strict";
import { test } from "node:test";
import type { Db, Document } from "mongodb";
import {
  applyUnoAction,
  buildOfficialUnoDeck,
  cardPointValue,
  drawCardsFromPiles,
  startUnoRound,
  UnoEngineError,
  type UnoCard,
  type UnoEngineState,
  type UnoSeatState,
} from "../src/lib/games/uno-engine.ts";
import {
  assertUnoWagerEligible,
  createUnoRoom,
  dispatchUnoRoomAction,
  getUserUnoStats,
  joinUnoRoom,
  sanitizeRoomForViewer,
  UnoStoreError,
  type UnoRoomDoc,
} from "../src/lib/games/uno-store.ts";
import { MOONYS_DEFAULT_GUILD_ID, recordDocId } from "../src/lib/moonys-db.ts";

const GUILD = MOONYS_DEFAULT_GUILD_ID;
const P1 = "300000000000000001";
const P2 = "300000000000000002";
const P3 = "300000000000000003";
const P4 = "300000000000000004";

class InMemoryCollection {
  docs = new Map<string, Document>();

  private matches(doc: Document, filter: Document): boolean {
    for (const [k, v] of Object.entries(filter)) {
      if (v && typeof v === "object" && !Array.isArray(v) && "$gt" in v) {
        if (!(Number(doc[k]) > Number((v as { $gt: number }).$gt))) return false;
        continue;
      }
      if (String(doc[k]) !== String(v)) return false;
    }
    return true;
  }

  async findOne(filter: Document): Promise<Document | null> {
    if (typeof filter._id === "string") {
      const hit = this.docs.get(filter._id);
      return hit && this.matches(hit, filter) ? structuredClone(hit) : null;
    }
    for (const doc of this.docs.values()) {
      if (this.matches(doc, filter)) return structuredClone(doc);
    }
    return null;
  }

  async replaceOne(
    filter: Document,
    replacement: Document,
    options?: { upsert?: boolean },
  ): Promise<{ matchedCount: number }> {
    const id = String(filter._id);
    const existing = this.docs.get(id);
    const versionOk =
      filter.version === undefined || (existing !== undefined && existing.version === filter.version);
    const matched = existing !== undefined && versionOk;
    if (matched || (!existing && options?.upsert)) {
      this.docs.set(id, structuredClone({ ...replacement, _id: id }));
    }
    return { matchedCount: matched ? 1 : 0 };
  }

  async createIndex(): Promise<string> {
    return "ok";
  }

  find(filter: Document) {
    const items = [...this.docs.values()].filter((d) => this.matches(d, filter));
    const cursor = {
      sort: () => cursor,
      limit: () => cursor,
      project: () => cursor,
      toArray: async () => items.map((d) => structuredClone(d)),
    };
    return cursor;
  }

  async countDocuments(filter: Document): Promise<number> {
    return [...this.docs.values()].filter((d) => this.matches(d, filter)).length;
  }
}

function makeDb() {
  const cols = new Map<string, InMemoryCollection>();
  const db = {
    collection(name: string) {
      if (!cols.has(name)) cols.set(name, new InMemoryCollection());
      return cols.get(name)!;
    },
  };
  return { db: db as unknown as Db, cols };
}

function seedWallet(db: Db, userId: string, wallet: number, infinite = false) {
  const col = db.collection("records") as unknown as InMemoryCollection;
  col.docs.set(recordDocId("wallet", GUILD, userId), {
    _id: recordDocId("wallet", GUILD, userId),
    bucket: "wallet",
    body: { wallet, balance: wallet, infinite_balance: infinite },
  });
}

function walletOf(db: Db, userId: string): number {
  const col = db.collection("records") as unknown as InMemoryCollection;
  return Number(col.docs.get(recordDocId("wallet", GUILD, userId))?.body?.wallet ?? 0);
}

function card(id: string, color: UnoCard["color"], value: UnoCard["value"]): UnoCard {
  return { id, color, value };
}

function seat(i: number, hand: UnoCard[], type: "human" | "bot" = "human"): UnoSeatState {
  return {
    seat: i,
    type,
    userId: [P1, P2, P3, P4][i],
    displayName: `P${i + 1}`,
    avatarUrl: "",
    team: (i % 2) as 0 | 1,
    hand,
    score: 0,
    unoArmed: false,
    hasCalledUno: false,
    unoCatches: 0,
    challengesWon: 0,
    connected: true,
  };
}

function filler(n: number, prefix = "f"): UnoCard[] {
  return Array.from({ length: n }, (_, i) => card(`${prefix}${i}`, "yellow", "9"));
}

function makeState(hands: UnoCard[][], top: UnoCard, extra: Partial<UnoEngineState> = {}): UnoEngineState {
  return {
    mode: "classic",
    format: "single",
    targetScore: 0,
    roundNumber: 1,
    status: "playing",
    seats: hands.map((h, i) => seat(i, h)),
    teamScores: [0, 0],
    drawPile: filler(30, "d"),
    discardPile: [top],
    activeColor: top.color === "wild" ? "red" : top.color,
    direction: 1,
    currentSeat: 0,
    turnPhase: "play_or_draw",
    drawnCardId: null,
    pendingWild4: null,
    lastChallengeVerdict: null,
    unoVulnerableSeat: null,
    lastRoundSummary: null,
    matchWinnerSeats: [],
    events: [],
    ...extra,
  };
}

test("official deck has exactly 108 cards with correct composition", () => {
  const deck = buildOfficialUnoDeck();
  assert.equal(deck.length, 108);
  assert.equal(new Set(deck.map((c) => c.id)).size, 108);
  for (const color of ["red", "yellow", "green", "blue"] as const) {
    const ofColor = deck.filter((c) => c.color === color);
    assert.equal(ofColor.length, 25);
    assert.equal(ofColor.filter((c) => c.value === "0").length, 1);
    for (const v of ["1", "9", "skip", "reverse", "draw2"] as const) {
      assert.equal(ofColor.filter((c) => c.value === v).length, 2);
    }
  }
  assert.equal(deck.filter((c) => c.value === "wild").length, 4);
  assert.equal(deck.filter((c) => c.value === "wild_draw4").length, 4);
});

test("card point values follow official scoring", () => {
  assert.equal(cardPointValue(card("a", "red", "7")), 7);
  assert.equal(cardPointValue(card("b", "red", "skip")), 20);
  assert.equal(cardPointValue(card("c", "blue", "draw2")), 20);
  assert.equal(cardPointValue(card("d", "wild", "wild")), 50);
  assert.equal(cardPointValue(card("e", "wild", "wild_draw4")), 50);
});

test("empty draw pile reshuffles discard pile except top card", () => {
  const piles = {
    drawPile: [] as UnoCard[],
    discardPile: [card("x1", "red", "1"), card("x2", "wild", "wild"), card("top", "blue", "5")],
  };
  const drawn = drawCardsFromPiles(piles, 2, () => 0.3);
  assert.equal(drawn.length, 2);
  assert.deepEqual(piles.discardPile.map((c) => c.id), ["top"]);
  assert.ok(drawn.every((c) => c.id !== "top"));
});

test("deal gives 7 cards each and never opens with Wild +4", () => {
  const seats = [0, 1, 2, 3].map((i) => seat(i, []));
  for (let r = 0; r < 25; r += 1) {
    let s = r + 1;
    const rng = () => {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
    const st = startUnoRound({ seats, mode: "classic", format: "single", rng, now: 1 });
    assert.notEqual(st.discardPile[0].value, "wild_draw4");
    const total = st.seats.reduce((n, x) => n + x.hand.length, 0);
    assert.ok(total === 28 || total === 30);
  }
});

function deckWithFirst(first: UnoCard): UnoCard[] {
  const rest = buildOfficialUnoDeck().filter((c) => c.id !== first.id);
  const top = rest.splice(rest.length - 28, 28);
  return [...rest, first, ...top];
}

test("first card rules: wild_draw4 rotated, wild asks color, skip, reverse, draw2", () => {
  const seats4 = [0, 1, 2, 3].map((i) => seat(i, []));

  const d4 = startUnoRound({ seats: seats4, mode: "classic", format: "single", customDeck: deckWithFirst(card("w_d4_1", "wild", "wild_draw4")), now: 1 });
  assert.notEqual(d4.discardPile[0].value, "wild_draw4");

  const w = startUnoRound({ seats: seats4, mode: "classic", format: "single", customDeck: deckWithFirst(card("w_wild_1", "wild", "wild")), now: 1 });
  assert.equal(w.turnPhase, "choose_initial_color");
  assert.equal(w.activeColor, "pending");
  const chosen = applyUnoAction(w, 0, { type: "choose_initial_color", chosenColor: "green" }, { now: 2 });
  assert.equal(chosen.activeColor, "green");
  assert.equal(chosen.currentSeat, 0);

  const sk = startUnoRound({ seats: seats4, mode: "classic", format: "single", customDeck: deckWithFirst(card("r_skip_1", "red", "skip")), now: 1 });
  assert.equal(sk.currentSeat, 1);

  const rv = startUnoRound({ seats: seats4, mode: "classic", format: "single", customDeck: deckWithFirst(card("r_reverse_1", "red", "reverse")), now: 1 });
  assert.equal(rv.direction, -1);
  assert.equal(rv.currentSeat, 3);

  const d2 = startUnoRound({ seats: seats4, mode: "classic", format: "single", customDeck: deckWithFirst(card("r_draw2_1", "red", "draw2")), now: 1 });
  assert.equal(d2.seats[0].hand.length, 9);
  assert.equal(d2.currentSeat, 1);
});

test("reverse acts as skip with 2 players but reverses with 4", () => {
  const two = makeState([[card("r", "red", "reverse"), ...filler(3)], filler(4, "g")], card("t", "red", "5"));
  const after2 = applyUnoAction(two, 0, { type: "play", cardId: "r" }, { now: 1 });
  assert.equal(after2.currentSeat, 0);

  const four = makeState(
    [[card("r", "red", "reverse"), ...filler(3)], filler(4, "a"), filler(4, "b"), filler(4, "c")],
    card("t", "red", "5"),
  );
  const after4 = applyUnoAction(four, 0, { type: "play", cardId: "r" }, { now: 1 });
  assert.equal(after4.direction, -1);
  assert.equal(after4.currentSeat, 3);
});

test("no stacking: +2 forces draw and skip; victim cannot respond with +2", () => {
  const st = makeState(
    [[card("p2", "red", "draw2"), ...filler(3)], [card("q2", "blue", "draw2"), ...filler(3, "z")], filler(4, "b")],
    card("t", "red", "5"),
  );
  const after = applyUnoAction(st, 0, { type: "play", cardId: "p2" }, { now: 1 });
  assert.equal(after.seats[1].hand.length, 6);
  assert.equal(after.currentSeat, 2);
  assert.throws(() => applyUnoAction(after, 1, { type: "play", cardId: "q2" }), UnoEngineError);
});

test("draw-1: playable drawn card offers play or pass; unplayable auto-advances", () => {
  const playableDraw = makeState([filler(3, "h"), filler(3, "o")], card("t", "red", "5"), {
    activeColor: "red",
    drawPile: [card("drawn", "red", "8")],
  });
  const a = applyUnoAction(playableDraw, 0, { type: "draw" }, { now: 1 });
  assert.equal(a.turnPhase, "drawn_playable");
  assert.equal(a.drawnCardId, "drawn");
  assert.equal(a.currentSeat, 0);
  const passed = applyUnoAction(a, 0, { type: "pass_drawn" }, { now: 2 });
  assert.equal(passed.currentSeat, 1);
  const played = applyUnoAction(a, 0, { type: "play_drawn" }, { now: 2 });
  assert.equal(played.discardPile.at(-1)?.id, "drawn");

  const dead = makeState([filler(3, "h"), filler(3, "o")], card("t", "red", "5"), {
    activeColor: "red",
    drawPile: [card("drawn", "blue", "8")],
  });
  const b = applyUnoAction(dead, 0, { type: "draw" }, { now: 1 });
  assert.equal(b.turnPhase, "play_or_draw");
  assert.equal(b.currentSeat, 1);
});

test("wild +4 challenge: guilty bluffer draws 4 and victim keeps turn", () => {
  const st = makeState(
    [[card("w4", "wild", "wild_draw4"), card("red1", "red", "1"), ...filler(2)], filler(4, "v"), filler(4, "x")],
    card("t", "red", "5"),
  );
  const played = applyUnoAction(st, 0, { type: "play", cardId: "w4", chosenColor: "blue" }, { now: 1 });
  assert.equal(played.turnPhase, "awaiting_w4_challenge");
  const res = applyUnoAction(played, 1, { type: "challenge_w4", challenge: true }, { now: 2 });
  assert.equal(res.seats[0].hand.length, 3 + 4);
  assert.equal(res.seats[1].hand.length, 4);
  assert.equal(res.currentSeat, 1);
  assert.equal(res.lastChallengeVerdict?.wasBluffing, true);
  assert.equal(res.seats[1].challengesWon, 1);
});

test("wild +4 challenge: innocent play makes challenger draw 6 and lose turn", () => {
  const st = makeState(
    [[card("w4", "wild", "wild_draw4"), card("b1", "blue", "1"), ...filler(2)], filler(4, "v"), filler(4, "x")],
    card("t", "red", "5"),
  );
  const played = applyUnoAction(st, 0, { type: "play", cardId: "w4", chosenColor: "green" }, { now: 1 });
  const res = applyUnoAction(played, 1, { type: "challenge_w4", challenge: true }, { now: 2 });
  assert.equal(res.seats[1].hand.length, 10);
  assert.equal(res.currentSeat, 2);
  assert.equal(res.lastChallengeVerdict?.wasBluffing, false);

  const accepted = applyUnoAction(played, 1, { type: "challenge_w4", challenge: false }, { now: 2 });
  assert.equal(accepted.seats[1].hand.length, 8);
  assert.equal(accepted.currentSeat, 2);
});

test("UNO call protects; forgetting opens a +2 catch window", () => {
  const base = makeState(
    [[card("r1", "red", "1"), card("r2", "red", "2")], filler(4, "v"), filler(4, "x")],
    card("t", "red", "5"),
  );
  const called = applyUnoAction(base, 0, { type: "play", cardId: "r1", callUno: true }, { now: 1 });
  assert.equal(called.unoVulnerableSeat, null);
  assert.throws(() => applyUnoAction(called, 1, { type: "catch_uno", targetSeat: 0 }), UnoEngineError);

  const forgot = applyUnoAction(base, 0, { type: "play", cardId: "r1" }, { now: 1 });
  assert.equal(forgot.unoVulnerableSeat, 0);
  const caught = applyUnoAction(forgot, 2, { type: "catch_uno", targetSeat: 0 }, { now: 2 });
  assert.equal(caught.seats[0].hand.length, 3);
  assert.equal(caught.seats[2].unoCatches, 1);

  const late = applyUnoAction(forgot, 0, { type: "call_uno" }, { now: 2 });
  assert.equal(late.unoVulnerableSeat, null);
  assert.equal(late.seats[0].hasCalledUno, true);
});

test("final +2 is still drawn before points are counted (single round)", () => {
  const st = makeState(
    [[card("last", "red", "draw2")], [card("o1", "wild", "wild")], [card("o2", "blue", "skip")]],
    card("t", "red", "5"),
    { drawPile: [card("pa", "green", "3"), card("pb", "green", "4")] },
  );
  const end = applyUnoAction(st, 0, { type: "play", cardId: "last" }, { now: 1 });
  assert.equal(end.status, "finished");
  assert.equal(end.seats[1].hand.length, 3);
  assert.equal(end.lastRoundSummary?.pointsEarned, 50 + 3 + 4 + 20);
  assert.deepEqual(end.matchWinnerSeats, [0]);
});

test("500-point format ends round without finishing match below target; 2v2 scores team", () => {
  const st = makeState(
    [[card("last", "red", "1")], [card("o", "blue", "9")], filler(1, "tm"), [card("o2", "green", "8")]],
    card("t", "red", "5"),
    { format: "points500", targetScore: 500, mode: "2v2" },
  );
  const end = applyUnoAction(st, 0, { type: "play", cardId: "last" }, { now: 1 });
  assert.equal(end.status, "round_over");
  assert.equal(end.lastRoundSummary?.pointsEarned, 17);
  assert.equal(end.teamScores[0], 17);
  assert.equal(end.seats[2].score, 17);
});

function roomFromEngine(engine: UnoEngineState, mode: "classic" | "2v2" = "classic"): UnoRoomDoc {
  return {
    _id: "ABC123",
    roomId: "ABC123",
    guildId: GUILD,
    hostUserId: P1,
    hostName: "P1",
    mode,
    maxPlayers: engine.seats.length as 2 | 3 | 4,
    format: engine.format,
    wager: 0,
    botDifficulty: "normal",
    autoFillBots: true,
    isPrivate: false,
    status: engine.status,
    version: 1,
    lobbySeats: [],
    spectators: [],
    seatEmotes: {},
    emoteCooldowns: {},
    engine,
    turnDeadline: 0,
    nextRoundAt: 0,
    lastActionAt: 0,
    escrowLocked: false,
    escrowPot: 0,
    payoutSettled: false,
    payoutSummary: null,
    createdAt: 0,
    updatedAt: 0,
    expiresAt: new Date(0),
  };
}

test("sanitizer hides opponent hands, draw pile and wasBluffing; reveals teammate in 2v2", () => {
  const st = makeState(
    [[card("w4", "wild", "wild_draw4"), card("red1", "red", "1")], filler(3, "b"), filler(3, "c"), filler(3, "s")],
    card("t", "red", "5"),
    { mode: "2v2" },
  );
  const played = applyUnoAction(st, 0, { type: "play", cardId: "w4", chosenColor: "blue" }, { now: 1 });
  const room = roomFromEngine(played, "2v2");
  const view = sanitizeRoomForViewer(room, P2, 1);
  const json = JSON.stringify(view);
  assert.ok(!json.includes("wasBluffing"));
  assert.ok(!json.includes("\"drawPile\":"));
  assert.ok(!json.includes("\"d0\""));
  assert.equal(view.game?.seats[0].cards, null);
  assert.equal(view.game?.seats[2].cards, null);
  assert.equal(view.game?.seats[1].cards?.length, 3);
  assert.equal(view.game?.seats[3].cards?.length, 3);
  assert.equal(view.game?.seats[3].isTeammateHand, true);

  const spectator = sanitizeRoomForViewer(room, "399999999999999999", 1);
  assert.ok(spectator.isSpectator);
  assert.ok(spectator.game?.seats.every((s) => s.cards === null));
});

test("debt lockdown: free play allowed, wagers rejected with 403", async () => {
  const { db } = makeDb();
  seedWallet(db, P1, -50_000);
  await assertUnoWagerEligible({ db, guildId: GUILD, userId: P1, wager: 0 });
  await assert.rejects(
    assertUnoWagerEligible({ db, guildId: GUILD, userId: P1, wager: 100 }),
    (err: unknown) => err instanceof UnoStoreError && err.status === 403,
  );
  seedWallet(db, P2, -10, true);
  await assertUnoWagerEligible({ db, guildId: GUILD, userId: P2, wager: 50_000 });
  seedWallet(db, P3, 1_000);
  await assert.rejects(
    assertUnoWagerEligible({ db, guildId: GUILD, userId: P3, wager: 5_000, soloVsAi: true }),
    (err: unknown) => err instanceof UnoStoreError && err.status === 400,
  );
  await assert.rejects(
    assertUnoWagerEligible({ db, guildId: GUILD, userId: P3, wager: 777 }),
    (err: unknown) => err instanceof UnoStoreError && err.status === 400,
  );
});

test("solo vs AI escrow is capped at 5,000 MC and locked atomically", async () => {
  const { db } = makeDb();
  seedWallet(db, P1, 20_000);
  const host = { userId: P1, displayName: "P1", avatarUrl: "" };
  await assert.rejects(
    createUnoRoom({ db, host, guildId: GUILD, mode: "classic", maxPlayers: 4, format: "single", wager: 10_000, botDifficulty: "hard", isPrivate: true, autoFillBots: true, quickSolo: true }),
    (err: unknown) => err instanceof UnoStoreError && err.status === 400,
  );
  const view = await createUnoRoom({ db, host, guildId: GUILD, mode: "classic", maxPlayers: 4, format: "single", wager: 5_000, botDifficulty: "hard", isPrivate: true, autoFillBots: true, quickSolo: true, rng: () => 0.42 });
  assert.equal(view.escrowPot, 5_000);
  assert.equal(walletOf(db, P1), 15_000);
  assert.equal(view.game?.seats.filter((s) => s.type === "bot").length, 3);
  assert.equal(view.game?.seats[view.viewerSeat].cards?.length !== undefined, true);
});

test("PvP match: winner takes human pot, stats persist, optimistic version enforced", async () => {
  const { db } = makeDb();
  seedWallet(db, P1, 10_000);
  seedWallet(db, P2, 10_000);
  const created = await createUnoRoom({
    db,
    host: { userId: P1, displayName: "P1", avatarUrl: "" },
    guildId: GUILD,
    mode: "classic",
    maxPlayers: 2,
    format: "single",
    wager: 1_000,
    botDifficulty: "normal",
    isPrivate: false,
    autoFillBots: false,
  });
  await joinUnoRoom({ db, roomId: created.roomId, player: { userId: P2, displayName: "P2", avatarUrl: "" } });

  const rooms = db.collection("miniapp_uno_rooms") as unknown as InMemoryCollection;
  const stored = rooms.docs.get(created.roomId) as UnoRoomDoc;
  const engine = makeState([[card("win", "red", "3")], [card("o", "blue", "9"), card("o2", "green", "skip")]], card("t", "red", "5"));
  engine.seats[0].userId = P1;
  engine.seats[1].userId = P2;
  stored.engine = engine;
  stored.status = "playing";
  stored.escrowLocked = true;
  stored.escrowPot = 2_000;
  stored.version = 7;
  stored.turnDeadline = Date.now() + 20_000;
  rooms.docs.set(created.roomId, stored);
  seedWallet(db, P1, 9_000);
  seedWallet(db, P2, 9_000);

  await assert.rejects(
    dispatchUnoRoomAction({ db, roomId: created.roomId, actorUserId: P2, payload: { type: "draw" } }),
    (err: unknown) => err instanceof UnoStoreError && err.status === 400,
  );

  const final = await dispatchUnoRoomAction({
    db,
    roomId: created.roomId,
    actorUserId: P1,
    payload: { type: "play", cardId: "win" },
  });
  assert.equal(final.status, "finished");
  assert.equal(walletOf(db, P1), 11_000);
  assert.equal(walletOf(db, P2), 9_000);
  assert.equal(final.payoutSummary?.winners[0]?.payout, 2_000);
  assert.equal(rooms.docs.get(created.roomId)?.version, 8);

  const s1 = await getUserUnoStats({ db, userId: P1, guildId: GUILD });
  const s2 = await getUserUnoStats({ db, userId: P2, guildId: GUILD });
  assert.equal(s1.unoWins, 1);
  assert.equal(s1.unoGames, 1);
  assert.equal(s1.unoPoints, 29);
  assert.equal(s2.unoWins, 0);
  assert.equal(s2.unoGames, 1);

  const replayed = await dispatchUnoRoomAction({ db, roomId: created.roomId, actorUserId: P1, payload: { type: "emote", emoteId: "🔥" } });
  assert.equal(replayed.payoutSummary?.winners.length, 1);
  assert.equal(walletOf(db, P1), 11_000);
});
