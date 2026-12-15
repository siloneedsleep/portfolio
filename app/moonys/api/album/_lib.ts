import { randomInt } from "node:crypto";
import type { Db } from "mongodb";
import {
  ALBUM_CARD_BY_ID,
  ALBUM_CARDS_BY_RARITY,
  type AlbumCardDefinition,
  BOOSTER_PACKS,
  type CardRarity,
  type PackKind,
} from "@/src/lib/album-catalog";

export type AlbumUserDoc = {
  _id: string;
  guild_id: string;
  user_id: string;
  cards?: Record<string, number>;
  pinned_card_ids?: string[];
  free_packs?: Partial<Record<PackKind, number>>;
  packs_opened?: number;
  updated_at?: Date;
};

let albumIndexEnsured = false;

export async function ensureAlbumIndexes(db: Db): Promise<void> {
  if (albumIndexEnsured) return;
  albumIndexEnsured = true;
  await db
    .collection("moonys_album_cards")
    .createIndex({ guild_id: 1, user_id: 1 }, { unique: true })
    .catch(() => undefined);
}

function rollRarityFromWeights(
  weights: Record<CardRarity, number>,
  excludeCommon: boolean,
): CardRarity {
  const entries: Array<[CardRarity, number]> = excludeCommon
    ? [
        ["rare", weights.rare],
        ["epic", weights.epic],
        ["legendary", weights.legendary],
      ]
    : [
        ["common", weights.common],
        ["rare", weights.rare],
        ["epic", weights.epic],
        ["legendary", weights.legendary],
      ];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  const roll = randomInt(0, total);
  let cursor = 0;
  for (const [rarity, w] of entries) {
    cursor += w;
    if (roll < cursor) return rarity;
  }
  return entries[entries.length - 1][0];
}

export function rollSingleRandomCardOfRarity(
  rarity: CardRarity,
): AlbumCardDefinition {
  const pool = ALBUM_CARDS_BY_RARITY[rarity];
  return pool[randomInt(0, pool.length)];
}

export function rollBoosterPackCards(
  packKind: PackKind,
): AlbumCardDefinition[] {
  const pack = BOOSTER_PACKS[packKind];
  const pulled: AlbumCardDefinition[] = [];
  let hasRareOrHigher = false;

  for (let i = 0; i < pack.cardCount; i += 1) {
    const isLastSlot = i === pack.cardCount - 1;
    const forceRarePlus =
      pack.guaranteedMinRarity !== "common" && isLastSlot && !hasRareOrHigher;
    const rarity = rollRarityFromWeights(pack.weightsBps, forceRarePlus);
    if (rarity !== "common") {
      hasRareOrHigher = true;
    }
    pulled.push(rollSingleRandomCardOfRarity(rarity));
  }

  return pulled;
}

export function normalizeAlbumDoc(doc: AlbumUserDoc | null): {
  cards: Record<string, number>;
  pinnedCardIds: string[];
  freePacks: Record<PackKind, number>;
  packsOpened: number;
  uniqueOwnedCount: number;
  totalCardsCount: number;
} {
  const rawCards = doc?.cards ?? {};
  const cards: Record<string, number> = {};
  let uniqueOwnedCount = 0;
  let totalCardsCount = 0;

  for (const [cid, rawQty] of Object.entries(rawCards)) {
    if (!ALBUM_CARD_BY_ID[cid]) continue;
    const qty = Math.max(0, Math.trunc(Number(rawQty || 0)));
    if (qty > 0) {
      cards[cid] = qty;
      uniqueOwnedCount += 1;
      totalCardsCount += qty;
    }
  }

  const pinnedCardIds = Array.isArray(doc?.pinned_card_ids)
    ? Array.from(
        new Set(
          doc!.pinned_card_ids.filter(
            (cid) => typeof cid === "string" && (cards[cid] ?? 0) > 0,
          ),
        ),
      ).slice(0, 3)
    : [];

  const freePacks: Record<PackKind, number> = {
    moonlight: Math.max(
      0,
      Math.trunc(Number(doc?.free_packs?.moonlight ?? 0)),
    ),
    starlight_vip: Math.max(
      0,
      Math.trunc(Number(doc?.free_packs?.starlight_vip ?? 0)),
    ),
  };

  return {
    cards,
    pinnedCardIds,
    freePacks,
    packsOpened: Math.max(0, Math.trunc(Number(doc?.packs_opened ?? 0))),
    uniqueOwnedCount,
    totalCardsCount,
  };
}
