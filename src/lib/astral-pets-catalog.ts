export type PetRarity = "common" | "rare" | "epic" | "legendary";

export type AstralPetId =
  | "star_rabbit"
  | "lunar_moth"
  | "cloud_slime"
  | "moon_fox"
  | "astral_owl"
  | "nebula_cat"
  | "frost_bear"
  | "eclipse_wolf"
  | "galaxy_dragon"
  | "celestial_phoenix";

export type EvolutionStageKey = "juvenile" | "mature" | "awakened";

export type PluckMode = "standard" | "meteor";

export interface PetRarityMeta {
  key: PetRarity;
  label: string;
  standardRatePct: number;
  meteorRatePct: number;
  standardWeightBps: number;
  meteorWeightBps: number;
  borderHex: string;
  accentHex: string;
  secondaryHex: string;
  badgeBgRgba: string;
  textHex: string;
  holoVariant: "cosmic" | "royal-gold" | null;
}

export interface EvolutionStageMeta {
  key: EvolutionStageKey;
  stageNumber: 1 | 2 | 3;
  label: string;
  minLevel: number;
  maxLevel: number;
  subtitle: string;
}

export interface PetUpgradeRequirement {
  fromLevel: number;
  toLevel: number;
  requiredEssence: number;
  moonCoinCost: number;
}

export interface AstralPetPassiveSpec {
  shortName: string;
  minPct: number;
  maxPct: number;
  secondaryNote?: string;
  formatAtLevel: (level: number, pct: number) => string;
}

export interface AstralPetDefinition {
  id: AstralPetId;
  order: number;
  name: string;
  title: string;
  rarity: PetRarity;
  artworkUrl?: string;
  primaryHex: string;
  secondaryHex: string;
  constellationTag: string;
  lore: string;
  passive: AstralPetPassiveSpec;
}

export interface PublicEquippedPetBadge {
  petId: AstralPetId;
  name: string;
  nickname: string | null;
  rarity: PetRarity;
  rarityLabel: string;
  level: number;
  stageKey: EvolutionStageKey;
  stageLabel: string;
  primaryHex: string;
  secondaryHex: string;
  passiveSummary: string;
  artworkUrl?: string;
}

export const PET_MAX_LEVEL = 10;
export const METEOR_HARD_PITY = 40;

export const PLUCK_PRICING = {
  standardSingle: 500_000,
  standardFive: 2_400_000,
  meteorSingle: 5_000_000,
  meteorTen: 45_000_000,
  renameSubsequent: 500_000,
  slideConfirmThreshold: 5_000_000,
} as const;

export const DUPLICATE_ESSENCE_BY_MODE: Record<PluckMode, number> = {
  standard: 1,
  meteor: 2,
};

export const PET_RARITY_META: Record<PetRarity, PetRarityMeta> = {
  common: {
    key: "common",
    label: "Thường",
    standardRatePct: 60,
    meteorRatePct: 0,
    standardWeightBps: 6000,
    meteorWeightBps: 0,
    borderHex: "#94A3B8",
    accentHex: "#CBD5E1",
    secondaryHex: "#93C5FD",
    badgeBgRgba: "rgba(148, 163, 184, 0.18)",
    textHex: "#E2E8F0",
    holoVariant: null,
  },
  rare: {
    key: "rare",
    label: "Hiếm",
    standardRatePct: 28,
    meteorRatePct: 72,
    standardWeightBps: 2800,
    meteorWeightBps: 7200,
    borderHex: "#38BDF8",
    accentHex: "#38BDF8",
    secondaryHex: "#60A5FA",
    badgeBgRgba: "rgba(56, 189, 248, 0.20)",
    textHex: "#BAE6FD",
    holoVariant: null,
  },
  epic: {
    key: "epic",
    label: "Sử Thi",
    standardRatePct: 10,
    meteorRatePct: 22,
    standardWeightBps: 1000,
    meteorWeightBps: 2200,
    borderHex: "#B8A9FF",
    accentHex: "#C084FC",
    secondaryHex: "#818CF8",
    badgeBgRgba: "rgba(184, 169, 255, 0.22)",
    textHex: "#EDE9FE",
    holoVariant: "cosmic",
  },
  legendary: {
    key: "legendary",
    label: "Huyền Thoại",
    standardRatePct: 2,
    meteorRatePct: 6,
    standardWeightBps: 200,
    meteorWeightBps: 600,
    borderHex: "#E5C158",
    accentHex: "#E5C158",
    secondaryHex: "#FDE047",
    badgeBgRgba: "rgba(229, 193, 88, 0.24)",
    textHex: "#FEF08A",
    holoVariant: "royal-gold",
  },
};

