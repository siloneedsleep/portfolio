import { randomInt } from "node:crypto";
import type { Db, Filter, Long, ObjectId } from "mongodb";
import {
  ASTRAL_PET_BY_ID,
  ASTRAL_PETS_BY_RARITY,
  ASTRAL_PETS_CATALOG,
  type AstralPetId,
  buildPublicEquippedPetBadge,
  DUPLICATE_ESSENCE_BY_MODE,
  getEvolutionStageForLevel,
  getPetPassiveSummary,
  getUpgradeRequirementForLevel,
  getVietnamDateKey,
  isAstralPetId,
  METEOR_HARD_PITY,
  PET_MAX_LEVEL,
  PET_RARITY_META,
  type PetRarity,
  type PluckMode,
  type PublicEquippedPetBadge,
} from "@/src/lib/astral-pets-catalog";
import {
  isValidSnowflake,
  longToString,
  moonysDb,
  snowflakeToLong,
} from "@/src/lib/moonys-db";

export interface StoredPetInstance {
  level: number;
  essence: number;
  intimacy: number;
  nickname: string | null;
  renamed_count: number;
  obtained_at: string;
}

export interface AstralPetsUserDoc {
  _id?: string | ObjectId;
  guild_id: string | Long;
  user_id: string | Long;
  equipped_pet_id: string | null;
  meteor_pity: number;
  total_plucks: number;
  last_free_pluck_date: string | null;
  streak_rescue_month: string | null;
  pets: Partial<Record<AstralPetId, StoredPetInstance>>;
  updated_at: string;
}

export interface NormalizedOwnedPet {
  petId: AstralPetId;
  level: number;
  essence: number;
  intimacy: number;
  nickname: string | null;
  renamedCount: number;
  obtainedAt: string;
  stageKey: "juvenile" | "mature" | "awakened";
  stageLabel: string;
  passiveSummary: string;
  nextPassiveSummary: string | null;
  nextUpgrade: {
    toLevel: number;
    requiredEssence: number;
    moonCoinCost: number;
  } | null;
}

export interface NormalizedAstralPetsState {
  equippedPetId: AstralPetId | null;
  meteorPity: number;
  totalPlucks: number;
  lastFreePluckDate: string | null;
  freePluckAvailableToday: boolean;
  todayVn: string;
  streakRescueMonth: string | null;
  ownedCount: number;
  pets: Partial<Record<AstralPetId, NormalizedOwnedPet>>;
}

export interface PluckRollItem {
  petId: AstralPetId;
  rarity: PetRarity;
  isNew: boolean;
  essenceGained: number;
  isPityTriggered: boolean;
}

let astralPetsIndexEnsured = false;

export async function ensureAstralPetsIndexes(db: Db): Promise<void> {
  if (astralPetsIndexEnsured) return;
  astralPetsIndexEnsured = true;
  await db
    .collection("moonys_astral_pets")
    .createIndex({ guild_id: 1, user_id: 1 }, { unique: true })
    .catch(() => undefined);
}

export function buildAstralUserFilter(
  guildId: string,
  userId: string,
): Filter<AstralPetsUserDoc> {
  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);
  return {
    guild_id: { $in: [guildId, guildLong] },
    user_id: { $in: [userId, userLong] },
  };
}

export async function findAstralUserDoc(
  db: Db,
  guildId: string,
  userId: string,
): Promise<AstralPetsUserDoc | null> {
  await ensureAstralPetsIndexes(db);
  const col = db.collection<AstralPetsUserDoc>("moonys_astral_pets");
  return col.findOne(buildAstralUserFilter(guildId, userId));
}

export async function ensureAstralUserDoc(
  db: Db,
  guildId: string,
  userId: string,
): Promise<AstralPetsUserDoc> {
  const existing = await findAstralUserDoc(db, guildId, userId);
  if (existing) return existing;

  const col = db.collection<AstralPetsUserDoc>("moonys_astral_pets");
  const nowIso = new Date().toISOString();
  const docId = `${guildId}:${userId}`;
  const fresh: AstralPetsUserDoc = {
    _id: docId,
    guild_id: guildId,
    user_id: userId,
    equipped_pet_id: null,
    meteor_pity: 0,
    total_plucks: 0,
    last_free_pluck_date: null,
    streak_rescue_month: null,
    pets: {},
    updated_at: nowIso,
  };

  try {
    await col.insertOne(fresh);
    return fresh;
  } catch {
    const raced = await findAstralUserDoc(db, guildId, userId);
    return raced ?? fresh;
  }
}

