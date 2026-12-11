import { randomInt } from "node:crypto";
import { Long, type Collection, type Db, type Document } from "mongodb";
import { formatBotBanMessage, getActiveBotBan } from "../bot-ban.ts";
import {
  asNonNegInt,
  asSignedInt,
  discordAvatarUrl,
  evaluateDebtClearance,
  formatMoonCoin,
  hasOverdueUserLoan,
  INFINITE_RANK_SCORE,
  isValidSnowflake,
  markUserLoansRepaidInRecords,
  moonysDb,
  recordDocId,
  resolveActiveGuildId,
  snowflakeToLong,
  type StoredRecordDoc,
} from "../moonys-db.ts";
import {
  chooseBotUnoAction,
  chooseOpportunisticUnoCatch,
  isBotTurn,
} from "./uno-ai.ts";
import {
  applyUnoAction,
  getExpectedActorSeat,
  getPlayableCardIds,
  startUnoRound,
  UNO_COLORS,
  UnoEngineError,
  type ActiveColor,
  type BotDifficulty,
  type CardColor,
  type ChallengeVerdict,
  type RoundSummary,
  type TurnDirection,
  type TurnPhase,
  type UnoCard,
  type UnoEngineAction,
  type UnoEngineState,
  type UnoFormat,
  type UnoMode,
  type UnoSeatState,
  type UnoTableEvent,
} from "./uno-engine.ts";

export const UNO_TURN_DURATION_MS = 20_000;
export const UNO_BOT_STEP_DELAY_MS = 850;
export const UNO_ROUND_INTERMISSION_MS = 6_500;
export const UNO_ROOM_TTL_MS = 2 * 3600 * 1000;
export const UNO_EMOTE_COOLDOWN_MS = 3_000;
export const MAX_SOLO_AI_WAGER = 5_000;
export const SOLO_AI_MULTIPLIER: Record<BotDifficulty, number> = {
  easy: 2,
  normal: 2.5,
  hard: 3,
};

export const UNO_ALLOWED_WAGERS = [
  0,
  100,
  500,
  1_000,
  5_000,
  10_000,
  25_000,
  50_000,
] as const;

export const UNO_ALLOWED_EMOTES = [
  "\uD83D\uDE02",
  "\uD83D\uDE31",
  "\uD83D\uDD25",
  "\uD83D\uDC80",
  "\uD83D\uDC4F",
  "\uD83D\uDE0E",
] as const;

const BOT_PROFILES: ReadonlyArray<{ name: string; id: string }> = [
  { id: "bot_moon_rabbit", name: "Thỏ Ngọc AI" },
  { id: "bot_star_fox", name: "Cáo Sao Băng AI" },
  { id: "bot_lunar_owl", name: "Cú Ánh Trăng AI" },
  { id: "bot_nebula_cat", name: "Mèo Tinh Vân AI" },
];

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class UnoStoreError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "UnoStoreError";
    this.status = status;
  }
}

export type LobbySeatSlot = {
  seat: number;
  team: 0 | 1;
  occupied: boolean;
  type: "human" | "bot" | "empty";
  userId: string | null;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
  botDifficulty?: BotDifficulty;
};

export type SeatEmoteState = {
  emote: string;
  sentAt: number;
  expiresAt: number;
};

export type PayoutSummary = {
  wager: number;
  totalPot: number;
  soloVsAi: boolean;
  winners: Array<{
    userId: string;
    displayName: string;
    payout: number;
  }>;
};

export type UnoRoomDoc = {
  _id: string;
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  mode: UnoMode;
  maxPlayers: 2 | 3 | 4;
  format: UnoFormat;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBots: boolean;
  isPrivate: boolean;
  discordChannelId?: string | null;
  status: "waiting" | "playing" | "round_over" | "finished" | "cancelled";
  version: number;
  lobbySeats: LobbySeatSlot[];
  spectators: Array<{
    userId: string;
    displayName: string;
    avatarUrl: string;
  }>;
  seatEmotes: Record<string, SeatEmoteState>;
  emoteCooldowns: Record<string, number>;
  engine: UnoEngineState | null;
  turnDeadline: number;
  nextRoundAt: number;
  lastActionAt: number;
  escrowLocked: boolean;
  escrowPot: number;
  payoutSettled: boolean;
  payoutSummary: PayoutSummary | null;
  createdAt: number;
  updatedAt: number;
  expiresAt: Date;
};

export type SanitizedSeatView = {
  seat: number;
  type: "human" | "bot";
  userId: string;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
  botDifficulty?: BotDifficulty;
  team: 0 | 1;
  cardCount: number;
  cards: UnoCard[] | null;
  isTeammateHand: boolean;
  score: number;
  unoArmed: boolean;
  hasCalledUno: boolean;
  unoCatches: number;
  challengesWon: number;
  emote: SeatEmoteState | null;
};

export type SanitizedUnoRoomView = {
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  mode: UnoMode;
  maxPlayers: 2 | 3 | 4;
  format: UnoFormat;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBots: boolean;
  isPrivate: boolean;
  discordChannelId: string | null;
  status: UnoRoomDoc["status"];
  version: number;
  viewerUserId: string;
  viewerSeat: number;
  isSpectator: boolean;
  lobbySeats: LobbySeatSlot[];
  spectatorCount: number;
  turnDeadline: number;
  nextRoundAt: number;
  serverNow: number;
  escrowPot: number;
  payoutSummary: PayoutSummary | null;
  game: {
    roundNumber: number;
    targetScore: number;
    teamScores: [number, number];
    activeColor: ActiveColor;
    direction: TurnDirection;
    currentSeat: number;
    expectedActorSeat: number;
    turnPhase: TurnPhase;
    drawPileCount: number;
    topDiscards: UnoCard[];
    drawnCardId: string | null;
    playableCardIds: string[];
    pendingWild4: {
      playedBySeat: number;
      victimSeat: number;
      previousColor: CardColor;
      chosenColor: CardColor;
    } | null;
    lastChallengeVerdict: ChallengeVerdict | null;
    unoVulnerableSeat: number | null;
    lastRoundSummary: RoundSummary | null;
    matchWinnerSeats: number[];
    events: UnoTableEvent[];
    seats: SanitizedSeatView[];
  } | null;
};

export type UnoRoomSummary = {
  roomId: string;
  hostUserId: string;
  hostName: string;
  mode: UnoMode;
  maxPlayers: 2 | 3 | 4;
  seatedCount: number;
  humanCount: number;
  spectatorCount: number;
  format: UnoFormat;
  wager: number;
  botDifficulty: BotDifficulty;
  discordChannelId: string | null;
  status: UnoRoomDoc["status"];
  updatedAt: number;
};

export type UserUnoStats = {
  unoGames: number;
  unoWins: number;
  unoPoints: number;
  unoCatches: number;
  unoChallengesWon: number;
  winRatePercent: number;
};

