import type { Db } from "mongodb";
import {
  type LiveUserProfile,
  recordDocId,
  snowflakeToLong,
  type StoredRecordDoc,
} from "@/src/lib/moonys-db";
import {
  getActiveSeason,
  type PassRewardItem,
  type SeasonDefinition,
} from "@/src/lib/season-pass-catalog";
import { type AlbumUserDoc, ensureAlbumIndexes } from "../album/_lib";
import { creditFiniteWalletAtomic } from "@/src/components/moonys/ui/prestige-wallet.server";

export type SeasonPassUserDoc = {
  _id: string;
  guild_id: string;
  season_id: string;
  user_id: string;
  pass_xp: number;
  purchased_xp?: number;
  current_tier: number;
  is_vip: boolean;
  claimed_free_tiers: number[];
  claimed_vip_tiers: number[];
  unlocked_cosmetics?: string[];
  updated_at: Date;
};

let passIndexesEnsured = false;

export async function ensureSeasonPassIndexes(db: Db): Promise<void> {
  if (passIndexesEnsured) return;
  passIndexesEnsured = true;
  await db
    .collection("moonys_season_pass_progress")
    .createIndex(
      { guild_id: 1, season_id: 1, user_id: 1 },
      { unique: true },
    )
    .catch(() => undefined);
}

export function computePassiveActivityPassXp(
  profile: LiveUserProfile,
  maxXp: number,
): number {
  const totalMatches =
    (profile.uno?.games ?? 0) +
    (profile.gameHub?.chessGames ?? 0) +
    (profile.gameHub?.caroGames ?? 0) +
    (profile.gameHub?.connect4Games ?? 0) +
    (profile.gameHub?.games2048 ?? 0);

  const raw =
    profile.dailyStreak * 200 +
    (profile.dailyClaimedToday ? 250 : 0) +
    profile.workJobs * 125 +
    Math.max(0, profile.level - 1) * 350 +
    totalMatches * 160 +
    (profile.winter?.snowballsHit ?? 0) * 40;

  return Math.max(0, Math.min(maxXp, Math.trunc(raw)));
}

export async function loadAndSyncUserSeasonPass(params: {
  db: Db;
  guildId: string;
  userId: string;
  profile: LiveUserProfile;
  season?: SeasonDefinition;
}): Promise<{
  season: SeasonDefinition;
  doc: SeasonPassUserDoc;
  passiveXp: number;
}> {
  const season = params.season ?? getActiveSeason();
  await ensureSeasonPassIndexes(params.db);
  const col = params.db.collection<SeasonPassUserDoc>(
    "moonys_season_pass_progress",
  );
  const docId = `${params.guildId}:${season.seasonId}:${params.userId}`;
  const maxTotalXp = season.maxTier * season.xpPerTier;

  const passiveXp = computePassiveActivityPassXp(params.profile, maxTotalXp);
  const existing = await col.findOne({ _id: docId });
  const purchasedXp = Math.max(
    0,
    Math.trunc(Number(existing?.purchased_xp ?? 0)),
  );
  const mergedXp = Math.min(
    maxTotalXp,
    Math.max(
      Math.trunc(Number(existing?.pass_xp ?? 0)),
      passiveXp + purchasedXp,
    ),
  );
  const derivedTier = Math.min(
    season.maxTier,
    Math.floor(mergedXp / season.xpPerTier),
  );

  const updated = await col.findOneAndUpdate(
    { _id: docId },
    {
      $set: {
        guild_id: params.guildId,
        season_id: season.seasonId,
        user_id: params.userId,
        pass_xp: mergedXp,
        purchased_xp: purchasedXp,
        current_tier: derivedTier,
        updated_at: new Date(),
      },
      $setOnInsert: {
        is_vip: false,
        claimed_free_tiers: [],
        claimed_vip_tiers: [],
        unlocked_cosmetics: [],
      },
    },
    { upsert: true, returnDocument: "after" },
  );

  const fallbackDoc: SeasonPassUserDoc = {
    _id: docId,
    guild_id: params.guildId,
    season_id: season.seasonId,
    user_id: params.userId,
    pass_xp: mergedXp,
    purchased_xp: purchasedXp,
    current_tier: derivedTier,
    is_vip: false,
    claimed_free_tiers: [],
    claimed_vip_tiers: [],
    unlocked_cosmetics: [],
    updated_at: new Date(),
  };

  return {
    season,
    doc: updated ?? fallbackDoc,
    passiveXp,
  };
}

