import {
  computeNextTakeoverPrice,
  formatTileId,
  getMonumentTileZone,
  MONUMENT_ZONES,
  type MonumentAccentKey,
  type MonumentTileView,
} from "@/src/components/moonys/ui/monument-catalog";

export type MonumentTileDoc = {
  _id: string;
  guild_id_str: string;
  tile_id: string;
  row: number;
  col: number;
  version: number;
  price: number;
  owner_id_str: string;
  display_name: string;
  avatar_url: string;
  accent_color: MonumentAccentKey;
  quote: string;
  takeover_count: number;
  total_spent_on_tile: number;
  total_burned_on_tile: number;
  updated_at: Date;
};

function sanitizeAccent(raw: unknown): MonumentAccentKey {
  if (
    raw === "violet" ||
    raw === "cyan" ||
    raw === "gold" ||
    raw === "rose" ||
    raw === "emerald"
  ) {
    return raw;
  }
  return "violet";
}

export function buildFullMonumentWall(docs: MonumentTileDoc[]): {
  tiles: MonumentTileView[];
  claimedCount: number;
  totalEngravedMoonCoin: number;
  totalBurnedMoonCoin: number;
} {
  const byId = new Map<string, MonumentTileDoc>();
  let totalEngravedMoonCoin = 0;
  let totalBurnedMoonCoin = 0;

  for (const d of docs) {
    byId.set(d.tile_id, d);
    totalEngravedMoonCoin += Math.max(
      0,
      Math.trunc(Number(d.total_spent_on_tile ?? d.price ?? 0)),
    );
    totalBurnedMoonCoin += Math.max(
      0,
      Math.trunc(Number(d.total_burned_on_tile ?? d.price ?? 0)),
    );
  }

  const tiles: MonumentTileView[] = [];
  let claimedCount = 0;

  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const tileId = formatTileId(row, col);
      const zone = getMonumentTileZone(row, col);
      const zoneMeta = MONUMENT_ZONES[zone];
      const doc = byId.get(tileId);
      const isOwned = Boolean(doc && doc.owner_id_str);
      if (isOwned) claimedCount += 1;

      const currentPrice = isOwned
        ? Math.max(zoneMeta.basePrice, Math.trunc(Number(doc!.price)))
        : zoneMeta.basePrice;
      const actionCost = computeNextTakeoverPrice(
        currentPrice,
        isOwned,
        zoneMeta.basePrice,
      );

      tiles.push({
        tileId,
        row,
        col,
        coordLabel: `${String.fromCharCode(65 + row)}${col + 1}`,
        zone,
        zoneLabel: zoneMeta.label,
        basePrice: zoneMeta.basePrice,
        currentPrice,
        actionCost,
        version: isOwned ? Math.max(1, Math.trunc(Number(doc!.version || 1))) : 0,
        ownerId: isOwned ? doc!.owner_id_str : null,
        ownerName: isOwned ? doc!.display_name : null,
        ownerAvatarUrl: isOwned ? doc!.avatar_url : null,
        accentColor: isOwned
          ? sanitizeAccent(doc!.accent_color)
          : zone === "crown_core"
            ? "gold"
            : zone === "inner_ring"
              ? "cyan"
              : "violet",
        quote: isOwned ? doc!.quote : null,
        takeoverCount: isOwned
          ? Math.max(0, Math.trunc(Number(doc!.takeover_count ?? 0)))
          : 0,
        updatedAt:
          isOwned && doc!.updated_at instanceof Date
            ? doc!.updated_at.toISOString()
            : null,
      });
    }
  }

  return {
    tiles,
    claimedCount,
    totalEngravedMoonCoin,
    totalBurnedMoonCoin,
  };
}