export type PlayerIdentity = {
  userId: string;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
};

export type UnoClientActionPayload =
  | UnoEngineAction
  | { type: "next_round" }
  | { type: "rematch" }
  | { type: "emote"; emoteId: string };

let ttlIndexesEnsured = false;

async function roomsCollection(db: Db): Promise<Collection<UnoRoomDoc>> {
  const col = db.collection<UnoRoomDoc>("miniapp_uno_rooms");
  if (!ttlIndexesEnsured) {
    ttlIndexesEnsured = true;
    if (typeof col.createIndex === "function") {
      await col
        .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
        .catch(() => undefined);
    }
  }
  return col;
}

function generateRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(0, ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

function createEmptyLobbySeats(maxPlayers: 2 | 3 | 4): LobbySeatSlot[] {
  const list: LobbySeatSlot[] = [];
  for (let i = 0; i < maxPlayers; i += 1) {
    list.push({
      seat: i,
      team: (i % 2) as 0 | 1,
      occupied: false,
      type: "empty",
      userId: null,
      displayName: `Ghế trống #${i + 1}`,
      avatarUrl: discordAvatarUrl(String(100000000000000000n + BigInt(i)), null),
    });
  }
  return list;
}

function botAvatar(index: number): string {
  return `https://cdn.discordapp.com/embed/avatars/${index % 5}.png`;
}

let ledgerCounter = 100;
function nextUnoLedgerKey(nowMs: number): number {
  const trimmed = BigInt(nowMs) & ((1n << 39n) - 1n);
  ledgerCounter = (ledgerCounter + 1) & 0xfff;
  return Number((trimmed << 12n) | BigInt(ledgerCounter));
}

async function readUserWalletInfo(
  db: Db,
  guildId: string,
  userId: string,
): Promise<{
  wallet: number;
  infiniteBalance: boolean;
  inDebt: boolean;
  doc: StoredRecordDoc | null;
}> {
  const records = db.collection<StoredRecordDoc>("records");
  const doc = await records.findOne({ _id: recordDocId("wallet", guildId, userId) });
  const body = doc?.body ?? {};
  const wallet = asSignedInt(body.wallet ?? body.balance, 0);
  const infiniteBalance = Boolean(body.infinite_balance || doc?.infinite_balance);
  return {
    wallet,
    infiniteBalance,
    inDebt: !infiniteBalance && wallet < 0,
    doc,
  };
}

export async function assertUnoWagerEligible(params: {
  db: Db;
  guildId: string;
  userId: string;
  wager: number;
  soloVsAi?: boolean;
}): Promise<void> {
  const { db, guildId, userId, wager, soloVsAi } = params;
  if (!(UNO_ALLOWED_WAGERS as readonly number[]).includes(wager)) {
    throw new UnoStoreError(400, "Mức cược MoonCoin không nằm trong danh sách hợp lệ.");
  }
  const activeBan = await getActiveBotBan({ db, guildId, userId });
  if (activeBan?.scope === "full") {
    throw new UnoStoreError(403, formatBotBanMessage(activeBan, "full"));
  }
  if (wager === 0) return;
  if (activeBan?.scope === "economy") {
    throw new UnoStoreError(403, formatBotBanMessage(activeBan, "wager"));
  }

  if (soloVsAi && wager > MAX_SOLO_AI_WAGER) {
    throw new UnoStoreError(
      400,
      `Chế độ Solo với Bot AI giới hạn cược tối đa ${MAX_SOLO_AI_WAGER.toLocaleString("vi-VN")} MoonCoin.`,
    );
  }

  const [info, overdueLoan] = await Promise.all([
    readUserWalletInfo(db, guildId, userId),
    hasOverdueUserLoan({ db, guildId, userId }),
  ]);
  if (info.inDebt) {
    throw new UnoStoreError(
      403,
      "Tài khoản đang dính nợ — chỉ được chơi UNO chế độ Giao hữu miễn phí (0 MoonCoin) cho đến khi trả hết nợ!",
    );
  }
  if (overdueLoan) {
    throw new UnoStoreError(
      403,
      "Tài khoản đang có khoản vay quá hạn (/voan) — chỉ được chơi UNO chế độ Giao hữu miễn phí (0 MoonCoin) cho đến khi hoàn tất trả nợ!",
    );
  }
  if (!info.infiniteBalance && info.wallet < wager) {
    throw new UnoStoreError(
      400,
      `Số dư ví không đủ (${formatMoonCoin(info.wallet, false)}) cho kèo ${wager.toLocaleString("vi-VN")} MoonCoin.`,
    );
  }
}

async function mutateUserWalletForUno(params: {
  db: Db;
  guildId: string;
  userId: string;
  delta: number;
  reason: string;
  nowMs: number;
  requireNonNegativeAfter?: boolean;
}): Promise<{ walletAfter: number; infiniteBalance: boolean }> {
  const { db, guildId, userId, delta, reason, nowMs, requireNonNegativeAfter } = params;
  const records = db.collection<StoredRecordDoc>("records");
  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);
  const walletId = recordDocId("wallet", guildId, userId);
  const existing = await records.findOne({ _id: walletId });
  const body: Document = existing?.body
    ? { ...existing.body }
    : {
        guild_id: guildLong,
        id: userLong,
        wallet: 0,
        balance: 0,
        infinite_balance: false,
        bank: 0,
        level: 1,
        xp: 0,
      };
  const oldWallet = asSignedInt(body.wallet ?? body.balance, 0);
  const infinite = Boolean(body.infinite_balance || existing?.infinite_balance);

  if (delta < 0 && !infinite) {
    if (oldWallet < 0) {
      throw new UnoStoreError(
        403,
        "Tài khoản đang dính nợ — chỉ được chơi UNO chế độ Giao hữu miễn phí (0 MoonCoin) cho đến khi trả hết nợ!",
      );
    }
    if (requireNonNegativeAfter && oldWallet + delta < 0) {
      throw new UnoStoreError(
        400,
        "Một người chơi trong bàn không còn đủ MoonCoin để khóa tiền cược.",
      );
    }
  }

  const nextWallet = infinite && delta < 0 ? oldWallet : oldWallet + Math.trunc(delta);
  body.wallet = nextWallet;
  body.balance = nextWallet;
  body.infinite_balance = infinite;

  const { _id, ...docWithoutId }: StoredRecordDoc = {
    _id: walletId,
    guild: guildLong,
    bucket: "wallet",
    key: userLong,
    score: infinite ? INFINITE_RANK_SCORE : nextWallet,
    infinite_balance: infinite,
    body,
  };
  await records.replaceOne({ _id }, docWithoutId, { upsert: true });

  if (evaluateDebtClearance(oldWallet, infinite, nextWallet, infinite)) {
    await markUserLoansRepaidInRecords(records, guildLong, userLong);
  }

  const appliedDelta = nextWallet - oldWallet;
  if (appliedDelta !== 0) {
    const ledgerKey = nextUnoLedgerKey(nowMs);
    const stampSec = Math.max(1, Math.floor(nowMs / 1000));
    const ledgerId = recordDocId("economy_ledger", guildId, ledgerKey);
    await records.replaceOne(
      { _id: ledgerId },
      {
        guild: guildLong,
        bucket: "economy_ledger",
        key: ledgerKey,
        score: stampSec,
        body: {
          guild_id: guildLong,
          id: ledgerKey,
          user_id: userLong,
          delta: appliedDelta,
          account: "wallet",
          reason: reason.slice(0, 120),
          balance_after: nextWallet,
          ts: stampSec,
        },
      },
      { upsert: true },
    );
  }

  return { walletAfter: nextWallet, infiniteBalance: infinite };
}

