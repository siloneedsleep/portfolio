import assert from "node:assert/strict";
import { test } from "node:test";
import type { Db, Document } from "mongodb";
import {
  applyCaroMove,
  caroIndex,
  chooseCaroBotMove,
  createInitialCaroState,
} from "../src/lib/games/caro-engine.ts";
import { chooseChessBotMove } from "../src/lib/games/chess-ai.ts";
import {
  applyChessMove,
  calculateEloChange,
  createInitialChessState,
  syncChessClocks,
} from "../src/lib/games/chess-engine.ts";
import {
  createChessRoom,
  dispatchChessAction,
  joinChessRoom,
  startChessMatch,
} from "../src/lib/games/chess-store.ts";
import {
  applyConnect4Drop,
  C4_ROWS,
  c4Index,
  chooseConnect4BotMove,
  createInitialConnect4State,
} from "../src/lib/games/connect4-engine.ts";
import {
  assertGameWagerEligible,
  GameStoreError,
} from "../src/lib/games/game-core.ts";
import {
  hasValid2048Moves,
  move2048Grid,
  slideLineLeft,
  validate2048ScoreSubmission,
  type State2048,
} from "../src/lib/games/game2048.ts";
import { submit2048Score } from "../src/lib/games/game2048-store.ts";
import { MOONYS_DEFAULT_GUILD_ID, recordDocId } from "../src/lib/moonys-db.ts";

const GUILD = MOONYS_DEFAULT_GUILD_ID;
const U1 = "400000000000000001";
const U2 = "400000000000000002";

class InMemoryCollection {
  docs = new Map<string, Document>();