export const EVOLUTION_STAGES: readonly EvolutionStageMeta[] = [
  {
    key: "juvenile",
    stageNumber: 1,
    label: "Ấu Thể",
    minLevel: 1,
    maxLevel: 3,
    subtitle: "Hào quang sương sao sơ khai",
  },
  {
    key: "mature",
    stageNumber: 2,
    label: "Trưởng Thành",
    minLevel: 4,
    maxLevel: 7,
    subtitle: "Quỹ đạo tinh hoàn kép",
  },
  {
    key: "awakened",
    stageNumber: 3,
    label: "Thức Tỉnh Tinh Tú",
    minLevel: 8,
    maxLevel: 10,
    subtitle: "Vương miện quang phổ cực đại",
  },
] as const;

export const PET_UPGRADE_STEPS: readonly PetUpgradeRequirement[] = [
  { fromLevel: 1, toLevel: 2, requiredEssence: 1, moonCoinCost: 500_000 },
  { fromLevel: 2, toLevel: 3, requiredEssence: 1, moonCoinCost: 1_000_000 },
  { fromLevel: 3, toLevel: 4, requiredEssence: 2, moonCoinCost: 2_000_000 },
  { fromLevel: 4, toLevel: 5, requiredEssence: 2, moonCoinCost: 3_500_000 },
  { fromLevel: 5, toLevel: 6, requiredEssence: 3, moonCoinCost: 6_000_000 },
  { fromLevel: 6, toLevel: 7, requiredEssence: 4, moonCoinCost: 10_000_000 },
  { fromLevel: 7, toLevel: 8, requiredEssence: 5, moonCoinCost: 15_000_000 },
  { fromLevel: 8, toLevel: 9, requiredEssence: 6, moonCoinCost: 22_000_000 },
  { fromLevel: 9, toLevel: 10, requiredEssence: 8, moonCoinCost: 35_000_000 },
] as const;

export function interpolatePassivePercent(
  minPct: number,
  maxPct: number,
  level: number,
): number {
  const clamped = Math.max(1, Math.min(PET_MAX_LEVEL, Math.trunc(level)));
  const ratio = (clamped - 1) / (PET_MAX_LEVEL - 1);
  return Number((minPct + (maxPct - minPct) * ratio).toFixed(1));
}

function fmtPct(val: number): string {
  return Number.isInteger(val) ? `${val}%` : `${val.toFixed(1)}%`;
}