async function lockEscrowForMatch(
  db: Db,
  guildId: string,
  roomId: string,
  seats: UnoSeatState[],
  wager: number,
  nowMs: number,
): Promise<number> {
  if (wager <= 0) return 0;
  const humans = seats.filter((s) => s.type === "human");
  if (humans.length === 0) return 0;
  if (humans.length === 1 && wager > MAX_SOLO_AI_WAGER) {
    throw new UnoStoreError(
      400,
      `Đấu đơn với Bot AI giới hạn cược tối đa ${MAX_SOLO_AI_WAGER.toLocaleString("vi-VN")} MoonCoin.`,
    );
  }

  // Pre-verify all human wallets before deducting
  for (const h of humans) {
    await assertUnoWagerEligible({
      db,
      guildId,
      userId: h.userId,
      wager,
      soloVsAi: humans.length === 1,
    });
  }

  for (const h of humans) {
    await mutateUserWalletForUno({
      db,
      guildId,
      userId: h.userId,
      delta: -wager,
      reason: `uno_escrow:${roomId}`,
      nowMs,
      requireNonNegativeAfter: true,
    });
  }

  return humans.length * wager;
}

async function settleFinishedMatchIfNeeded(
  db: Db,
  room: UnoRoomDoc,
  nowMs: number,
): Promise<void> {
  if (room.payoutSettled || !room.engine || room.engine.status !== "finished") {
    return;
  }
  room.payoutSettled = true;
  const engine = room.engine;
  const humanSeats = engine.seats.filter((s) => s.type === "human");
  const soloVsAi = humanSeats.length === 1;
  const winnerSeatSet = new Set(engine.matchWinnerSeats);
  const winnersSummary: PayoutSummary["winners"] = [];

  if (room.wager > 0 && room.escrowLocked) {
    if (soloVsAi) {
      const soloHuman = humanSeats[0];
      if (soloHuman && winnerSeatSet.has(soloHuman.seat)) {
        const multiplier = SOLO_AI_MULTIPLIER[room.botDifficulty] ?? 2;
        const payout = Math.floor(room.wager * multiplier);
        await mutateUserWalletForUno({
          db,
          guildId: room.guildId,
          userId: soloHuman.userId,
          delta: payout,
          reason: `uno_win_ai:${room.roomId}`,
          nowMs,
        });
        winnersSummary.push({
          userId: soloHuman.userId,
          displayName: soloHuman.displayName,
          payout,
        });
      }
    } else {
      const humanWinners = humanSeats.filter((s) => winnerSeatSet.has(s.seat));
      if (humanWinners.length > 0 && room.escrowPot > 0) {
        const share = Math.floor(room.escrowPot / humanWinners.length);
        for (const winSeat of humanWinners) {
          if (share > 0) {
            await mutateUserWalletForUno({
              db,
              guildId: room.guildId,
              userId: winSeat.userId,
              delta: share,
              reason: `uno_win_pvp:${room.roomId}`,
              nowMs,
            });
          }
          winnersSummary.push({
            userId: winSeat.userId,
            displayName: winSeat.displayName,
            payout: share,
          });
        }
      }
    }
  } else {
    for (const seatIdx of engine.matchWinnerSeats) {
      const s = engine.seats[seatIdx];
      if (s) {
        winnersSummary.push({
          userId: s.userId,
          displayName: s.displayName,
          payout: 0,
        });
      }
    }
  }

  room.payoutSummary = {
    wager: room.wager,
    totalPot: room.escrowPot,
    soloVsAi,
    winners: winnersSummary,
  };

  // Persist UNO player statistics in user_game_stats
  const statsCol = db.collection<{ _id: string } & Document>("user_game_stats");
  const guildLong = snowflakeToLong(room.guildId);
  for (const h of humanSeats) {
    if (!/^[1-9]\d{16,19}$/.test(h.userId)) continue;
    const isWin = winnerSeatSet.has(h.seat);
    const statId = `${room.guildId}:${h.userId}`;
    const existing = await statsCol.findOne({ _id: statId });
    const prevGames = asNonNegInt(existing?.uno_games, 0);
    const prevWins = asNonNegInt(existing?.uno_wins, 0);
    const prevPoints = asNonNegInt(existing?.uno_points, 0);
    const prevCatches = asNonNegInt(existing?.uno_uno_catches, 0);
    const prevChallenges = asNonNegInt(existing?.uno_challenges_won, 0);
    const earnedPts =
      isWin && engine.lastRoundSummary
        ? Math.max(h.score, engine.lastRoundSummary.pointsEarned)
        : h.score;

    await statsCol.replaceOne(
      { _id: statId },
      {
        guild_id: guildLong,
        user_id: snowflakeToLong(h.userId),
        guildIdStr: room.guildId,
        userIdStr: h.userId,
        uno_games: prevGames + 1,
        uno_wins: prevWins + (isWin ? 1 : 0),
        uno_points: prevPoints + Math.max(0, earnedPts),
        uno_uno_catches: prevCatches + h.unoCatches,
        uno_challenges_won: prevChallenges + h.challengesWon,
        updated_at: new Date(nowMs),
      },
      { upsert: true },
    );
  }
}

export async function getUserUnoStats(params: {
  userId: string;
  guildId?: string | null;
  db?: Db;
}): Promise<UserUnoStats> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const doc = await db
    .collection<{ _id: string } & Document>("user_game_stats")
    .findOne({ _id: `${guildId}:${params.userId}` });
  const unoGames = asNonNegInt(doc?.uno_games, 0);
  const unoWins = asNonNegInt(doc?.uno_wins, 0);
  const unoPoints = asNonNegInt(doc?.uno_points, 0);
  const unoCatches = asNonNegInt(doc?.uno_uno_catches, 0);
  const unoChallengesWon = asNonNegInt(doc?.uno_challenges_won, 0);
  const winRatePercent = unoGames > 0 ? Math.round((unoWins / unoGames) * 100) : 0;
  return {
    unoGames,
    unoWins,
    unoPoints,
    unoCatches,
    unoChallengesWon,
    winRatePercent,
  };
}

