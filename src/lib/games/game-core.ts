import { randomInt } from "node:crypto";
import type { Collection, Db, Document, Filter } from "mongodb";
import { formatBotBanMessage, getActiveBotBan } from "../bot-ban.ts";
import {
  asNonNegInt,
  asSignedInt,
  evaluateDebtClearance,
  formatMoonCoin,
  hasOverdueUserLoan,
  INFINITE_RANK_SCORE,
  isValidSnowflake,
  levelForCumulativeXp,
  levelUpReward,
  markUserLoansRepaidInRecords,
  recordDocId,
  snowflakeToLong,
  vnDateStr,
  xpNeededForLevel,
  type StoredRecordDoc,
} from "../moonys-db.ts";
import type { BotDifficulty } from "./uno-engine.ts";
import type { PlayerIdentity } from "./uno-store.ts";

export type { BotDifficulty, PlayerIdentity };

export const GAME_ALLOWED_WAGERS = [
  0,
  100,
  500,
  1_000,
  5_000,
  10_000,
  25_000,
  50_000,
] as const;

export const MAX_SOLO_AI_WAGER = 5_000;
export const GAME_ROOM_TTL_MS = 2 * 3600 * 1000;

export const SOLO_AI_MULTIPLIER: Record<BotDifficulty, number> = {
  easy: 2,
  normal: 2.5,
  hard: 3,
};

export const BOT_OPPONENTS: Record<
  BotDifficulty,
  { id: string; displayName: string; avatarUrl: string }
> = {
  easy: {
    id: "bot_moon_rabbit",
    displayName: "🤖 Thỏ Ngọc AI (Dễ)",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/1.png",
  },
  normal: {
    id: "bot_star_fox",
    displayName: "🤖 Cáo Sao Băng AI (Thường)",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/2.png",
  },
  hard: {
    id: "bot_lunar_owl",
    displayName: "🤖 Cú Ánh Trăng AI (Khó)",
    avatarUrl: "https://cdn.discordapp.com/embed/avatars/4.png",
  },
};

const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export class GameStoreError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "GameStoreError";
    this.status = status;
  }
}

export type SharedPayoutSummary = {
  wager: number;
  totalPot: number;
  soloVsAi: boolean;
  refundedDraw: boolean;
  winners: Array<{
    userId: string;
    displayName: string;
    payout: number;
    debtCleared?: boolean;
  }>;
};

export function normalizeDiscordChannelId(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return isValidSnowflake(trimmed) ? trimmed : null;
}

export function generateGameRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += ROOM_CODE_ALPHABET[randomInt(0, ROOM_CODE_ALPHABET.length)];
  }
  return code;
}

const ttlIndexCache = new Set<string>();

export async function ensureRoomTtlIndex<T extends Document>(
  col: Collection<T>,
  cacheKey: string,
): Promise<void> {
  if (ttlIndexCache.has(cacheKey)) return;
  ttlIndexCache.add(cacheKey);
  if (typeof col.createIndex === "function") {
    await col
      .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
      .catch(() => undefined);
  }
}

export async function saveDocOptimistic<T extends { _id: string } & Document>(
  col: Collection<T>,
  expectedVersion: number,
  doc: T,
): Promise<boolean> {
  const { _id, ...withoutId } = doc;
  const result = await col.replaceOne(
    { _id, version: expectedVersion } as unknown as Filter<T>,
    withoutId as unknown as T,
    { upsert: false },
  );
  if (result && typeof result === "object" && "matchedCount" in result) {
    return Number((result as { matchedCount: number }).matchedCount) > 0;
  }
  return true;
}

let gameLedgerSeq = 500;
function nextGameLedgerKey(nowMs: number): number {
  const trimmed = BigInt(nowMs) & ((1n << 39n) - 1n);
  gameLedgerSeq = (gameLedgerSeq + 1) & 0xfff;
  return Number((trimmed << 12n) | BigInt(gameLedgerSeq));
}