export const ASTRAL_PETS_CATALOG: readonly AstralPetDefinition[] = [
  {
    id: "star_rabbit",
    order: 1,
    name: "Thỏ Bụi Sao",
    title: "Sứ Giả Ngân Trần",
    rarity: "common",
    primaryHex: "#CBD5E1",
    secondaryHex: "#93C5FD",
    constellationTag: "Vành Đai Bạc",
    lore: "Sinh ra từ những hạt bụi sao đọng trên thềm cung trăng, đôi tai nhạy bén của nó cộng hưởng với từng nhịp trò chuyện sôi nổi.",
    passive: {
      shortName: "Tăng Chat XP",
      minPct: 4,
      maxPct: 16,
      formatAtLevel: (_lvl, pct) => `+${fmtPct(pct)} Chat XP khi trò chuyện`,
    },
  },
  {
    id: "lunar_moth",
    order: 2,
    name: "Ngài Ánh Trăng",
    title: "Đôi Cánh Tĩnh Dạ",
    rarity: "common",
    primaryHex: "#E2E8F0",
    secondaryHex: "#A5B4FC",
    constellationTag: "Sương Đêm",
    lore: "Lướt nhẹ qua các kênh đàm thoại khuya, đôi cánh phủ phấn lân tinh giúp tích tụ kinh nghiệm giọng nói bền bỉ suốt đêm.",
    passive: {
      shortName: "Tăng Voice XP",
      minPct: 4,
      maxPct: 16,
      formatAtLevel: (_lvl, pct) => `+${fmtPct(pct)} Voice XP trong kênh thoại`,
    },
  },
  {
    id: "cloud_slime",
    order: 3,
    name: "Slime Mây Đêm",
    title: "Giọt Sương Thiên Hà",
    rarity: "common",
    primaryHex: "#BAE6FD",
    secondaryHex: "#CBD5E1",
    constellationTag: "Tinh Vân Mềm",
    lore: "Một sinh linh dẻo dai ngưng tụ từ mây đêm lạnh giá, luôn lặng lẽ gom nhặt những đồng xu lẻ rơi vãi sau mỗi ca làm việc.",
    passive: {
      shortName: "Thưởng /work MoonCoin",
      minPct: 3,
      maxPct: 12,
      secondaryNote: "Giới hạn tối đa +2.500 MC/lượt",
      formatAtLevel: (_lvl, pct) =>
        `+${fmtPct(pct)} MoonCoin từ /work (tối đa +2.500 MC/lượt)`,
    },
  },
  {
    id: "moon_fox",
    order: 4,
    name: "Hồ Ly Ánh Trăng",
    title: "Linh Hồ Cửu Tinh",
    rarity: "rare",
    primaryHex: "#38BDF8",
    secondaryHex: "#818CF8",
    constellationTag: "Hồ Ly Tinh Tú",
    lore: "Chiếc đuôi ánh lam dẫn lối qua màn đêm huyền hoặc, khuếch đại toàn bộ dòng chảy kinh nghiệm từ cả văn bản lẫn đàm thoại.",
    passive: {
      shortName: "Tăng tổng Chat & Voice XP",
      minPct: 5,
      maxPct: 30,
      formatAtLevel: (_lvl, pct) =>
        `+${fmtPct(pct)} tổng Chat & Voice XP toàn máy chủ`,
    },
  },
  {
    id: "astral_owl",
    order: 5,
    name: "Cú Mèo Tinh Tú",
    title: "Học Giả Canh Khuya",
    rarity: "rare",
    primaryHex: "#22D3EE",
    secondaryHex: "#3B82F6",
    constellationTag: "Tháp Quan Tinh",
    lore: "Đôi mắt sapphire thấu thị vận hội trong đêm tối, mang lại lộc lá ổn định mỗi lần điểm danh và hoàn thành ca làm.",
    passive: {
      shortName: "Thưởng /daily & /work",
      minPct: 5,
      maxPct: 25,
      secondaryNote: "Giới hạn tối đa +8.000 MC/lượt",
      formatAtLevel: (_lvl, pct) =>
        `+${fmtPct(pct)} MoonCoin /daily & /work (tối đa +8.000 MC/lượt)`,
    },
  },
  {
    id: "nebula_cat",
    order: 6,
    name: "Mèo Ngân Hà",
    title: "Thương Nhân Tinh Vân",
    rarity: "rare",
    primaryHex: "#60A5FA",
    secondaryHex: "#A78BFA",
    constellationTag: "Chợ Sao Đêm",
    lore: "Bước chân êm ái lướt qua các bàn đấu và quầy thẻ cổ, khéo léo thương lượng giảm nhẹ chi phí chế tác và phí sàn PvP.",
    passive: {
      shortName: "Giảm phí ghép thẻ & phí sàn PvP",
      minPct: 5,
      maxPct: 15,
      formatAtLevel: (_lvl, pct) =>
        `-${fmtPct(pct)} phí MoonCoin ghép thẻ Sổ Thẻ Bài & phí sàn PvP`,
    },
  },
  {
    id: "frost_bear",
    order: 7,
    name: "Gấu Bắc Cực Hộ Mệnh",
    title: "Khiên Băng Vĩnh Cửu",
    rarity: "epic",
    primaryHex: "#B8A9FF",
    secondaryHex: "#38BDF8",
    constellationTag: "Thành Trì Băng Giá",
    lore: "Khoác lớp giáp băng tinh phản chiếu ánh cực quang, trấn giữ hầu bao chủ nhân khỏi kẻ trộm và bảo vệ ngọn lửa điểm danh.",
    passive: {
      shortName: "Kháng /rob & Cứu Daily Streak",
      minPct: 10,
      maxPct: 35,
      secondaryNote: "Mở khóa tự cứu chuỗi Daily Streak 1 lần/tháng từ Lv 4+",
      formatAtLevel: (lvl, pct) =>
        lvl >= 4
          ? `-${fmtPct(pct)} tỉ lệ bị /rob thành công · Tự cứu chuỗi Daily Streak 1 lần/tháng`
          : `-${fmtPct(pct)} tỉ lệ bị /rob thành công (Lv 4+ mở tự cứu Daily Streak 1 lần/tháng)`,
    },
  },
  {
    id: "eclipse_wolf",
    order: 8,
    name: "Sói Nhật Thực",
    title: "Chiến Thần Bóng Nguyệt",
    rarity: "epic",
    primaryHex: "#C084FC",
    secondaryHex: "#F472B6",
    constellationTag: "Nguyệt Thực",
    lore: "Tiếng hú vang vọng giữa khoảnh khắc giao thoa nhật nguyệt, khơi dậy bản năng chiến thắng trên mọi bàn cờ và sảnh đấu PvP.",
    passive: {
      shortName: "Thưởng XP thắng PvP Game Hub",
      minPct: 8,
      maxPct: 35,
      formatAtLevel: (_lvl, pct) =>
        `+${fmtPct(pct)} thưởng XP khi thắng ván PvP trên Game Hub`,
    },
  },
  {
    id: "galaxy_dragon",
    order: 9,
    name: "Rồng Ngân Hà",
    title: "Chúa Tể Tuyệt Đỉnh Tinh Hà",
    rarity: "legendary",
    primaryHex: "#E5C158",
    secondaryHex: "#B8A9FF",
    constellationTag: "Long Mạch Vũ Trụ",
    lore: "Thân mình uốn lượn qua hàng vạn năm ánh sáng, hơi thở tinh hà rót thẳng năng lượng vào tiến trình Season Pass và tỏa hào quang hoàng kim.",
    passive: {
      shortName: "Tăng Season Pass XP & Hào quang vàng",
      minPct: 10,
      maxPct: 40,
      secondaryNote: "Hào quang vàng kim hiển thị cạnh tên Hồ sơ & BXH",
      formatAtLevel: (_lvl, pct) =>
        `+${fmtPct(pct)} Season Pass XP mỗi ngày · Hào quang vàng cạnh tên`,
    },
  },
  {
    id: "celestial_phoenix",
    order: 10,
    name: "Phượng Hoàng Tinh Tú",
    title: "Đôi Cánh Tái Sinh Bất Diệt",
    rarity: "legendary",
    primaryHex: "#FACC15",
    secondaryHex: "#FB923C",
    constellationTag: "Thiên Hỏa Vĩnh Hằng",
    lore: "Tái sinh từ tro tàn của một siêu tân tinh cổ đại, ngọn lửa ấm áp rút ngắn thời gian hồi sức và giữ cho chuỗi ngày điểm danh không bao giờ lụi tắt.",
    passive: {
      shortName: "Tổng XP, Giảm hồi /work & Cứu Streak",
      minPct: 8,
      maxPct: 30,
      secondaryNote: "Giảm 15% hồi chiêu /work · Tự cứu Daily Streak 1 lần/tháng",
      formatAtLevel: (_lvl, pct) =>
        `+${fmtPct(pct)} tổng XP · Giảm 15% thời gian chờ /work · Cứu Daily Streak 1 lần/tháng`,
    },
  },
] as const;