async function saveRoomOptimistic(
  col: Collection<UnoRoomDoc>,
  expectedVersion: number,
  nextRoom: UnoRoomDoc,
): Promise<boolean> {
  const { _id, ...withoutId } = nextRoom;
  const result = await col.replaceOne(
    { _id, version: expectedVersion } as never,
    withoutId as UnoRoomDoc,
    { upsert: false },
  );
  if (result && typeof (result as { matchedCount?: number }).matchedCount === "number") {
    return (result as { matchedCount: number }).matchedCount > 0;
  }
  return true;
}

export function sanitizeRoomForViewer(
  room: UnoRoomDoc,
  viewerUserId: string,
  nowMs = Date.now(),
): SanitizedUnoRoomView {
  const engine = room.engine;
  let viewerSeat = -1;
  if (engine) {
    viewerSeat = engine.seats.findIndex(
      (s) => s.type === "human" && s.userId === viewerUserId,
    );
  } else {
    viewerSeat = room.lobbySeats.findIndex(
      (s) => s.occupied && s.type === "human" && s.userId === viewerUserId,
    );
  }
  const isSpectator = viewerSeat === -1;

  if (!engine) {
    return {
      roomId: room.roomId,
      guildId: room.guildId,
      hostUserId: room.hostUserId,
      hostName: room.hostName,
      mode: room.mode,
      maxPlayers: room.maxPlayers,
      format: room.format,
      wager: room.wager,
      botDifficulty: room.botDifficulty,
      autoFillBots: room.autoFillBots,
      isPrivate: room.isPrivate,
      discordChannelId: room.discordChannelId ?? null,
      status: room.status,
      version: room.version,
      viewerUserId,
      viewerSeat,
      isSpectator,
      lobbySeats: room.lobbySeats,
      spectatorCount: room.spectators.length,
      turnDeadline: room.turnDeadline,
      nextRoundAt: room.nextRoundAt,
      serverNow: nowMs,
      escrowPot: room.escrowPot,
      payoutSummary: room.payoutSummary,
      game: null,
    };
  }

  const revealAllAtEnd = engine.status === "round_over" || engine.status === "finished";
  const teammateSeat =
    room.mode === "2v2" && viewerSeat !== -1
      ? (viewerSeat + 2) % engine.seats.length
      : -1;

  const sanitizedSeats: SanitizedSeatView[] = engine.seats.map((s) => {
    const isSelf = s.seat === viewerSeat;
    const isTeammate = !isSelf && s.seat === teammateSeat;
    const canSeeHand = isSelf || isTeammate || revealAllAtEnd;
    const rawEmote = room.seatEmotes[String(s.seat)] ?? null;
    const activeEmote = rawEmote && rawEmote.expiresAt > nowMs ? rawEmote : null;

    return {
      seat: s.seat,
      type: s.type,
      userId: s.userId,
      displayName: s.displayName,
      avatarUrl: s.avatarUrl,
      roleLabel: s.roleLabel,
      isRoyalGold: s.isRoyalGold,
      botDifficulty: s.botDifficulty,
      team: s.team,
      cardCount: s.hand.length,
      cards: canSeeHand ? s.hand.map((c) => ({ ...c })) : null,
      isTeammateHand: isTeammate,
      score: s.score,
      unoArmed: s.unoArmed,
      hasCalledUno: s.hasCalledUno,
      unoCatches: s.unoCatches,
      challengesWon: s.challengesWon,
      emote: activeEmote,
    };
  });

  const expectedActorSeat = getExpectedActorSeat(engine);
  const topDiscard = engine.discardPile[engine.discardPile.length - 1];
  let playableCardIds: string[] = [];
  if (
    viewerSeat !== -1 &&
    engine.status === "playing" &&
    expectedActorSeat === viewerSeat
  ) {
    if (engine.turnPhase === "play_or_draw") {
      playableCardIds = getPlayableCardIds(
        engine.seats[viewerSeat].hand,
        engine.activeColor,
        topDiscard,
      );
    } else if (engine.turnPhase === "drawn_playable" && engine.drawnCardId) {
      playableCardIds = [engine.drawnCardId];
    }
  }

  return {
    roomId: room.roomId,
    guildId: room.guildId,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    mode: room.mode,
    maxPlayers: room.maxPlayers,
    format: room.format,
    wager: room.wager,
    botDifficulty: room.botDifficulty,
    autoFillBots: room.autoFillBots,
    isPrivate: room.isPrivate,
    discordChannelId: room.discordChannelId ?? null,
    status: engine.status,
    version: room.version,
    viewerUserId,
    viewerSeat,
    isSpectator,
    lobbySeats: room.lobbySeats,
    spectatorCount: room.spectators.length,
    turnDeadline: room.turnDeadline,
    nextRoundAt: room.nextRoundAt,
    serverNow: nowMs,
    escrowPot: room.escrowPot,
    payoutSummary: room.payoutSummary,
    game: {
      roundNumber: engine.roundNumber,
      targetScore: engine.targetScore,
      teamScores: [...engine.teamScores],
      activeColor: engine.activeColor,
      direction: engine.direction,
      currentSeat: engine.currentSeat,
      expectedActorSeat,
      turnPhase: engine.turnPhase,
      drawPileCount: engine.drawPile.length,
      topDiscards: engine.discardPile.slice(-4).map((c) => ({ ...c })),
      drawnCardId: viewerSeat === engine.currentSeat ? engine.drawnCardId : null,
      playableCardIds,
      // STRICT ANTI-CHEAT: strip wasBluffing until challenge resolves!
      pendingWild4: engine.pendingWild4
        ? {
            playedBySeat: engine.pendingWild4.playedBySeat,
            victimSeat: engine.pendingWild4.victimSeat,
            previousColor: engine.pendingWild4.previousColor,
            chosenColor: engine.pendingWild4.chosenColor,
          }
        : null,
      lastChallengeVerdict: engine.lastChallengeVerdict,
      unoVulnerableSeat: engine.unoVulnerableSeat,
      lastRoundSummary: engine.lastRoundSummary,
      matchWinnerSeats: [...engine.matchWinnerSeats],
      events: engine.events.slice(-10),
      seats: sanitizedSeats,
    },
  };
}

