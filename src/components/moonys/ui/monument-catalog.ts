export type MonumentZoneKey = "outer_ring" | "inner_ring" | "crown_core";
export type MonumentAccentKey =
  | "violet"
  | "cyan"
  | "gold"
  | "rose"
  | "emerald";

export interface MonumentZoneMeta {
  key: MonumentZoneKey;
  label: string;
  basePrice: number;
  borderRgba: string;
}

export const MONUMENT_ZONES: Record<MonumentZoneKey, MonumentZoneMeta> = {
  outer_ring: {
    key: "outer_ring",
    label: "Vùng Viền Ngoài",
    basePrice: 2_000_000,
    borderRgba: "rgba(192, 132, 252, 0.25)",
  },
  inner_ring: {
    key: "inner_ring",
    label: "Vùng Vòng Trong",
    basePrice: 5_000_000,
    borderRgba: "rgba(56, 189, 248, 0.36)",
  },
  crown_core: {
    key: "crown_core",
    label: "Tâm Vương Miện 2×2",
    basePrice: 15_000_000,
    borderRgba: "rgba(250, 204, 21, 0.72)",
  },
};

export const MONUMENT_ACCENTS: Record<
  MonumentAccentKey,
  {
    key: MonumentAccentKey;
    label: string;
    hex: string;
    bgRgba: string;
    glowRgba: string;
  }
> = {
  violet: {
    key: "violet",
    label: "Tím",
    hex: "#C084FC",
    bgRgba: "rgba(168, 85, 247, 0.28)",
    glowRgba: "rgba(192, 132, 252, 0.55)",
  },
  cyan: {
    key: "cyan",
    label: "Cyan",
    hex: "#38BDF8",
    bgRgba: "rgba(14, 165, 233, 0.26)",
    glowRgba: "rgba(56, 189, 248, 0.55)",
  },
  gold: {
    key: "gold",
    label: "Vàng",
    hex: "#FACC15",
    bgRgba: "rgba(245, 158, 11, 0.28)",
    glowRgba: "rgba(250, 204, 21, 0.6)",
  },
  rose: {
    key: "rose",
    label: "Hồng",
    hex: "#F472B6",
    bgRgba: "rgba(236, 72, 153, 0.26)",
    glowRgba: "rgba(244, 114, 182, 0.55)",
  },
  emerald: {
    key: "emerald",
    label: "Ngọc",
    hex: "#34D399",
    bgRgba: "rgba(16, 185, 129, 0.26)",
    glowRgba: "rgba(52, 211, 153, 0.55)",
  },
};

/**
 * Resolves exact zone for a 10x10 coordinate (row 0..9, col 0..9):
 * - Center 2x2 (row 4..5 & col 4..5) = 4 Crown Core tiles (15M base)
 * - Inner Ring (row 2..7 & col 2..7 excluding center 2x2) = 32 Inner Ring tiles (5M base)
 * - Outer 2 Rings (row 0..1 or 8..9, or col 0..1 or 8..9) = 64 Outer Ring tiles (2M base)
 */
export function getMonumentTileZone(row: number, col: number): MonumentZoneKey {
  if (row >= 4 && row <= 5 && col >= 4 && col <= 5) {
    return "crown_core";
  }
  if (row >= 2 && row <= 7 && col >= 2 && col <= 7) {
    return "inner_ring";
  }
  return "outer_ring";
}

export function formatTileId(row: number, col: number): string {
  return `r${row}_c${col}`;
}

export function parseTileId(
  tileId: string,
): { row: number; col: number } | null {
  const m = /^r([0-9])_c([0-9])$/.exec(String(tileId || "").trim());
  if (!m) return null;
  return { row: Number(m[1]), col: Number(m[2]) };
}

export function computeNextTakeoverPrice(
  currentPrice: number,
  isOwned: boolean,
  basePrice: number,
): number {
  if (!isOwned) return basePrice;
  return Math.ceil(Math.max(basePrice, currentPrice) * 1.5);
}

export interface MonumentTileView {
  tileId: string;
  row: number;
  col: number;
  coordLabel: string;
  zone: MonumentZoneKey;
  zoneLabel: string;
  basePrice: number;
  currentPrice: number;
  actionCost: number;
  version: number;
  ownerId: string | null;
  ownerName: string | null;
  ownerAvatarUrl: string | null;
  accentColor: MonumentAccentKey;
  quote: string | null;
  takeoverCount: number;
  updatedAt: string | null;
}