export async function grantSeasonPassReward(params: {
  db: Db;
  guildId: string;
  userId: string;
  seasonId: string;
  tier: number;
  track: "free" | "vip";
  reward: PassRewardItem;
}): Promise<string> {
  const { db, guildId, userId, seasonId, tier, track, reward } = params;
  const records = db.collection<StoredRecordDoc>("records");
  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);

  if (reward.kind === "mooncoin") {
    await creditFiniteWalletAtomic({
      db,
      guildId,
      userId,
      amount: reward.amount,
      reason: `Season Pass ${seasonId} (${track.toUpperCase()} Cấp ${tier})`,
    });
    return `Đã cộng +${reward.amount.toLocaleString("vi-VN")} MoonCoin vào ví!`;
  }

  if (reward.kind === "snowflakes") {
    const winterId = recordDocId("user_winter_data", guildId, userId);
    await records.updateOne(
      { _id: winterId },
      {
        $setOnInsert: {
          guild: guildLong,
          bucket: "user_winter_data",
          key: userLong,
          "body.guild_id": guildLong,
          "body.id": userLong,
        },
        $inc: {
          "body.snowflakes": reward.amount,
          score: reward.amount,
        },
      },
      { upsert: true },
    );
    return `Đã cộng +${reward.amount.toLocaleString("vi-VN")} Bông Tuyết Mùa Đông!`;
  }

  if (reward.kind === "exp") {
    const lvlId = recordDocId("user_level_data", guildId, userId);
    await records.updateOne(
      { _id: lvlId },
      {
        $setOnInsert: {
          guild: guildLong,
          bucket: "user_level_data",
          key: userLong,
          "body.guild_id": guildLong,
          "body.id": userLong,
        },
        $inc: {
          "body.xp": reward.amount,
          score: reward.amount,
        },
      },
      { upsert: true },
    );
    return `Đã nhận +${reward.amount.toLocaleString("vi-VN")} EXP Hồ Sơ!`;
  }

  if (reward.kind === "album_pack" && reward.packKind) {
    await ensureAlbumIndexes(db);
    const albumCol = db.collection<AlbumUserDoc>("moonys_album_cards");
    await albumCol.updateOne(
      { _id: `${guildId}:${userId}` },
      {
        $set: {
          guild_id: guildId,
          user_id: userId,
          updated_at: new Date(),
        },
        $inc: {
          [`free_packs.${reward.packKind}`]: reward.amount,
        },
      },
      { upsert: true },
    );
    return `Đã chuyển ${reward.label} vào Sổ Thẻ Bài (/moonys/album) để bạn xé gói miễn phí!`;
  }

  if (reward.kind === "album_card" && reward.cardId) {
    await ensureAlbumIndexes(db);
    const albumCol = db.collection<AlbumUserDoc>("moonys_album_cards");
    await albumCol.updateOne(
      { _id: `${guildId}:${userId}` },
      {
        $set: {
          guild_id: guildId,
          user_id: userId,
          updated_at: new Date(),
        },
        $inc: {
          [`cards.${reward.cardId}`]: reward.amount,
        },
      },
      { upsert: true },
    );
    return `Đã mở khóa ${reward.label} trong Sổ Thẻ Bài (/moonys/album)!`;
  }

  if (reward.kind === "gacha_ticket" && reward.gachaTier) {
    const itemId = `ticket_tier_${reward.gachaTier}`;
    const itemName = `Vé Quay Gacha Hũ Bậc ${reward.gachaTier}`;
    await db.collection("user_gacha_inventory").updateOne(
      {
        guild_id: guildLong,
        user_id: userLong,
        item_id: itemId,
      },
      {
        $set: {
          item_name: itemName,
          item_type: "ticket",
          source_tier: reward.gachaTier,
          reward_pool: [],
          updated_at: new Date(),
        },
        $inc: {
          quantity: reward.amount,
        },
      },
      { upsert: true },
    );
    return `Đã gửi ${reward.label} vào túi Gacha (/inventory trên Discord)!`;
  }

  if (reward.kind === "cosmetic_frame") {
    const winterId = recordDocId("user_winter_data", guildId, userId);
    await records.updateOne(
      { _id: winterId },
      {
        $setOnInsert: {
          guild: guildLong,
          bucket: "user_winter_data",
          key: userLong,
          score: 0,
        },
        $set: {
          "body.vip_frost_frame": true,
        },
      },
      { upsert: true },
    );
    return `Đã kích hoạt ${reward.label} trên Hồ sơ công khai của bạn!`;
  }

  return `Đã mở khóa ${reward.label} vĩnh viễn trên Hồ sơ của bạn!`;
}