export async function readWalletSnapshot(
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

export async function assertGameWagerEligible(params: {
  db: Db;
  guildId: string;
  userId: string;
  wager: number;
  soloVsAi?: boolean;
  gameLabelVi?: string;
  nowSec?: number;
}): Promise<void> {
  const { db, guildId, userId, wager, soloVsAi, gameLabelVi = "trò chơi", nowSec } = params;
  if (!(GAME_ALLOWED_WAGERS as readonly number[]).includes(wager)) {
    throw new GameStoreError(400, "Mức cược MoonCoin không nằm trong danh sách hợp lệ.");
  }
  const activeBan = await getActiveBotBan({ db, guildId, userId, nowSec });
  if (activeBan?.scope === "full") {
    throw new GameStoreError(403, formatBotBanMessage(activeBan, "full"));
  }
  if (wager === 0) return;
  if (activeBan?.scope === "economy") {
    throw new GameStoreError(403, formatBotBanMessage(activeBan, "wager"));
  }

  if (soloVsAi && wager > MAX_SOLO_AI_WAGER) {
    throw new GameStoreError(
      400,
      `Chế độ Đấu Bot AI giới hạn cược tối đa ${MAX_SOLO_AI_WAGER.toLocaleString("vi-VN")} MoonCoin.`,
    );
  }

  const [snap, overdueLoan] = await Promise.all([
    readWalletSnapshot(db, guildId, userId),
    hasOverdueUserLoan({ db, guildId, userId }),
  ]);
  if (snap.inDebt) {
    throw new GameStoreError(
      403,
      `Tài khoản đang dính nợ — chỉ được chơi ${gameLabelVi} chế độ Giao hữu miễn phí (0 MoonCoin) cho đến khi trả hết nợ!`,
    );
  }
  if (overdueLoan) {
    throw new GameStoreError(
      403,
      `Tài khoản đang có khoản vay quá hạn (/voan) — chỉ được chơi ${gameLabelVi} chế độ Giao hữu miễn phí (0 MoonCoin) cho đến khi hoàn tất trả nợ!`,
    );
  }
  if (!snap.infiniteBalance && snap.wallet < wager) {
    throw new GameStoreError(
      400,
      `Số dư ví không đủ (${formatMoonCoin(snap.wallet, false)}) cho kèo ${wager.toLocaleString("vi-VN")} MoonCoin.`,
    );
  }
}

export async function mutateUserWalletForGame(params: {
  db: Db;
  guildId: string;
  userId: string;
  delta: number;
  xpDelta?: number;
  reason: string;
  nowMs: number;
  requireNonNegativeAfter?: boolean;
}): Promise<{
  walletAfter: number;
  infiniteBalance: boolean;
  debtCleared: boolean;
  levelUpCoins: number;
}> {
  const {
    db,
    guildId,
    userId,
    delta,
    xpDelta = 0,
    reason,
    nowMs,
    requireNonNegativeAfter,
  } = params;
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
      throw new GameStoreError(
        403,
        "Tài khoản đang dính nợ — chỉ được chơi chế độ Giao hữu miễn phí (0 MoonCoin) cho đến khi trả hết nợ!",
      );
    }
    if (requireNonNegativeAfter && oldWallet + delta < 0) {
      throw new GameStoreError(
        400,
        "Một người chơi trong bàn không còn đủ MoonCoin để khóa tiền cược.",
      );
    }
  }

  let nextWallet = infinite && delta < 0 ? oldWallet : oldWallet + Math.trunc(delta);
  let levelUpCoins = 0;

  if (xpDelta > 0) {
    const addXp = Math.trunc(xpDelta);
    let currentXp = asNonNegInt(body.xp, 0) + addXp;
    let currentLevel = Math.max(1, asNonNegInt(body.level, 1));
    let boxesAdd = 0;
    let cratesAdd = 0;
    while (currentXp >= xpNeededForLevel(currentLevel)) {
      currentXp -= xpNeededForLevel(currentLevel);
      currentLevel += 1;
      const rw = levelUpReward(currentLevel);
      levelUpCoins += rw.coins;
      boxesAdd += rw.lootboxes;
      cratesAdd += rw.crates;
    }
    body.xp = currentXp;
    body.level = currentLevel;
    nextWallet += levelUpCoins;
    if (boxesAdd > 0) body.lootboxes = asNonNegInt(body.lootboxes, 0) + boxesAdd;
    if (cratesAdd > 0) body.weapon_crates = asNonNegInt(body.weapon_crates, 0) + cratesAdd;

    const lvlId = recordDocId("user_level_data", guildId, userId);
    const existingLvl = await records.findOne({ _id: lvlId });
    const nextTotalXp = asNonNegInt(existingLvl?.body?.xp, 0) + addXp;
    const derivedLvl = Math.max(1, levelForCumulativeXp(nextTotalXp));
    const { _id: lid, ...lvlWithoutId }: StoredRecordDoc = {
      _id: lvlId,
      guild: guildLong,
      bucket: "user_level_data",
      key: userLong,
      score: nextTotalXp,
      body: {
        guild_id: guildLong,
        id: userLong,
        xp: nextTotalXp,
        level: derivedLvl,
        total_messages: asNonNegInt(existingLvl?.body?.total_messages, 0),
        voice_minutes: asNonNegInt(existingLvl?.body?.voice_minutes, 0),
        card_accent_hex: existingLvl?.body?.card_accent_hex || "#C8B6FF",
        card_bg_url: existingLvl?.body?.card_bg_url ?? null,
        last_message_at: existingLvl?.body?.last_message_at ?? 0,
        last_voice_bucket: existingLvl?.body?.last_voice_bucket ?? -1,
      },
    };
    await records.replaceOne({ _id: lid }, lvlWithoutId, { upsert: true });
  }

  body.wallet = nextWallet;
  body.balance = nextWallet;
  body.infinite_balance = infinite;
  body.guild_id = guildLong;
  body.id = userLong;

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

  const appliedDelta = nextWallet - oldWallet;
  if (appliedDelta !== 0) {
    const ledgerKey = nextGameLedgerKey(nowMs);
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

  const debtCleared = evaluateDebtClearance(oldWallet, infinite, nextWallet, infinite);
  if (debtCleared) {
    await markUserLoansRepaidInRecords(records, guildLong, userLong);
  }

  return {
    walletAfter: nextWallet,
    infiniteBalance: infinite,
    debtCleared,
    levelUpCoins,
  };
}

