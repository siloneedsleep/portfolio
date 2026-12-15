import type { PackKind } from "./album-catalog";

export type PassRewardKind =
  | "mooncoin"
  | "snowflakes"
  | "exp"
  | "album_pack"
  | "album_card"
  | "gacha_ticket"
  | "cosmetic_frame"
  | "cosmetic_title"
  | "cosmetic_badge";

export interface PassRewardItem {
  kind: PassRewardKind;
  label: string;
  shortLabel: string;
  amount: number;
  packKind?: PackKind;
  cardId?: string;
  gachaTier?: 2 | 3 | 4;
  cosmeticId?: string;
  accentHex: string;
  isGrandPrize?: boolean;
}

export interface SeasonTierDefinition {
  tier: number; // 1..30
  requiredXp: number; // cumulative XP (tier * 1000)
  freeReward: PassRewardItem;
  vipReward: PassRewardItem;
}

export interface SeasonDefinition {
  seasonId: string; // "2026-12"
  seasonNumber: number;
  title: string;
  subtitle: string;
  themeTag: string;
  startsAtIso: string;
  endsAtIso: string;
  maxTier: number;
  xpPerTier: number;
  vipUnlockCost: number;
  tierSkipSingleCost: number;
  tierSkipBundle5Cost: number;
  tiers: SeasonTierDefinition[];
}

function buildSeason202612Tiers(): SeasonTierDefinition[] {
  const tiers: SeasonTierDefinition[] = [];

  for (let t = 1; t <= 30; t += 1) {
    let freeReward: PassRewardItem;
    if (t === 10 || t === 20 || t === 30) {
      freeReward = {
        kind: "album_pack",
        packKind: "moonlight",
        amount: 1,
        label: "1× Gói Thẻ Ánh Trăng",
        shortLabel: "1 Gói Ánh Trăng",
        accentHex: "#38BDF8",
        isGrandPrize: t === 30,
      };
    } else if (t % 3 === 1) {
      const mc = 10_000 + Math.floor((t / 30) * 140_000 / 5_000) * 5_000;
      freeReward = {
        kind: "mooncoin",
        amount: mc,
        label: `+${mc.toLocaleString("vi-VN")} MoonCoin`,
        shortLabel: `${Math.round(mc / 1000)}K MC`,
        accentHex: "#34D399",
      };
    } else if (t % 3 === 2) {
      const snow = 25 + t * 8;
      freeReward = {
        kind: "snowflakes",
        amount: snow,
        label: `+${snow.toLocaleString("vi-VN")} Bông Tuyết`,
        shortLabel: `${snow} Tuyết`,
        accentHex: "#7DD3FC",
      };
    } else {
      const xp = 150 + t * 35;
      freeReward = {
        kind: "exp",
        amount: xp,
        label: `+${xp.toLocaleString("vi-VN")} EXP Hồ Sơ`,
        shortLabel: `${xp} EXP`,
        accentHex: "#C084FC",
      };
    }

    let vipReward: PassRewardItem;
    if (t === 1) {
      vipReward = {
        kind: "cosmetic_frame",
        cosmeticId: "khung_tuyet_anh_trang",
        amount: 1,
        label: "Khung Tuyết Ánh Trăng (VIP)",
        shortLabel: "Khung Tuyết VIP",
        accentHex: "#38BDF8",
        isGrandPrize: true,
      };
    } else if (t === 5 || t === 15 || t === 25) {
      if (t === 25) {
        vipReward = {
          kind: "cosmetic_badge",
          cosmeticId: "huy_hieu_mua_1_noel",
          amount: 1,
          label: "Huy Hiệu Hologram Đêm Đông Mùa 1",
          shortLabel: "Huy Hiệu Mùa 1",
          accentHex: "#F472B6",
          isGrandPrize: true,
        };
      } else {
        vipReward = {
          kind: "album_pack",
          packKind: "starlight_vip",
          amount: 1,
          label: "1× Gói Thẻ Tinh Tú VIP (5 Lá)",
          shortLabel: "1 Gói Tinh Tú VIP",
          accentHex: "#FACC15",
          isGrandPrize: true,
        };
      }
    } else if (t === 10) {
      vipReward = {
        kind: "gacha_ticket",
        gachaTier: 2,
        amount: 2,
        label: "2× Vé Quay Gacha Hũ Bậc 2",
        shortLabel: "2 Vé Gacha B2",
        accentHex: "#A855F7",
      };
    } else if (t === 18) {
      vipReward = {
        kind: "gacha_ticket",
        gachaTier: 3,
        amount: 1,
        label: "1× Vé Quay Gacha Hũ Bậc 3",
        shortLabel: "1 Vé Gacha B3",
        accentHex: "#EC4899",
      };
    } else if (t === 20) {
      vipReward = {
        kind: "cosmetic_title",
        cosmeticId: "ke_gac_dem_thang_12",
        amount: 1,
        label: "Danh Hiệu: ❄️ Kẻ Gác Đêm Tháng 12",
        shortLabel: "❄️ Kẻ Gác Đêm",
        accentHex: "#38BDF8",
        isGrandPrize: true,
      };
    } else if (t === 24) {
      vipReward = {
        kind: "album_pack",
        packKind: "starlight_vip",
        amount: 1,
        label: "1× Gói Thẻ Tinh Tú VIP (5 Lá)",
        shortLabel: "1 Gói Tinh Tú VIP",
        accentHex: "#FACC15",
      };
    } else if (t === 28) {
      vipReward = {
        kind: "gacha_ticket",
        gachaTier: 4,
        amount: 1,
        label: "1× Vé Quay Gacha Hũ Bậc 4",
        shortLabel: "1 Vé Gacha B4",
        accentHex: "#F59E0B",
        isGrandPrize: true,
      };
    } else if (t === 30) {
      vipReward = {
        kind: "album_card",
        cardId: "l02_eternal_winter_crown",
        amount: 1,
        label: "Thẻ Huyền Thoại: Thánh Miện Đêm Đông Vĩnh Hằng",
        shortLabel: "★ Thẻ Huyền Thoại",
        accentHex: "#FACC15",
        isGrandPrize: true,
      };
    } else if (t % 2 === 0) {
      const mc = 80_000 + t * 15_000;
      vipReward = {
        kind: "mooncoin",
        amount: mc,
        label: `+${mc.toLocaleString("vi-VN")} MoonCoin VIP`,
        shortLabel: `${Math.round(mc / 1000)}K MC`,
        accentHex: "#FBBF24",
      };
    } else {
      const snow = 120 + t * 22;
      vipReward = {
        kind: "snowflakes",
        amount: snow,
        label: `+${snow.toLocaleString("vi-VN")} Bông Tuyết VIP`,
        shortLabel: `${snow} Tuyết`,
        accentHex: "#38BDF8",
      };
    }

    tiers.push({
      tier: t,
      requiredXp: t * 1_000,
      freeReward,
      vipReward,
    });
  }

  return tiers;
}