function buildEngineSeatsFromLobby(
  lobbySeats: LobbySeatSlot[],
  autoFillBots: boolean,
  botDifficulty: BotDifficulty,
): UnoSeatState[] {
  const result: UnoSeatState[] = [];
  let botIdx = 0;

  for (const slot of lobbySeats) {
    if (slot.occupied && slot.type === "human" && slot.userId) {
      result.push({
        seat: result.length,
        type: "human",
        userId: slot.userId,
        displayName: slot.displayName,
        avatarUrl: slot.avatarUrl,
        roleLabel: slot.roleLabel,
        isRoyalGold: slot.isRoyalGold,
        team: (result.length % 2) as 0 | 1,
        hand: [],
        score: 0,
        unoArmed: false,
        hasCalledUno: false,
        unoCatches: 0,
        challengesWon: 0,
        connected: true,
      });
    } else if (autoFillBots) {
      const botMeta = BOT_PROFILES[botIdx % BOT_PROFILES.length];
      result.push({
        seat: result.length,
        type: "bot",
        userId: `${botMeta.id}_${result.length}`,
        displayName: botMeta.name,
        avatarUrl: botAvatar(botIdx + 1),
        botDifficulty,
        team: (result.length % 2) as 0 | 1,
        hand: [],
        score: 0,
        unoArmed: false,
        hasCalledUno: false,
        unoCatches: 0,
        challengesWon: 0,
        connected: true,
      });
      botIdx += 1;
    }
  }
  return result;
}

export async function advanceTimedOutAndBotTurns(params: {
  room: UnoRoomDoc;
  db?: Db;
  nowMs?: number;
  rng?: () => number;
}): Promise<UnoRoomDoc> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await roomsCollection(db);
  const current = structuredClone(params.room);

  if (!current.engine) return current;

  // 1. Auto-advance round_over intermission in 500-point mode
  if (
    current.engine.status === "round_over" &&
    current.nextRoundAt > 0 &&
    nowMs >= current.nextRoundAt
  ) {
    const prevEngine = current.engine;
    const nextEngine = startUnoRound({
      seats: prevEngine.seats,
      mode: prevEngine.mode,
      format: prevEngine.format,
      roundNumber: prevEngine.roundNumber + 1,
      teamScores: prevEngine.teamScores,
      rng,
      now: nowMs,
    });
    current.engine = nextEngine;
    current.status = nextEngine.status;
    current.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
    current.nextRoundAt = 0;
    current.lastActionAt = nowMs;
    current.updatedAt = nowMs;
    current.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);
    const prevVer = current.version;
    current.version += 1;
    const saved = await saveRoomOptimistic(col, prevVer, current);
    if (!saved) {
      const fresh = await col.findOne({ _id: current._id });
      return fresh ?? current;
    }
    return current;
  }

  if (current.engine.status !== "playing") return current;

  let nextEngine: UnoEngineState | null = null;

  // 2. Opportunistic Bot UNO! catch if an opponent forgot to call UNO
  if (
    current.engine.unoVulnerableSeat !== null &&
    nowMs - current.lastActionAt >= UNO_BOT_STEP_DELAY_MS
  ) {
    const catchMove = chooseOpportunisticUnoCatch(current.engine, rng);
    if (catchMove) {
      nextEngine = applyUnoAction(
        current.engine,
        catchMove.catcherSeat,
        { type: "catch_uno", targetSeat: catchMove.targetSeat },
        { rng, now: nowMs },
      );
    }
  }

  // 3. Bot AI turn step (1 move per poll after >= 850ms for smooth visible animation)
  if (!nextEngine && isBotTurn(current.engine)) {
    if (nowMs - current.lastActionAt < UNO_BOT_STEP_DELAY_MS) {
      return current;
    }
    const botSeat = getExpectedActorSeat(current.engine);
    const botAction = chooseBotUnoAction(current.engine, botSeat, rng);
    nextEngine = applyUnoAction(current.engine, botSeat, botAction, {
      rng,
      now: nowMs,
    });
  }

  // 4. Human 20s AFK Watchdog
  if (!nextEngine && nowMs >= current.turnDeadline) {
    const actorSeat = getExpectedActorSeat(current.engine);
    const actor = current.engine.seats[actorSeat];
    if (actor && actor.type === "human") {
      if (current.engine.turnPhase === "choose_initial_color") {
        const fallbackColor =
          actor.hand.find((c) => c.color !== "wild")?.color ?? UNO_COLORS[0];
        nextEngine = applyUnoAction(
          current.engine,
          actorSeat,
          { type: "choose_initial_color", chosenColor: fallbackColor as CardColor },
          { rng, now: nowMs },
        );
      } else if (current.engine.turnPhase === "awaiting_w4_challenge") {
        nextEngine = applyUnoAction(
          current.engine,
          actorSeat,
          { type: "challenge_w4", challenge: false },
          { rng, now: nowMs },
        );
      } else if (current.engine.turnPhase === "drawn_playable") {
        nextEngine = applyUnoAction(
          current.engine,
          actorSeat,
          { type: "pass_drawn" },
          { rng, now: nowMs },
        );
      } else {
        const afterDraw = applyUnoAction(
          current.engine,
          actorSeat,
          { type: "draw" },
          { rng, now: nowMs },
        );
        nextEngine =
          afterDraw.turnPhase === "drawn_playable"
            ? applyUnoAction(
                afterDraw,
                actorSeat,
                { type: "pass_drawn" },
                { rng, now: nowMs },
              )
            : afterDraw;
      }
    }
  }

  if (!nextEngine) return current;

  current.engine = nextEngine;
  current.status = nextEngine.status;
  current.lastActionAt = nowMs;
  current.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
  current.nextRoundAt =
    nextEngine.status === "round_over" ? nowMs + UNO_ROUND_INTERMISSION_MS : 0;
  current.updatedAt = nowMs;
  current.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);

  const prevVer = current.version;
  current.version += 1;
  const shouldSettle = nextEngine.status === "finished" && !current.payoutSettled;
  if (shouldSettle) {
    current.payoutSettled = true;
  }

  const saved = await saveRoomOptimistic(col, prevVer, current);
  if (!saved) {
    const fresh = await col.findOne({ _id: current._id });
    return fresh ?? current;
  }

  if (shouldSettle) {
    current.payoutSettled = false;
    await settleFinishedMatchIfNeeded(db, current, nowMs);
    await saveRoomOptimistic(col, current.version, current);
  }
  return current;
}

