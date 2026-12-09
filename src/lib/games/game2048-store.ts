import type { Db, Document } from "mongodb";
import { formatBotBanMessage, getActiveBotBan } from "../bot-ban.ts";
import {
  asNonNegInt,
  moonysDb,
  resolveActiveGuildId,
  snowflakeToLong,
} from "../moonys-db.ts";
import {
  GameStoreError,
  mutateUserWalletForGame,
  todayVnFromMs,
} from "./game-core.ts";
import {
  DAILY_2048_REWARD_CAP,
  milestoneRewardFor2048,
  validate2048ScoreSubmission,
} from "./game2048.ts";

export async function submit2048Score(params: {
  userId: string;
  score: number;
  maxTile: number;
  moves: number;
  durationSec: number;
  guildId?: string | null;
  nowMs?: number;
  db?: Db;
}): Promise<{
  isNewBest: boolean;
  bestScore: number;
  bestTile: number;
  coinsRewarded: number;
  xpRewarded: number;
  milestoneLabel: string | null;
  dailyRewardRunsUsed: number;
  dailyRewardRunsCap: number;
  debt_cleared: boolean;
  walletAfter: number | null;
}> {
  const verdict = validate2048ScoreSubmission(params);
  if (!verdict.ok) {
    throw new GameStoreError(400, verdict.reason);
  }

  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const activeBan = await getActiveBotBan({
    db,
    guildId,
    userId: params.userId,
    nowSec: Math.floor(nowMs / 1000),
  });
  if (activeBan?.scope === "full") {
    throw new GameStoreError(403, formatBotBanMessage(activeBan, "full"));
  }
  const guildLong = snowflakeToLong(guildId);
  const statsCol = db.collection<{ _id: string } & Document>("user_game_stats");
  const statId = `${guildId}:${params.userId}`;
  const existing = await statsCol.findOne({ _id: statId });

  const lastSubmitMs = asNonNegInt(existing?.last_2048_submit_ms, 0);
  if (lastSubmitMs > 0 && nowMs - lastSubmitMs < 2_500) {
    throw new GameStoreError(429, "Bạn gửi điểm quá nhanh, vui lòng đợi vài giây.");
  }

  const prevBest = asNonNegInt(existing?.best_2048, 0);
  const prevTile = asNonNegInt(existing?.best_2048_tile, 0);
  const isNewBest = params.score > prevBest;
  const bestScore = Math.max(prevBest, params.score);
  const bestTile = Math.max(prevTile, params.maxTile);

  const todayVn = todayVnFromMs(nowMs);
  const prevDay = typeof existing?.reward2048_day_vn === "string" ? existing.reward2048_day_vn : "";
  let runsUsed = prevDay === todayVn ? asNonNegInt(existing?.reward2048_runs_today, 0) : 0;

  const milestone = milestoneRewardFor2048(params.score, params.maxTile);
  let coinsRewarded = 0;
  let xpRewarded = 0;
  let debtCleared = false;
  let walletAfter: number | null = null;

  if (
    activeBan?.scope !== "economy" &&
    milestone.coins > 0 &&
    runsUsed < DAILY_2048_REWARD_CAP
  ) {
    runsUsed += 1;
    coinsRewarded = milestone.coins;
    xpRewarded = milestone.xp;
    const mutated = await mutateUserWalletForGame({
      db,
      guildId,
      userId: params.userId,
      delta: coinsRewarded,
      xpDelta: xpRewarded,
      reason: `game2048_milestone:${params.maxTile}`,
      nowMs,
    });
    debtCleared = mutated.debtCleared;
    walletAfter = mutated.walletAfter;
  }

  await statsCol.replaceOne(
    { _id: statId },
    {
      ...(existing ?? {}),
      guild_id: guildLong,
      user_id: snowflakeToLong(params.userId),
      guildIdStr: guildId,
      userIdStr: params.userId,
      games_2048: asNonNegInt(existing?.games_2048, 0) + 1,
      best_2048: bestScore,
      best_2048_tile: bestTile,
      reward2048_day_vn: todayVn,
      reward2048_runs_today: runsUsed,
      last_2048_submit_ms: nowMs,
      updated_at: new Date(nowMs),
    },
    { upsert: true },
  );

  return {
    isNewBest,
    bestScore,
    bestTile,
    coinsRewarded,
    xpRewarded,
    milestoneLabel: coinsRewarded > 0 ? milestone.tierLabel : null,
    dailyRewardRunsUsed: runsUsed,
    dailyRewardRunsCap: DAILY_2048_REWARD_CAP,
    debt_cleared: debtCleared,
    walletAfter,
  };
}
