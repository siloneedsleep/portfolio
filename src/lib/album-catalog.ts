export type CardRarity = "common" | "rare" | "epic" | "legendary";
export type PackKind = "moonlight" | "starlight_vip";
export type CardEmblemKind =
  | "moon"
  | "snowflake"
  | "crown"
  | "fox"
  | "dragon"
  | "star"
  | "crystal"
  | "lantern";

export interface AlbumCardDefinition {
  id: string;
  number: number; // 1..24
  name: string;
  rarity: CardRarity;
  emblem: CardEmblemKind;
  primaryHex: string;
  secondaryHex: string;
  lore: string;
  powerScore: number;
}

export interface RarityMeta {
  key: CardRarity;
  label: string;
  dropStandardPct: number;
  dropVipPct: number;
  borderHex: string;
  badgeBgRgba: string;
  textHex: string;
  craftNextRarity: CardRarity | null;
  craftFeeMoonCoin: number | null;
}

export const RARITY_META: Record<CardRarity, RarityMeta> = {
  common: {
    key: "common",
    label: "Thường",
    dropStandardPct: 62,
    dropVipPct: 45,
    borderHex: "#94A3B8",
    badgeBgRgba: "rgba(148, 163, 184, 0.20)",
    textHex: "#E2E8F0",
    craftNextRarity: "rare",
    craftFeeMoonCoin: 250_000,
  },
  rare: {
    key: "rare",
    label: "Hiếm",
    dropStandardPct: 26,
    dropVipPct: 33,
    borderHex: "#38BDF8",
    badgeBgRgba: "rgba(56, 189, 248, 0.22)",
    textHex: "#BAE6FD",
    craftNextRarity: "epic",
    craftFeeMoonCoin: 1_000_000,
  },
  epic: {
    key: "epic",
    label: "Sử Thi",
    dropStandardPct: 10,
    dropVipPct: 17,
    borderHex: "#C084FC",
    badgeBgRgba: "rgba(192, 132, 252, 0.24)",
    textHex: "#F3E8FF",
    craftNextRarity: "legendary",
    craftFeeMoonCoin: 5_000_000,
  },
  legendary: {
    key: "legendary",
    label: "Huyền Thoại",
    dropStandardPct: 2,
    dropVipPct: 5,
    borderHex: "#FACC15",
    badgeBgRgba: "rgba(250, 204, 21, 0.26)",
    textHex: "#FEF08A",
    craftNextRarity: null,
    craftFeeMoonCoin: null,
  },
};

export interface BoosterPackDefinition {
  kind: PackKind;
  name: string;
  subtitle: string;
  cardCount: number;
  cost: number;
  accentHex: string;
  secondaryHex: string;
  guaranteedMinRarity: CardRarity;
  weightsBps: Record<CardRarity, number>; // sums to 10_000
}

export const BOOSTER_PACKS: Record<PackKind, BoosterPackDefinition> = {
  moonlight: {
    kind: "moonlight",
    name: "Gói Ánh Trăng",
    subtitle: "3 lá ngẫu nhiên · Chuẩn sưu tầm",
    cardCount: 3,
    cost: 1_000_000,
    accentHex: "#38BDF8",
    secondaryHex: "#818CF8",
    guaranteedMinRarity: "common",
    weightsBps: {
      common: 6200,
      rare: 2600,
      epic: 1000,
      legendary: 200,
    },
  },
  starlight_vip: {
    kind: "starlight_vip",
    name: "Gói Tinh Tú VIP",
    subtitle: "5 lá/gói · Bảo đảm >= 1 Hiếm · 5% Huyền Thoại",
    cardCount: 5,
    cost: 5_000_000,
    accentHex: "#FACC15",
    secondaryHex: "#EC4899",
    guaranteedMinRarity: "rare",
    weightsBps: {
      common: 4500,
      rare: 3300,
      epic: 1700,
      legendary: 500,
    },
  },
};