export async function lockEscrowForPlayers(params: {
  db: Db;
  guildId: string;
  roomId: string;
  gameTag: string;
  humanPlayers: Array<{ userId: string; displayName: string }>;
  wager: number;
  nowMs: number;
}): Promise<number> {
  const { db, guildId, roomId, gameTag, humanPlayers, wager, nowMs } = params;
  if (wager <= 0 || humanPlayers.length === 0) return 0;
  const soloVsAi = humanPlayers.length === 1;
  for (const p of humanPlayers) {
    await assertGameWagerEligible({
      db,
      guildId,
      userId: p.userId,
      wager,
      soloVsAi,
    });
  }
  for (const p of humanPlayers) {
    await mutateUserWalletForGame({
      db,
      guildId,
      userId: p.userId,
      delta: -wager,
      reason: `${gameTag}_escrow:${roomId}`,
      nowMs,
      requireNonNegativeAfter: true,
    });
  }
  return humanPlayers.length * wager;
}

export async function settleMatchEscrow(params: {
  db: Db;
  guildId: string;
  roomId: string;
  gameTag: string;
  wager: number;
  escrowLocked: boolean;
  escrowPot: number;
  soloDifficulty: BotDifficulty;
  humanPlayers: Array<{ userId: string; displayName: string }>;
  isDraw: boolean;
  winnerUserId: string | null;
  winnerDisplayName?: string;
  nowMs: number;
}): Promise<SharedPayoutSummary> {
  const {
    db,
    guildId,
    roomId,
    gameTag,
    wager,
    escrowLocked,
    escrowPot,
    soloDifficulty,
    humanPlayers,
    isDraw,
    winnerUserId,
    winnerDisplayName,
    nowMs,
  } = params;
  const soloVsAi = humanPlayers.length === 1;
  const winners: SharedPayoutSummary["winners"] = [];

  if (wager > 0 && escrowLocked) {
    if (isDraw) {
      for (const h of humanPlayers) {
        const res = await mutateUserWalletForGame({
          db,
          guildId,
          userId: h.userId,
          delta: wager,
          reason: `${gameTag}_draw_refund:${roomId}`,
          nowMs,
        });
        winners.push({
          userId: h.userId,
          displayName: h.displayName,
          payout: wager,
          debtCleared: res.debtCleared,
        });
      }
      return {
        wager,
        totalPot: escrowPot,
        soloVsAi,
        refundedDraw: true,
        winners,
      };
    }

    if (soloVsAi) {
      const solo = humanPlayers[0];
      if (solo && winnerUserId === solo.userId) {
        const payout = Math.floor(wager * (SOLO_AI_MULTIPLIER[soloDifficulty] ?? 2));
        const res = await mutateUserWalletForGame({
          db,
          guildId,
          userId: solo.userId,
          delta: payout,
          reason: `${gameTag}_win_ai:${roomId}`,
          nowMs,
        });
        winners.push({
          userId: solo.userId,
          displayName: solo.displayName,
          payout,
          debtCleared: res.debtCleared,
        });
      }
    } else if (winnerUserId) {
      const humanWin = humanPlayers.find((h) => h.userId === winnerUserId);
      if (humanWin && escrowPot > 0) {
        const res = await mutateUserWalletForGame({
          db,
          guildId,
          userId: humanWin.userId,
          delta: escrowPot,
          reason: `${gameTag}_win_pvp:${roomId}`,
          nowMs,
        });
        winners.push({
          userId: humanWin.userId,
          displayName: humanWin.displayName,
          payout: escrowPot,
          debtCleared: res.debtCleared,
        });
      }
    }
  } else if (!isDraw && winnerUserId) {
    winners.push({
      userId: winnerUserId,
      displayName: winnerDisplayName || "Người thắng",
      payout: 0,
    });
  }

  return {
    wager,
    totalPot: escrowPot,
    soloVsAi,
    refundedDraw: false,
    winners,
  };
}

export function todayVnFromMs(nowMs = Date.now()): string {
  return vnDateStr(Math.floor(nowMs / 1000));
}