export const SEASON_CATALOG: Record<string, SeasonDefinition> = {
  "2026-12": {
    seasonId: "2026-12",
    seasonNumber: 1,
    title: "Mùa 1 — Đêm Đông Ánh Trăng (Tháng 12/2026)",
    subtitle:
      "Tích lũy Pass XP từ Điểm danh, Làm việc, Lên cấp & Bàn chơi Moonys để nhận 30 mốc quà Mùa Đông và Thẻ Huyền Thoại độc quyền.",
    themeTag: "NOEL & WINTER COSMIC",
    startsAtIso: "2026-12-01T00:00:00+07:00",
    endsAtIso: "2026-12-31T23:59:59+07:00",
    maxTier: 30,
    xpPerTier: 1_000,
    vipUnlockCost: 25_000_000,
    tierSkipSingleCost: 2_000_000,
    tierSkipBundle5Cost: 9_500_000,
    tiers: buildSeason202612Tiers(),
  },
};

export function getVietnamYearMonth(now: Date = new Date()): string {
  const vnShifted = new Date(now.getTime() + 7 * 3600 * 1000);
  return vnShifted.toISOString().slice(0, 7);
}

export function getActiveSeason(now: Date = new Date()): SeasonDefinition {
  const ym = getVietnamYearMonth(now);
  if (SEASON_CATALOG[ym]) {
    return SEASON_CATALOG[ym];
  }
  const keys = Object.keys(SEASON_CATALOG).sort();
  return SEASON_CATALOG[keys[keys.length - 1]];
}

export interface UserSeasonPublicShowcase {
  seasonId: string;
  isVip: boolean;
  currentTier: number;
  hasLunarFrostFrame: boolean;
  prestigeTitle: string | null;
  hasHologramSeasonBadge: boolean;
}