export const ALBUM_CARDS: AlbumCardDefinition[] = [
  // ==================== 10 THƯỜNG (COMMON) ====================
  {
    id: "c01_moon_dew",
    number: 1,
    name: "Giọt Sương Trăng Non",
    rarity: "common",
    emblem: "moon",
    primaryHex: "#94A3B8",
    secondaryHex: "#64748B",
    lore: "Hạt sương đầu đêm đọng trên mái hiên thung lũng Moonys.",
    powerScore: 110,
  },
  {
    id: "c02_snow_lantern",
    number: 2,
    name: "Đèn Lồng Tuyết Đầu Mùa",
    rarity: "common",
    emblem: "lantern",
    primaryHex: "#CBD5E1",
    secondaryHex: "#64748B",
    lore: "Ánh lửa ấm áp dẫn lối lữ khách qua con hẻm phủ tuyết trắng.",
    powerScore: 115,
  },
  {
    id: "c03_silver_feather",
    number: 3,
    name: "Lông Vũ Cú Đêm",
    rarity: "common",
    emblem: "star",
    primaryHex: "#A1A1AA",
    secondaryHex: "#52525B",
    lore: "Chiếc lông bạc rơi nhẹ không một tiếng động giữa rừng thông.",
    powerScore: 120,
  },
  {
    id: "c04_star_compass",
    number: 4,
    name: "La Bàn Tinh Vân",
    rarity: "common",
    emblem: "crystal",
    primaryHex: "#93C5FD",
    secondaryHex: "#475569",
    lore: "Kim chỉ nam luôn hướng về phía trăng tròn rực rỡ nhất.",
    powerScore: 125,
  },
  {
    id: "c05_pine_bell",
    number: 5,
    name: "Chuông Thông Đêm Đông",
    rarity: "common",
    emblem: "snowflake",
    primaryHex: "#A5B4FC",
    secondaryHex: "#475569",
    lore: "Tiếng ngân trong trẻo báo hiệu mùa lễ hội Noel đã gõ cửa.",
    powerScore: 130,
  },
  {
    id: "c06_frost_crystal",
    number: 6,
    name: "Tinh Thể Sương Giá",
    rarity: "common",
    emblem: "snowflake",
    primaryHex: "#BAE6FD",
    secondaryHex: "#64748B",
    lore: "Mảnh băng sáu cạnh kết tinh từ làn gió bắc lạnh giá.",
    powerScore: 135,
  },
  {
    id: "c07_night_tea",
    number: 7,
    name: "Trà Hoa Cúc Ánh Trăng",
    rarity: "common",
    emblem: "lantern",
    primaryHex: "#D8B4FE",
    secondaryHex: "#64748B",
    lore: "Tách trà thơm dịu xua tan mỏi mệt sau ngày dài làm việc.",
    powerScore: 140,
  },
  {
    id: "c08_lunar_coin",
    number: 8,
    name: "Đồng Xu Cổ Nguyệt",
    rarity: "common",
    emblem: "moon",
    primaryHex: "#E2E8F0",
    secondaryHex: "#64748B",
    lore: "Đồng MoonCoin đầu tiên được đúc dưới chân tháp đồng hồ.",
    powerScore: 145,
  },
  {
    id: "c09_cloud_rabbit",
    number: 9,
    name: "Thỏ Mây Ngủ Gật",
    rarity: "common",
    emblem: "fox",
    primaryHex: "#DDD6FE",
    secondaryHex: "#64748B",
    lore: "Chú thỏ nhỏ cuộn tròn trên đám mây bồng bềnh trôi ngang trời.",
    powerScore: 150,
  },
  {
    id: "c10_whisper_wind",
    number: 10,
    name: "Gió Đêm Thì Thầm",
    rarity: "common",
    emblem: "star",
    primaryHex: "#C7D2FE",
    secondaryHex: "#475569",
    lore: "Khúc hát ru êm đềm vang vọng qua những khung cửa sổ sáng đèn.",
    powerScore: 155,
  },

  // ==================== 7 HIẾM (RARE) ====================
  {
    id: "r01_sapphire_owl",
    number: 11,
    name: "Cú Lam Canh Gác",
    rarity: "rare",
    emblem: "star",
    primaryHex: "#38BDF8",
    secondaryHex: "#0284C7",
    lore: "Đôi mắt ngọc bích thấu suốt mọi bí mật ẩn giấu trong màn đêm.",
    powerScore: 280,
  },
  {
    id: "r02_aurora_harp",
    number: 12,
    name: "Đàn Hạc Cực Quang",
    rarity: "rare",
    emblem: "crystal",
    primaryHex: "#22D3EE",
    secondaryHex: "#2563EB",
    lore: "Mỗi sợi dây đàn là một dải cực quang xanh biếc dệt từ ánh sao.",
    powerScore: 295,
  },
  {
    id: "r03_ice_lotus",
    number: 13,
    name: "Hoa Sen Băng Tuyết",
    rarity: "rare",
    emblem: "snowflake",
    primaryHex: "#67E8F9",
    secondaryHex: "#0EA5E9",
    lore: "Đóa sen vĩnh cửu nở rộ ngay giữa hồ băng âm bốn mươi độ.",
    powerScore: 310,
  },
  {
    id: "r04_comet_rider",
    number: 14,
    name: "Kỵ Sĩ Sao Chổi",
    rarity: "rare",
    emblem: "star",
    primaryHex: "#38BDF8",
    secondaryHex: "#6366F1",
    lore: "Lướt qua bầu trời tháng Chạp với vệt đuôi sáng rực ngàn dặm.",
    powerScore: 325,
  },
  {
    id: "r05_mirror_lake",
    number: 15,
    name: "Hồ Gương Phản Nguyệt",
    rarity: "rare",
    emblem: "moon",
    primaryHex: "#06B6D4",
    secondaryHex: "#3B82F6",
    lore: "Mặt nước phẳng lặng nhân đôi vẻ đẹp huyền hoặc của trăng rằm.",
    powerScore: 340,
  },
  {
    id: "r06_winter_train",
    number: 16,
    name: "Chuyến Tàu Đêm Giáng Sinh",
    rarity: "rare",
    emblem: "lantern",
    primaryHex: "#38BDF8",
    secondaryHex: "#1D4ED8",
    lore: "Con tàu xuyên mây chở đầy quà tặng và ước nguyện cuối năm.",
    powerScore: 355,
  },
  {
    id: "r07_crystal_hourglass",
    number: 17,
    name: "Đồng Hồ Cát Tinh Cầu",
    rarity: "rare",
    emblem: "crystal",
    primaryHex: "#2DD4BF",
    secondaryHex: "#0284C7",
    lore: "Từng hạt bụi sao rơi xuống đánh dấu khoảnh khắc giao mùa.",
    powerScore: 370,
  },

  // ==================== 5 SỬ THI (EPIC) ====================
  {
    id: "e01_nine_tail_spirit",
    number: 18,
    name: "Hồ Ly Ánh Tím",
    rarity: "epic",
    emblem: "fox",
    primaryHex: "#C084FC",
    secondaryHex: "#EC4899",
    lore: "Chín chiếc đuôi lấp lánh sương mù tinh vân mê hoặc lòng người.",
    powerScore: 620,
  },
  {
    id: "e02_eclipse_blade",
    number: 19,
    name: "Nguyệt Thực Thần Kiếm",
    rarity: "epic",
    emblem: "crystal",
    primaryHex: "#A855F7",
    secondaryHex: "#6366F1",
    lore: "Thanh cổ kiếm thức tỉnh mỗi khi bóng tối ôm trọn vầng trăng.",
    powerScore: 650,
  },
  {
    id: "e03_celestial_palace",
    number: 20,
    name: "Cung Điện Ngân Hà",
    rarity: "epic",
    emblem: "crown",
    primaryHex: "#D946EF",
    secondaryHex: "#7C3AED",
    lore: "Tòa thành pha lê lơ lửng giữa biển sao bất tận của Moonys.",
    powerScore: 680,
  },
  {
    id: "e04_frost_wyrm",
    number: 21,
    name: "Băng Long Thức Giấc",
    rarity: "epic",
    emblem: "dragon",
    primaryHex: "#818CF8",
    secondaryHex: "#C084FC",
    lore: "Tiếng gầm vang dội làm rung chuyển cả dãy núi tuyết phương Bắc.",
    powerScore: 710,
  },
  {
    id: "e05_nocturne_symphony",
    number: 22,
    name: "Bản Giao Hưởng Đêm Đông",
    rarity: "epic",
    emblem: "moon",
    primaryHex: "#E879F9",
    secondaryHex: "#9333EA",
    lore: "Giai điệu huyền diệu kết nối trái tim của toàn cõi Moonys.",
    powerScore: 740,
  },

  // ==================== 2 HUYỀN THOẠI (LEGENDARY) ====================
  {
    id: "l01_empress_moonys",
    number: 23,
    name: "Nữ Hoàng Ánh Trăng Moonys",
    rarity: "legendary",
    emblem: "moon",
    primaryHex: "#FACC15",
    secondaryHex: "#EC4899",
    lore: "Chủ nhân tối cao của bầu trời đêm — lá bài quyền năng và hiếm có bậc nhất!",
    powerScore: 1500,
  },
  {
    id: "l02_eternal_winter_crown",
    number: 24,
    name: "Thánh Miện Đêm Đông Vĩnh Hằng",
    rarity: "legendary",
    emblem: "crown",
    primaryHex: "#FDE047",
    secondaryHex: "#F59E0B",
    lore: "Tuyệt tác Huyền Thoại biểu trưng cho bá chủ Mùa 1 Đêm Đông Ánh Trăng!",
    powerScore: 1650,
  },
];

export const ALBUM_CARD_BY_ID: Record<string, AlbumCardDefinition> =
  Object.fromEntries(ALBUM_CARDS.map((c) => [c.id, c]));

export const ALBUM_CARDS_BY_RARITY: Record<
  CardRarity,
  AlbumCardDefinition[]
> = {
  common: ALBUM_CARDS.filter((c) => c.rarity === "common"),
  rare: ALBUM_CARDS.filter((c) => c.rarity === "rare"),
  epic: ALBUM_CARDS.filter((c) => c.rarity === "epic"),
  legendary: ALBUM_CARDS.filter((c) => c.rarity === "legendary"),
};