export async function listUnoRooms(params: {
  viewerUserId: string;
  guildId?: string | null;
  channelId?: string | null;
  db?: Db;
}): Promise<{
  openCount: number;
  myActiveRoomId: string | null;
  rooms: UnoRoomSummary[];
}> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const col = await roomsCollection(db);
  const docs = await col
    .find({ guildId })
    .sort({ updatedAt: -1 })
    .limit(40)
    .toArray();

  let myActiveRoomId: string | null = null;
  const rooms: UnoRoomSummary[] = [];

  const targetChannel =
    params.channelId && isValidSnowflake(params.channelId.trim())
      ? params.channelId.trim()
      : null;

  for (const doc of docs) {
    if (doc.status === "cancelled") continue;
    const isMember =
      doc.lobbySeats.some((s) => s.occupied && s.userId === params.viewerUserId) ||
      Boolean(
        doc.engine?.seats.some(
          (s) => s.type === "human" && s.userId === params.viewerUserId,
        ),
      );
    if (
      isMember &&
      !myActiveRoomId &&
      (doc.status === "waiting" || doc.status === "playing" || doc.status === "round_over")
    ) {
      myActiveRoomId = doc.roomId;
    }

    const sameVoice = Boolean(targetChannel && doc.discordChannelId === targetChannel);
    if (doc.isPrivate && !isMember && !(sameVoice && doc.status === "waiting")) continue;
    if (doc.status === "finished") continue;

    const seatedCount = doc.engine
      ? doc.engine.seats.length
      : doc.lobbySeats.filter((s) => s.occupied).length;
    const humanCount = doc.engine
      ? doc.engine.seats.filter((s) => s.type === "human").length
      : doc.lobbySeats.filter((s) => s.occupied && s.type === "human").length;

    rooms.push({
      roomId: doc.roomId,
      hostUserId: doc.hostUserId,
      hostName: doc.hostName,
      mode: doc.mode,
      maxPlayers: doc.maxPlayers,
      seatedCount,
      humanCount,
      spectatorCount: doc.spectators.length,
      format: doc.format,
      wager: doc.wager,
      botDifficulty: doc.botDifficulty,
      discordChannelId: doc.discordChannelId ?? null,
      status: doc.status,
      updatedAt: doc.updatedAt,
    });
  }

  if (targetChannel) {
    rooms.sort((a, b) => {
      const aMatch = a.discordChannelId === targetChannel ? 1 : 0;
      const bMatch = b.discordChannelId === targetChannel ? 1 : 0;
      return bMatch - aMatch || b.updatedAt - a.updatedAt;
    });
  }

  return {
    openCount: rooms.length,
    myActiveRoomId,
    rooms,
  };
}

export async function countActiveUnoRooms(dbArg?: Db): Promise<number> {
  try {
    const db = dbArg ?? (await moonysDb());
    const guildId = await resolveActiveGuildId(null, db);
    const col = await roomsCollection(db);
    const docs = await col.find({ guildId }).limit(40).toArray();
    return docs.filter(
      (d) =>
        !d.isPrivate &&
        (d.status === "waiting" || d.status === "playing" || d.status === "round_over"),
    ).length;
  } catch {
    return 0;
  }
}

export async function createUnoRoom(params: {
  host: PlayerIdentity;
  mode: UnoMode;
  maxPlayers: 2 | 3 | 4;
  format: UnoFormat;
  wager: number;
  botDifficulty: BotDifficulty;
  isPrivate: boolean;
  autoFillBots: boolean;
  quickSolo?: boolean;
  discordChannelId?: string | null;
  guildId?: string | null;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<SanitizedUnoRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const effectiveMaxPlayers: 2 | 3 | 4 = params.mode === "2v2" ? 4 : params.maxPlayers;

  await assertUnoWagerEligible({
    db,
    guildId,
    userId: params.host.userId,
    wager: params.wager,
    soloVsAi: Boolean(params.quickSolo),
  });

  const col = await roomsCollection(db);
  let roomId = generateRoomCode();
  for (let i = 0; i < 6; i += 1) {
    const clash = await col.findOne({ _id: roomId });
    if (!clash) break;
    roomId = generateRoomCode();
  }

  const lobbySeats = createEmptyLobbySeats(effectiveMaxPlayers);
  lobbySeats[0] = {
    seat: 0,
    team: 0,
    occupied: true,
    type: "human",
    userId: params.host.userId,
    displayName: params.host.displayName,
    avatarUrl: params.host.avatarUrl,
    roleLabel: params.host.roleLabel,
    isRoyalGold: params.host.isRoyalGold,
  };

  const doc: UnoRoomDoc = {
    _id: roomId,
    roomId,
    guildId,
    hostUserId: params.host.userId,
    hostName: params.host.displayName,
    mode: params.mode,
    maxPlayers: effectiveMaxPlayers,
    format: params.format,
    wager: params.wager,
    botDifficulty: params.botDifficulty,
    autoFillBots: params.quickSolo ? true : params.autoFillBots,
    isPrivate: params.quickSolo ? true : params.isPrivate,
    discordChannelId:
      !params.quickSolo &&
      params.discordChannelId &&
      isValidSnowflake(params.discordChannelId.trim())
        ? params.discordChannelId.trim()
        : null,
    status: "waiting",
    version: 1,
    lobbySeats,
    spectators: [],
    seatEmotes: {},
    emoteCooldowns: {},
    engine: null,
    turnDeadline: 0,
    nextRoundAt: 0,
    lastActionAt: nowMs,
    escrowLocked: false,
    escrowPot: 0,
    payoutSettled: false,
    payoutSummary: null,
    createdAt: nowMs,
    updatedAt: nowMs,
    expiresAt: new Date(nowMs + UNO_ROOM_TTL_MS),
  };

  if (params.quickSolo) {
    const engineSeats = buildEngineSeatsFromLobby(
      doc.lobbySeats,
      true,
      doc.botDifficulty,
    );
    const pot = await lockEscrowForMatch(
      db,
      guildId,
      roomId,
      engineSeats,
      doc.wager,
      nowMs,
    );
    doc.escrowLocked = doc.wager > 0;
    doc.escrowPot = pot;
    doc.engine = startUnoRound({
      seats: engineSeats,
      mode: doc.mode,
      format: doc.format,
      rng,
      now: nowMs,
    });
    doc.status = doc.engine.status;
    doc.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
  }

  const { _id, ...withoutId } = doc;
  await col.replaceOne({ _id }, withoutId as UnoRoomDoc, { upsert: true });
  return sanitizeRoomForViewer(doc, params.host.userId, nowMs);
}

export async function getUnoRoomState(params: {
  roomId: string;
  viewerUserId: string;
  sinceVersion?: number;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<{ unchanged: true; version: number; serverNow: number } | { unchanged: false; room: SanitizedUnoRoomView }> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const cleanId = params.roomId.trim().toUpperCase();
  const col = await roomsCollection(db);
  const found = await col.findOne({ _id: cleanId });
  if (!found || found.status === "cancelled") {
    throw new UnoStoreError(404, "Không tìm thấy phòng UNO hoặc phòng đã đóng.");
  }

  const advanced = await advanceTimedOutAndBotTurns({
    room: found,
    db,
    nowMs,
    rng: params.rng,
  });

  if (
    params.sinceVersion !== undefined &&
    params.sinceVersion === advanced.version
  ) {
    return { unchanged: true, version: advanced.version, serverNow: nowMs };
  }

  return {
    unchanged: false,
    room: sanitizeRoomForViewer(advanced, params.viewerUserId, nowMs),
  };
}

export async function joinUnoRoom(params: {
  roomId: string;
  player: PlayerIdentity;
  preferredSeat?: number;
  asSpectator?: boolean;
  nowMs?: number;
  db?: Db;
}): Promise<SanitizedUnoRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const cleanId = params.roomId.trim().toUpperCase();
  const col = await roomsCollection(db);
  const room = await col.findOne({ _id: cleanId });
  if (!room || room.status === "cancelled") {
    throw new UnoStoreError(404, "Mã phòng UNO không tồn tại hoặc đã đóng.");
  }

  const alreadyEngineSeated = Boolean(
    room.engine?.seats.some((s) => s.type === "human" && s.userId === params.player.userId),
  );
  if (alreadyEngineSeated) {
    return sanitizeRoomForViewer(room, params.player.userId, nowMs);
  }

  // Spectator mode or joining a match already in progress
  if (params.asSpectator || room.status !== "waiting") {
    if (!room.spectators.some((sp) => sp.userId === params.player.userId)) {
      room.spectators.push({
        userId: params.player.userId,
        displayName: params.player.displayName,
        avatarUrl: params.player.avatarUrl,
      });
      const prevVer = room.version;
      room.version += 1;
      room.updatedAt = nowMs;
      room.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);
      await saveRoomOptimistic(col, prevVer, room);
    }
    return sanitizeRoomForViewer(room, params.player.userId, nowMs);
  }

  const currentIdx = room.lobbySeats.findIndex(
    (s) => s.occupied && s.userId === params.player.userId,
  );

  // Seat swap inside waiting lobby (e.g. picking Team A vs Team B in 2v2)
  if (currentIdx !== -1) {
    if (
      params.preferredSeat !== undefined &&
      params.preferredSeat >= 0 &&
      params.preferredSeat < room.maxPlayers &&
      params.preferredSeat !== currentIdx
    ) {
      const targetSlot = room.lobbySeats[params.preferredSeat];
      if (!targetSlot.occupied) {
        room.lobbySeats[params.preferredSeat] = {
          ...room.lobbySeats[currentIdx],
          seat: params.preferredSeat,
          team: (params.preferredSeat % 2) as 0 | 1,
        };
        room.lobbySeats[currentIdx] = createEmptyLobbySeats(room.maxPlayers)[currentIdx];
        const prevVer = room.version;
        room.version += 1;
        room.updatedAt = nowMs;
        await saveRoomOptimistic(col, prevVer, room);
      }
    }
    return sanitizeRoomForViewer(room, params.player.userId, nowMs);
  }

  await assertUnoWagerEligible({
    db,
    guildId: room.guildId,
    userId: params.player.userId,
    wager: room.wager,
  });

  let seatIdx = -1;
  if (
    params.preferredSeat !== undefined &&
    params.preferredSeat >= 0 &&
    params.preferredSeat < room.maxPlayers &&
    !room.lobbySeats[params.preferredSeat].occupied
  ) {
    seatIdx = params.preferredSeat;
  } else {
    seatIdx = room.lobbySeats.findIndex((s) => !s.occupied);
  }

  if (seatIdx === -1) {
    throw new UnoStoreError(400, "Bàn chơi đã đủ người. Bạn có thể vào chế độ Xem trực tiếp.");
  }

  room.lobbySeats[seatIdx] = {
    seat: seatIdx,
    team: (seatIdx % 2) as 0 | 1,
    occupied: true,
    type: "human",
    userId: params.player.userId,
    displayName: params.player.displayName,
    avatarUrl: params.player.avatarUrl,
    roleLabel: params.player.roleLabel,
    isRoyalGold: params.player.isRoyalGold,
  };
  room.spectators = room.spectators.filter((sp) => sp.userId !== params.player.userId);

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  room.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);
  const ok = await saveRoomOptimistic(col, prevVer, room);
  if (!ok) {
    throw new UnoStoreError(409, "Ghế vừa có người chọn, vui lòng thử lại.");
  }

  return sanitizeRoomForViewer(room, params.player.userId, nowMs);
}