export function normalizeAstralPetsDoc(
  doc: AstralPetsUserDoc | null,
  now: Date = new Date(),
): NormalizedAstralPetsState {
  const todayVn = getVietnamDateKey(now);
  const rawPets = doc?.pets && typeof doc.pets === "object" ? doc.pets : {};
  const pets: Partial<Record<AstralPetId, NormalizedOwnedPet>> = {};
  let ownedCount = 0;

  for (const def of ASTRAL_PETS_CATALOG) {
    const entry = rawPets[def.id];
    if (!entry || typeof entry !== "object") continue;
    const level = Math.max(
      1,
      Math.min(PET_MAX_LEVEL, Math.trunc(Number(entry.level ?? 1))),
    );
    const essence = Math.max(0, Math.trunc(Number(entry.essence ?? 0)));
    const intimacy = Math.max(0, Math.trunc(Number(entry.intimacy ?? 0)));
    const nickname =
      typeof entry.nickname === "string" && entry.nickname.trim()
        ? entry.nickname.trim().slice(0, 24)
        : null;
    const renamedCount = Math.max(
      0,
      Math.trunc(Number(entry.renamed_count ?? 0)),
    );
    const obtainedAt =
      typeof entry.obtained_at === "string" && entry.obtained_at
        ? entry.obtained_at
        : new Date(0).toISOString();
    const stage = getEvolutionStageForLevel(level);
    const nextReq = getUpgradeRequirementForLevel(level);

    pets[def.id] = {
      petId: def.id,
      level,
      essence,
      intimacy,
      nickname,
      renamedCount,
      obtainedAt,
      stageKey: stage.key,
      stageLabel: stage.label,
      passiveSummary: getPetPassiveSummary(def.id, level),
      nextPassiveSummary: nextReq
        ? getPetPassiveSummary(def.id, nextReq.toLevel)
        : null,
      nextUpgrade: nextReq
        ? {
            toLevel: nextReq.toLevel,
            requiredEssence: nextReq.requiredEssence,
            moonCoinCost: nextReq.moonCoinCost,
          }
        : null,
    };
    ownedCount += 1;
  }

  const rawEquipped = doc?.equipped_pet_id;
  const equippedPetId =
    isAstralPetId(rawEquipped) && Boolean(pets[rawEquipped])
      ? rawEquipped
      : null;

  const meteorPity = Math.max(
    0,
    Math.min(METEOR_HARD_PITY, Math.trunc(Number(doc?.meteor_pity ?? 0))),
  );
  const totalPlucks = Math.max(0, Math.trunc(Number(doc?.total_plucks ?? 0)));
  const lastFreePluckDate =
    typeof doc?.last_free_pluck_date === "string" && doc.last_free_pluck_date
      ? doc.last_free_pluck_date
      : null;
  const streakRescueMonth =
    typeof doc?.streak_rescue_month === "string" && doc.streak_rescue_month
      ? doc.streak_rescue_month
      : null;

  return {
    equippedPetId,
    meteorPity,
    totalPlucks,
    lastFreePluckDate,
    freePluckAvailableToday: lastFreePluckDate !== todayVn,
    todayVn,
    streakRescueMonth,
    ownedCount,
    pets,
  };
}

function sampleWeightedRarityCsprng(mode: PluckMode): PetRarity {
  const table: ReadonlyArray<{ rarity: PetRarity; weight: number }> =
    mode === "meteor"
      ? [
          { rarity: "rare", weight: PET_RARITY_META.rare.meteorWeightBps },
          { rarity: "epic", weight: PET_RARITY_META.epic.meteorWeightBps },
          {
            rarity: "legendary",
            weight: PET_RARITY_META.legendary.meteorWeightBps,
          },
        ]
      : [
          {
            rarity: "common",
            weight: PET_RARITY_META.common.standardWeightBps,
          },
          { rarity: "rare", weight: PET_RARITY_META.rare.standardWeightBps },
          { rarity: "epic", weight: PET_RARITY_META.epic.standardWeightBps },
          {
            rarity: "legendary",
            weight: PET_RARITY_META.legendary.standardWeightBps,
          },
        ];

  const prefixSums: number[] = [];
  let running = 0;
  for (const row of table) {
    running += row.weight;
    prefixSums.push(running);
  }

  const roll = randomInt(0, running);
  for (let i = 0; i < prefixSums.length; i += 1) {
    if (roll < prefixSums[i]) {
      return table[i].rarity;
    }
  }
  return table[table.length - 1].rarity;
}

export function rollAstralPetSequenceCsprng(params: {
  mode: PluckMode;
  count: number;
  startingMeteorPity: number;
  currentlyOwnedIds: ReadonlySet<AstralPetId>;
}): {
  results: PluckRollItem[];
  endingMeteorPity: number;
} {
  const { mode, count } = params;
  let meteorPity = Math.max(
    0,
    Math.min(METEOR_HARD_PITY - 1, Math.trunc(params.startingMeteorPity)),
  );
  const ownedTracker = new Set<AstralPetId>(params.currentlyOwnedIds);
  const dupeEssence = DUPLICATE_ESSENCE_BY_MODE[mode];
  const results: PluckRollItem[] = [];

  for (let i = 0; i < count; i += 1) {
    let rarity: PetRarity;
    let isPityTriggered = false;

    if (mode === "meteor") {
      const nextPity = meteorPity + 1;
      if (nextPity >= METEOR_HARD_PITY) {
        rarity = "legendary";
        isPityTriggered = true;
        meteorPity = 0;
      } else {
        rarity = sampleWeightedRarityCsprng("meteor");
        meteorPity = rarity === "legendary" ? 0 : nextPity;
      }
    } else {
      rarity = sampleWeightedRarityCsprng("standard");
    }

    const pool = ASTRAL_PETS_BY_RARITY[rarity];
    const picked = pool[randomInt(0, pool.length)] ?? ASTRAL_PET_BY_ID.moon_fox;
    const isNew = !ownedTracker.has(picked.id);
    if (isNew) {
      ownedTracker.add(picked.id);
    }

    results.push({
      petId: picked.id,
      rarity: picked.rarity,
      isNew,
      essenceGained: isNew ? 0 : dupeEssence,
      isPityTriggered,
    });
  }

  return {
    results,
    endingMeteorPity: meteorPity,
  };
}