export const ASTRAL_PET_BY_ID: Record<AstralPetId, AstralPetDefinition> =
  ASTRAL_PETS_CATALOG.reduce(
    (acc, pet) => {
      acc[pet.id] = pet;
      return acc;
    },
    {} as Record<AstralPetId, AstralPetDefinition>,
  );

export const ASTRAL_PETS_BY_RARITY: Record<PetRarity, AstralPetDefinition[]> = {
  common: ASTRAL_PETS_CATALOG.filter((p) => p.rarity === "common"),
  rare: ASTRAL_PETS_CATALOG.filter((p) => p.rarity === "rare"),
  epic: ASTRAL_PETS_CATALOG.filter((p) => p.rarity === "epic"),
  legendary: ASTRAL_PETS_CATALOG.filter((p) => p.rarity === "legendary"),
};

export function isAstralPetId(value: unknown): value is AstralPetId {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(ASTRAL_PET_BY_ID, value)
  );
}

export function getEvolutionStageForLevel(level: number): EvolutionStageMeta {
  const clamped = Math.max(1, Math.min(PET_MAX_LEVEL, Math.trunc(level)));
  if (clamped >= 8) return EVOLUTION_STAGES[2];
  if (clamped >= 4) return EVOLUTION_STAGES[1];
  return EVOLUTION_STAGES[0];
}