export async function leaveUnoRoom(params: {
  roomId: string;
  userId: string;
  nowMs?: number;
  db?: Db;
}): Promise<{ closed: boolean }> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const cleanId = params.roomId.trim().toUpperCase();
  const col = await roomsCollection(db);
  const room = await col.findOne({ _id: cleanId });
  if (!room || room.status === "cancelled") {
    return { closed: true };
  }

  room.spectators = room.spectators.filter((sp) => sp.userId !== params.userId);

  if (room.status === "waiting") {
    const idx = room.lobbySeats.findIndex(
      (s) => s.occupied && s.userId === params.userId,
    );
    if (idx !== -1) {
      room.lobbySeats[idx] = createEmptyLobbySeats(room.maxPlayers)[idx];
    }
    const remainingHumans = room.lobbySeats.filter(
      (s) => s.occupied && s.type === "human" && s.userId,
    );
    const prevVer = room.version;
    room.version += 1;
    room.updatedAt = nowMs;

    if (remainingHumans.length === 0) {
      room.status = "cancelled";
      await saveRoomOptimistic(col, prevVer, room);
      return { closed: true };
    }

    if (room.hostUserId === params.userId && remainingHumans[0].userId) {
      room.hostUserId = remainingHumans[0].userId;
      room.hostName = remainingHumans[0].displayName;
    }
    await saveRoomOptimistic(col, prevVer, room);
    return { closed: false };
  }

  // Active match: convert forfeited seat cleanly to Bot AI so remaining players continue
  if (room.engine) {
    const seatObj = room.engine.seats.find(
      (s) => s.type === "human" && s.userId === params.userId,
    );
    if (seatObj) {
      seatObj.type = "bot";
      seatObj.botDifficulty = room.botDifficulty;
      seatObj.displayName = `AI (${seatObj.displayName.slice(0, 12)})`;
      seatObj.userId = `bot_forfeit_${seatObj.seat}`;
      seatObj.connected = false;
    }
    const anyHumanLeft = room.engine.seats.some((s) => s.type === "human");
    const prevVer = room.version;
    room.version += 1;
    room.updatedAt = nowMs;
    if (!anyHumanLeft) {
      room.status = "cancelled";
      await saveRoomOptimistic(col, prevVer, room);
      return { closed: true };
    }
    await saveRoomOptimistic(col, prevVer, room);
  }

  return { closed: false };
}