export async function loadPublicEquippedPetForUser(params: {
  db: Db;
  guildId: string;
  userId: string;
}): Promise<PublicEquippedPetBadge | null> {
  if (!isValidSnowflake(params.userId)) return null;
  const doc = await findAstralUserDoc(params.db, params.guildId, params.userId);
  if (!doc || !isAstralPetId(doc.equipped_pet_id)) return null;
  const inst = doc.pets?.[doc.equipped_pet_id];
  if (!inst) return null;
  return buildPublicEquippedPetBadge({
    petId: doc.equipped_pet_id,
    level: Number(inst.level ?? 1),
    nickname: typeof inst.nickname === "string" ? inst.nickname : null,
  });
}

export async function loadPublicEquippedPetsMap(params: {
  db: Db;
  guildId: string;
  userIds: ReadonlyArray<string>;
}): Promise<Record<string, PublicEquippedPetBadge>> {
  const validIds = Array.from(
    new Set(params.userIds.filter((uid) => isValidSnowflake(uid))),
  );
  if (validIds.length === 0) return {};

  const guildLong = snowflakeToLong(params.guildId);
  const userCandidates: Array<string | Long> = [];
  for (const uid of validIds) {
    userCandidates.push(uid, snowflakeToLong(uid));
  }

  const docs = await params.db
    .collection<AstralPetsUserDoc>("moonys_astral_pets")
    .find(
      {
        guild_id: { $in: [params.guildId, guildLong] },
        user_id: { $in: userCandidates },
        equipped_pet_id: { $ne: null },
      },
      {
        projection: {
          user_id: 1,
          equipped_pet_id: 1,
          pets: 1,
        },
      },
    )
    .toArray()
    .catch(() => []);

  const out: Record<string, PublicEquippedPetBadge> = {};
  for (const doc of docs) {
    const uid = longToString(doc.user_id);
    if (!uid || !isAstralPetId(doc.equipped_pet_id)) continue;
    const inst = doc.pets?.[doc.equipped_pet_id];
    if (!inst) continue;
    out[uid] = buildPublicEquippedPetBadge({
      petId: doc.equipped_pet_id,
      level: Number(inst.level ?? 1),
      nickname: typeof inst.nickname === "string" ? inst.nickname : null,
    });
  }
  return out;
}

export async function attachEquippedPetsToLeaderboard<
  T extends {
    guildId: string;
    mooncoin?: ReadonlyArray<{ userId: string }>;
    ownerEntries?: ReadonlyArray<{ userId: string }>;
    level?: ReadonlyArray<{ userId: string }>;
    winter?: ReadonlyArray<{ userId: string }>;
    uno?: ReadonlyArray<{ userId: string }>;
    chess?: ReadonlyArray<{ userId: string }>;
    strategy?: ReadonlyArray<{ userId: string }>;
    puzzle2048?: ReadonlyArray<{ userId: string }>;
    couples?: ReadonlyArray<{
      partner1: { userId: string };
      partner2: { userId: string };
    }>;
  },
>(payload: T): Promise<T & { equippedPets: Record<string, PublicEquippedPetBadge> }> {
  try {
    const ids: string[] = [];
    const pushList = (rows?: ReadonlyArray<{ userId: string }>) => {
      if (!rows) return;
      for (const r of rows) {
        if (r?.userId) ids.push(r.userId);
      }
    };
    pushList(payload.mooncoin);
    pushList(payload.ownerEntries);
    pushList(payload.level);
    pushList(payload.winter);
    pushList(payload.uno);
    pushList(payload.chess);
    pushList(payload.strategy);
    pushList(payload.puzzle2048);
    if (payload.couples) {
      for (const c of payload.couples) {
        if (c.partner1?.userId) ids.push(c.partner1.userId);
        if (c.partner2?.userId) ids.push(c.partner2.userId);
      }
    }

    const db = await moonysDb();
    const equippedPets = await loadPublicEquippedPetsMap({
      db,
      guildId: payload.guildId,
      userIds: ids,
    });
    return { ...payload, equippedPets };
  } catch {
    return { ...payload, equippedPets: {} };
  }
}