export function getUpgradeRequirementForLevel(
  currentLevel: number,
): PetUpgradeRequirement | null {
  const lvl = Math.trunc(currentLevel);
  if (lvl < 1 || lvl >= PET_MAX_LEVEL) return null;
  return PET_UPGRADE_STEPS[lvl - 1] ?? null;
}

export function getPetPassiveSummary(
  petId: AstralPetId,
  level: number,
): string {
  const def = ASTRAL_PET_BY_ID[petId];
  const pct = interpolatePassivePercent(
    def.passive.minPct,
    def.passive.maxPct,
    level,
  );
  return def.passive.formatAtLevel(
    Math.max(1, Math.min(PET_MAX_LEVEL, Math.trunc(level))),
    pct,
  );
}

export function getVietnamDateKey(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((p) => p.type === "year")?.value ?? "2026";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function buildPublicEquippedPetBadge(params: {
  petId: AstralPetId;
  level: number;
  nickname: string | null;
}): PublicEquippedPetBadge {
  const def = ASTRAL_PET_BY_ID[params.petId];
  const rarityMeta = PET_RARITY_META[def.rarity];
  const clampedLevel = Math.max(
    1,
    Math.min(PET_MAX_LEVEL, Math.trunc(params.level || 1)),
  );
  const stage = getEvolutionStageForLevel(clampedLevel);
  return {
    petId: def.id,
    name: def.name.trim(),
    nickname: params.nickname ? params.nickname.trim() : null,
    rarity: def.rarity,
    rarityLabel: rarityMeta.label,
    level: clampedLevel,
    stageKey: stage.key,
    stageLabel: stage.label,
    primaryHex: def.primaryHex,
    secondaryHex: def.secondaryHex,
    passiveSummary: getPetPassiveSummary(def.id, clampedLevel),
    artworkUrl: def.artworkUrl,
  };
}