export async function startUnoMatch(params: {
  roomId: string;
  actorUserId: string;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<SanitizedUnoRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const cleanId = params.roomId.trim().toUpperCase();
  const col = await roomsCollection(db);
  const room = await col.findOne({ _id: cleanId });
  if (!room || room.status === "cancelled") {
    throw new UnoStoreError(404, "Phòng UNO không tồn tại.");
  }
  if (room.status !== "waiting") {
    return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
  }
  if (room.hostUserId !== params.actorUserId) {
    throw new UnoStoreError(403, "Chỉ chủ phòng mới có quyền bắt đầu ván đấu.");
  }

  const engineSeats = buildEngineSeatsFromLobby(
    room.lobbySeats,
    room.autoFillBots,
    room.botDifficulty,
  );
  if (room.mode === "2v2" && engineSeats.length !== 4) {
    throw new UnoStoreError(
      400,
      "Chế độ Đấu Đội 2v2 cần đủ 4 vị trí (hãy chờ thêm người hoặc bật Tự điền Bot AI).",
    );
  }
  if (engineSeats.length < 2) {
    throw new UnoStoreError(
      400,
      "Bàn UNO cần tối thiểu 2 người chơi (hoặc bật Tự điền Bot AI).",
    );
  }

  const pot = await lockEscrowForMatch(
    db,
    room.guildId,
    room.roomId,
    engineSeats,
    room.wager,
    nowMs,
  );

  room.escrowLocked = room.wager > 0;
  room.escrowPot = pot;
  room.payoutSettled = false;
  room.payoutSummary = null;
  room.engine = startUnoRound({
    seats: engineSeats,
    mode: room.mode,
    format: room.format,
    rng,
    now: nowMs,
  });
  room.status = room.engine.status;
  room.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
  room.lastActionAt = nowMs;
  room.updatedAt = nowMs;
  room.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);

  const prevVer = room.version;
  room.version += 1;
  const saved = await saveRoomOptimistic(col, prevVer, room);
  if (!saved) {
    throw new UnoStoreError(409, "Trạng thái phòng vừa thay đổi, vui lòng bấm lại.");
  }

  return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
}

export async function dispatchUnoRoomAction(params: {
  roomId: string;
  actorUserId: string;
  payload: UnoClientActionPayload;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<SanitizedUnoRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const cleanId = params.roomId.trim().toUpperCase();
  const col = await roomsCollection(db);
  const rawRoom = await col.findOne({ _id: cleanId });
  if (!rawRoom || rawRoom.status === "cancelled" || !rawRoom.engine) {
    throw new UnoStoreError(404, "Không tìm thấy ván UNO đang hoạt động.");
  }

  const room = structuredClone(rawRoom);
  const engine = room.engine!;
  const actorSeat = engine.seats.findIndex(
    (s) => s.type === "human" && s.userId === params.actorUserId,
  );
  if (actorSeat === -1) {
    throw new UnoStoreError(403, "Bạn đang ở chế độ Khán giả nên không thể đánh bài.");
  }

  // Quick Table Emote (3s cooldown)
  if (params.payload.type === "emote") {
    const emote = params.payload.emoteId;
    if (!(UNO_ALLOWED_EMOTES as readonly string[]).includes(emote)) {
      throw new UnoStoreError(400, "Biểu cảm bàn chơi không hợp lệ.");
    }
    const lastSent = room.emoteCooldowns[params.actorUserId] ?? 0;
    if (nowMs - lastSent < UNO_EMOTE_COOLDOWN_MS) {
      return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
    }
    room.emoteCooldowns[params.actorUserId] = nowMs;
    room.seatEmotes[String(actorSeat)] = {
      emote,
      sentAt: nowMs,
      expiresAt: nowMs + 3_500,
    };
    const prevVer = room.version;
    room.version += 1;
    room.updatedAt = nowMs;
    await saveRoomOptimistic(col, prevVer, room);
    return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
  }

  // Next Round in 500-point Race
  if (params.payload.type === "next_round") {
    if (engine.status !== "round_over") {
      return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
    }
    const nextEngine = startUnoRound({
      seats: engine.seats,
      mode: engine.mode,
      format: engine.format,
      roundNumber: engine.roundNumber + 1,
      teamScores: engine.teamScores,
      rng,
      now: nowMs,
    });
    room.engine = nextEngine;
    room.status = nextEngine.status;
    room.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
    room.nextRoundAt = 0;
    room.lastActionAt = nowMs;
    room.updatedAt = nowMs;
    const prevVer = room.version;
    room.version += 1;
    await saveRoomOptimistic(col, prevVer, room);
    return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
  }

  // Rematch after Match Finish
  if (params.payload.type === "rematch") {
    if (engine.status !== "finished") {
      throw new UnoStoreError(400, "Ván đấu chưa kết thúc để chơi lại.");
    }
    const freshSeats: UnoSeatState[] = engine.seats.map((s) => ({
      ...s,
      hand: [],
      score: 0,
      unoArmed: false,
      hasCalledUno: false,
      unoCatches: 0,
      challengesWon: 0,
    }));

    const pot = await lockEscrowForMatch(
      db,
      room.guildId,
      room.roomId,
      freshSeats,
      room.wager,
      nowMs,
    );

    room.escrowLocked = room.wager > 0;
    room.escrowPot = pot;
    room.payoutSettled = false;
    room.payoutSummary = null;
    room.engine = startUnoRound({
      seats: freshSeats,
      mode: room.mode,
      format: room.format,
      roundNumber: 1,
      teamScores: [0, 0],
      rng,
      now: nowMs,
    });
    room.status = room.engine.status;
    room.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
    room.nextRoundAt = 0;
    room.lastActionAt = nowMs;
    room.updatedAt = nowMs;
    room.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);

    const prevVer = room.version;
    room.version += 1;
    const saved = await saveRoomOptimistic(col, prevVer, room);
    if (!saved) {
      throw new UnoStoreError(409, "Bàn vừa được khởi động lại bởi người chơi khác.");
    }
    return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
  }

  // Standard Gameplay Engine Action
  try {
    const nextEngine = applyUnoAction(engine, actorSeat, params.payload, {
      rng,
      now: nowMs,
    });
    room.engine = nextEngine;
    room.status = nextEngine.status;
    room.lastActionAt = nowMs;
    room.turnDeadline = nowMs + UNO_TURN_DURATION_MS;
    room.nextRoundAt =
      nextEngine.status === "round_over" ? nowMs + UNO_ROUND_INTERMISSION_MS : 0;
    room.updatedAt = nowMs;
    room.expiresAt = new Date(nowMs + UNO_ROOM_TTL_MS);

    const prevVer = room.version;
    room.version += 1;
    const shouldSettle = nextEngine.status === "finished" && !room.payoutSettled;
    if (shouldSettle) {
      room.payoutSettled = true;
    }

    const saved = await saveRoomOptimistic(col, prevVer, room);
    if (!saved) {
      throw new UnoStoreError(409, "Lượt đánh vừa thay đổi, đang đồng bộ lại bàn...");
    }

    if (shouldSettle) {
      room.payoutSettled = false;
      await settleFinishedMatchIfNeeded(db, room, nowMs);
      await saveRoomOptimistic(col, room.version, room);
    }

    return sanitizeRoomForViewer(room, params.actorUserId, nowMs);
  } catch (err) {
    if (err instanceof UnoEngineError) {
      throw new UnoStoreError(400, err.message);
    }
    throw err;
  }
}