  private matches(doc: Document, filter: Document): boolean {
    for (const [k, v] of Object.entries(filter)) {
      if (v && typeof v === "object" && !Array.isArray(v)) {
        if ("$gt" in v) {
          if (!(Number(doc[k]) > Number((v as { $gt: number }).$gt))) return false;
          continue;
        }
        if ("$in" in v) {
          const arr = (v as { $in: unknown[] }).$in;
          const parts = k.split(".");
          let cur: unknown = doc;
          for (const p of parts) {
            cur = cur && typeof cur === "object" ? (cur as Record<string, unknown>)[p] : undefined;
          }
          if (!arr.includes(cur)) return false;
          continue;
        }
      }
      if (k.includes(".")) {
        const parts = k.split(".");
        let cur: unknown = doc;
        for (const p of parts) {
          cur = cur && typeof cur === "object" ? (cur as Record<string, unknown>)[p] : undefined;
        }
        if (String(cur) !== String(v)) return false;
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
      filter.version === undefined ||
      (existing !== undefined && existing.version === filter.version);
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

function makeDb(): Db {
  const cols = new Map<string, InMemoryCollection>();
  return {
    collection(name: string) {
      if (!cols.has(name)) cols.set(name, new InMemoryCollection());
      return cols.get(name)!;
    },
  } as unknown as Db;
}

function seedWallet(db: Db, userId: string, wallet: number, infinite = false) {
  const col = db.collection("records") as unknown as InMemoryCollection;
  col.docs.set(recordDocId("wallet", GUILD, userId), {
    _id: recordDocId("wallet", GUILD, userId),
    bucket: "wallet",
    body: { wallet, balance: wallet, infinite_balance: infinite, level: 1, xp: 0 },
  });
}

function walletOf(db: Db, userId: string): number {
  const col = db.collection("records") as unknown as InMemoryCollection;
  return Number(col.docs.get(recordDocId("wallet", GUILD, userId))?.body?.wallet ?? 0);
}

// ===== PART 1: CHESS TESTS =====
test("Chess FIDE: legal/illegal moves, castling, pawn promotion, checkmate, and clock flag", () => {
  let st = createInitialChessState(300, 1_000);
  // Illegal knight jump rejected
  assert.throws(() => applyChessMove(st, "w", { from: "b1", to: "b3" }, 1_500));

  // Fool's mate checkmate (1. f3 e5 2. g4 Qh4#)
  st = applyChessMove(st, "w", { from: "f2", to: "f3" }, 2_000);
  st = applyChessMove(st, "b", { from: "e7", to: "e5" }, 3_000);
  st = applyChessMove(st, "w", { from: "g2", to: "g4" }, 4_000);
  st = applyChessMove(st, "b", { from: "d8", to: "h4" }, 5_000);
  assert.equal(st.status, "finished");
  assert.equal(st.winnerColor, "b");
  assert.equal(st.endReason, "checkmate");

  // Castling (White kingside O-O from custom FEN)
  let castleState = createInitialChessState(
    300,
    1_000,
    "r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R w KQkq - 0 1",
  );
  castleState = applyChessMove(castleState, "w", { from: "e1", to: "g1" }, 1_200);
  assert.equal(castleState.lastMove?.san, "O-O");

  // Pawn promotion to Queen
  let promoState = createInitialChessState(300, 1_000, "4k3/P7/8/8/8/8/8/4K3 w - - 0 1");
  promoState = applyChessMove(
    promoState,
    "w",
    { from: "a7", to: "a8", promotion: "q" },
    1_300,
  );
  assert.ok(promoState.lastMove?.san.includes("=Q"));

  // Clock flag timeout
  const timedOut = syncChessClocks(createInitialChessState(180, 1_000), 182_000);
  assert.equal(timedOut.status, "finished");
  assert.equal(timedOut.winnerColor, "b");
  assert.equal(timedOut.endReason, "timeout");
});

test("Chess Elo calculation and Bot AI legal move speed", () => {
  const equalWin = calculateEloChange(1200, 1200, 1);
  assert.equal(equalWin.whiteDelta, 16);
  assert.equal(equalWin.blackDelta, -16);
  assert.equal(equalWin.whiteAfter, 1216);
  assert.equal(equalWin.blackAfter, 1184);

  const upsetWin = calculateEloChange(1100, 1300, 1);
  assert.ok(upsetWin.whiteDelta > 20);
  assert.equal(upsetWin.whiteDelta + upsetWin.blackDelta, 0);

  for (const diff of ["easy", "normal", "hard"] as const) {
    const t0 = performance.now();
    const mv = chooseChessBotMove(
      "r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4",
      diff,
      () => 0.4,
    );
    const elapsed = performance.now() - t0;
    assert.ok(mv !== null);
    assert.ok(elapsed < 350, `Chess AI (${diff}) took ${elapsed}ms`);
    if (diff !== "easy") {
      // Scholar's mate Qxf7#!
      assert.equal(mv.from, "h5");
      assert.equal(mv.to, "f7");
    }
  }
});

// ===== PART 2: CARO 15x15 TESTS =====
test("Caro 15x15: 5-in-a-row, blockTwoEnds=true vs false, and AI open-4 block", () => {
  // Blocked on both ends: O X X X X X O on row 7 cols 2..8
  let blocked = createInitialCaroState(true);
  blocked.board[caroIndex(7, 2)] = 2;
  blocked.board[caroIndex(7, 8)] = 2;
  for (const c of [3, 4, 5, 6]) blocked.board[caroIndex(7, c)] = 1;
  blocked.turn = 1;
  const afterBlocked = applyCaroMove(blocked, 1, caroIndex(7, 7));
  // With blockTwoEnds=true, [O, X, X, X, X, X, O] must NOT win!
  assert.equal(afterBlocked.status, "playing");
  assert.equal(afterBlocked.winnerMark, null);

  // Same setup with blockTwoEnds=false MUST win!
  const freeRule = { ...structuredClone(blocked), blockTwoEnds: false };
  const afterFree = applyCaroMove(freeRule, 1, caroIndex(7, 7));
  assert.equal(afterFree.status, "finished");
  assert.equal(afterFree.winnerMark, 1);
  assert.equal(afterFree.winLine?.length, 5);

  // Open on one end with blockTwoEnds=true MUST win!
  const oneEndOpen = structuredClone(blocked);
  oneEndOpen.board[caroIndex(7, 8)] = 0;
  const afterOneOpen = applyCaroMove(oneEndOpen, 1, caroIndex(7, 7));
  assert.equal(afterOneOpen.status, "finished");
  assert.equal(afterOneOpen.winnerMark, 1);

  // Tactical AI blocks an opponent 4-in-a-row threat [O, X, X, X, X, _]
  const threatBoard = createInitialCaroState(true).board;
  threatBoard[caroIndex(5, 2)] = 2; // O blocks left end
  for (const c of [3, 4, 5, 6]) threatBoard[caroIndex(5, c)] = 1; // X has 4! Only (5,7) saves O!
  const aiBlock = chooseCaroBotMove(threatBoard, 2, true, "normal", () => 0.5);
  assert.equal(aiBlock, caroIndex(5, 7));
});

// ===== PART 3: CONNECT 4 TESTS =====
test("Connect 4: gravity drop, full column rejection, 4-axis wins, and AI win/block", () => {
  let st = createInitialConnect4State();
  st = applyConnect4Drop(st, 1, 3);
  assert.equal(st.lastMove?.row, C4_ROWS - 1);
  assert.equal(st.board[c4Index(5, 3)], 1);

  // Fill column 0 completely (6 discs) and verify 7th drop throws
  let colState = createInitialConnect4State();
  for (let i = 0; i < 6; i += 1) {
    colState = applyConnect4Drop(colState, (i % 2 === 0 ? 1 : 2) as 1 | 2, 0);
  }
  assert.throws(() => applyConnect4Drop(colState, 1, 0));

  // Diagonal 4-in-a-row win test
  const diag = createInitialConnect4State();
  diag.board[c4Index(5, 0)] = 1;
  diag.board[c4Index(4, 1)] = 1;
  diag.board[c4Index(3, 2)] = 1;
  diag.board[c4Index(5, 3)] = 2;
  diag.board[c4Index(4, 3)] = 2;
  diag.board[c4Index(3, 3)] = 2;
  diag.turn = 1;
  const wonDiag = applyConnect4Drop(diag, 1, 3); // lands on row 2, col 3!
  assert.equal(wonDiag.status, "finished");
  assert.equal(wonDiag.winnerDisc, 1);
  assert.equal(wonDiag.winLine?.length, 4);

  // AI blocks immediate horizontal threat [1, 1, 1, 0] on bottom row
  const blockBoard = createInitialConnect4State().board;
  blockBoard[c4Index(5, 0)] = 1;
  blockBoard[c4Index(5, 1)] = 1;
  blockBoard[c4Index(5, 2)] = 1;
  const blockCol = chooseConnect4BotMove(blockBoard, 2, "hard", () => 0.5);
  assert.equal(blockCol, 3);
});

// ===== PART 4: 2048 TESTS =====
test("2048: slide/merge [2,2,2,2]->[4,4,0,0], game-over detection, score sanity & debt paydown", async () => {
  const merged = slideLineLeft([2, 2, 2, 2]);
  assert.deepEqual(merged.line, [4, 4, 0, 0]);
  assert.equal(merged.points, 8);

  const chainPrevent = slideLineLeft([2, 2, 4, 0]);
  assert.deepEqual(chainPrevent.line, [4, 4, 0, 0]);

  const deadGrid = [
    2, 4, 2, 4,
    4, 2, 4, 2,
    2, 4, 2, 4,
    4, 2, 4, 8,
  ];
  assert.equal(hasValid2048Moves(deadGrid), false);

  const customState: State2048 = {
    grid: [2, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    score: 0,
    maxTile: 2,
    moves: 0,
    won2048: false,
    endlessContinued: false,
    gameOver: false,
    lastSpawnedIndex: null,
    lastMergedTile: 0,
  };
  const stepped = move2048Grid(customState, "left", () => 0.1);
  assert.equal(stepped.moved, true);
  assert.equal(stepped.state.grid[0], 4);
  assert.equal(stepped.state.score, 4);

  // Anti-cheat validation rejects impossible 2048 in 5 moves, accepts realistic 2048 run
  assert.equal(
    validate2048ScoreSubmission({ score: 25_000, maxTile: 2048, moves: 5, durationSec: 120 }).ok,
    false,
  );
  assert.equal(
    validate2048ScoreSubmission({ score: 22_400, maxTile: 2048, moves: 920, durationSec: 360 }).ok,
    true,
  );

  // Indebted user reaching 2048 receives +450 MC reward which clears -300 MC debt!
  const db = makeDb();
  seedWallet(db, U1, -300);
  const res = await submit2048Score({
    db,
    guildId: GUILD,
    userId: U1,
    score: 22_400,
    maxTile: 2048,
    moves: 920,
    durationSec: 360,
    nowMs: 1_700_000_000_000,
  });
  assert.equal(res.isNewBest, true);
  assert.equal(res.coinsRewarded, 450);
  assert.equal(res.debt_cleared, true);
  assert.equal(walletOf(db, U1), 150);
});

// ===== SHARED ESCROW, DEBT LOCKDOWN & RATED CHESS PVP PAYOUT =====
test("Shared Economy & Rated Chess PvP: debt blocks wager>0 (403), allows 0, atomic escrow & Elo", async () => {
  const db = makeDb();
  seedWallet(db, U1, -2_000);
  await assertGameWagerEligible({ db, guildId: GUILD, userId: U1, wager: 0 });
  await assert.rejects(
    assertGameWagerEligible({ db, guildId: GUILD, userId: U1, wager: 500 }),
    (err: unknown) => err instanceof GameStoreError && err.status === 403,
  );

  // Rated PvP Chess match with 1,000 MC wager each -> Fool's Mate -> Black wins 2,000 MC + Elo!
  seedWallet(db, U1, 5_000);
  seedWallet(db, U2, 5_000);
  const room = await createChessRoom({
    db,
    guildId: GUILD,
    host: { userId: U1, displayName: "WhitePlayer", avatarUrl: "" },
    timeControlSec: 300,
    wager: 1_000,
    botDifficulty: "normal",
    isPrivate: false,
    autoFillBot: false,
    nowMs: 10_000,
  });
  await joinChessRoom({
    db,
    roomId: room.roomId,
    player: { userId: U2, displayName: "BlackPlayer", avatarUrl: "" },
    nowMs: 11_000,
  });
  await startChessMatch({ db, roomId: room.roomId, actorUserId: U1, nowMs: 12_000 });
  assert.equal(walletOf(db, U1), 4_000);
  assert.equal(walletOf(db, U2), 4_000);

  await dispatchChessAction({
    db,
    roomId: room.roomId,
    actorUserId: U1,
    payload: { type: "move", from: "f2", to: "f3" },
    nowMs: 13_000,
  });
  await dispatchChessAction({
    db,
    roomId: room.roomId,
    actorUserId: U2,
    payload: { type: "move", from: "e7", to: "e5" },
    nowMs: 14_000,
  });
  await dispatchChessAction({
    db,
    roomId: room.roomId,
    actorUserId: U1,
    payload: { type: "move", from: "g2", to: "g4" },
    nowMs: 15_000,
  });
  const end = await dispatchChessAction({
    db,
    roomId: room.roomId,
    actorUserId: U2,
    payload: { type: "move", from: "d8", to: "h4" },
    nowMs: 16_000,
  });

  assert.equal(end.status, "finished");
  assert.equal(walletOf(db, U1), 4_000);
  assert.equal(walletOf(db, U2), 6_000);
  assert.equal(end.eloSummary?.rated, true);
  assert.equal(end.eloSummary?.whiteAfter, 1184);
  assert.equal(end.eloSummary?.blackAfter, 1216);
});
