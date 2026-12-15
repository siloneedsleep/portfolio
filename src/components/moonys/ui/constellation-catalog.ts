export type ConstellationId =
  | "lunar_soul"
  | "cosmic_fox"
  | "frost_dragon"
  | "eternal_crown";

export interface ConstellationStarNode {
  index: number; // 0-based
  number: number; // 1-based
  name: string;
  lore: string;
  x: number; // 0..1000 SVG canvas X
  y: number; // 0..600 SVG canvas Y
  cost: number;
  connectFrom?: number; // 0-based index of parent star (default index - 1)
  isApex?: boolean;
}

export interface ConstellationDefinition {
  id: ConstellationId;
  name: string;
  subtitle: string;
  symbol: string;
  badgeLabel: string;
  accentHex: string;
  secondaryHex: string;
  glowRgba: string;
  description: string;
  stars: ConstellationStarNode[];
  totalCost: number;
}

const RAW_CONSTELLATIONS: Array<
  Omit<ConstellationDefinition, "totalCost">
> = [
  {
    id: "lunar_soul",
    name: "Nguyệt Hồn",
    subtitle: "Lunar Soul — 12 Tinh Tú",
    symbol: "🌙",
    badgeLabel: "Tinh Ấn Nguyệt Hồn",
    accentHex: "#C084FC",
    secondaryHex: "#E879F9",
    glowRgba: "rgba(192, 132, 252, 0.65)",
    description:
      "Vòng cung trăng khuyết linh thiêng của vương quốc Moonys — khởi đầu hành trình thắp sáng bầu trời đêm.",
    stars: [
      { index: 0, number: 1, name: "Nguyệt Khởi", lore: "Tia sáng đầu tiên đánh thức màn sương tím nơi thung lũng ánh trăng.", x: 650, y: 110, cost: 500_000 },
      { index: 1, number: 2, name: "Sương Bạc", lore: "Giọt sương kết tinh trên nhành nguyệt quế lúc nửa đêm.", x: 525, y: 105, cost: 900_000 },
      { index: 2, number: 3, name: "Tĩnh Dạ", lore: "Ngôi sao canh giữ giấc mơ yên bình của cư dân Moonys.", x: 405, y: 150, cost: 1_500_000 },
      { index: 3, number: 4, name: "Bạch Ngọc", lore: "Ánh ngọc trong vắt phản chiếu trên mặt hồ tĩnh lặng.", x: 315, y: 235, cost: 2_300_000 },
      { index: 4, number: 5, name: "Lưu Quang", lore: "Dải lụa ánh sáng uốn lượn theo nhịp thủy triều ngân hà.", x: 280, y: 345, cost: 3_400_000 },
      { index: 5, number: 6, name: "Huyền Vũ", lore: "Điệu múa thầm lặng của gió đêm giữa tầng mây cổ đại.", x: 325, y: 450, cost: 4_800_000 },
      { index: 6, number: 7, name: "Thiên Kính", lore: "Tấm gương trời soi thấu tâm hồn thuần khiết.", x: 430, y: 515, cost: 6_500_000 },
      { index: 7, number: 8, name: "Vọng Nguyệt", lore: "Nơi những lời ước nguyện bay thẳng lên cung trăng.", x: 565, y: 520, cost: 8_200_000 },
      { index: 8, number: 9, name: "Ngân Hà", lore: "Nhịp cầu sao nối liền hai bờ ký ức và vĩnh cửu.", x: 680, y: 465, cost: 10_000_000 },
      { index: 9, number: 10, name: "Tịch Quang", lore: "Ánh hào quang trầm mặc tỏa ra từ lõi tinh vân.", x: 555, y: 425, cost: 11_800_000 },
      { index: 10, number: 11, name: "Thần Nguyệt", lore: "Nhịp đập cổ xưa giữ cho vầng trăng không bao giờ tàn phai.", x: 455, y: 330, cost: 13_500_000 },
      { index: 11, number: 12, name: "Nguyệt Tâm Vĩnh Cửu", lore: "Đỉnh cao của chòm Nguyệt Hồn — ban tặng Tinh Ấn Nguyệt Hồn rực sáng trên hồ sơ!", x: 515, y: 215, cost: 16_600_000, isApex: true },
    ],
  },
  {
    id: "cosmic_fox",
    name: "Hồ Ly Tinh Tú",
    subtitle: "Cosmic Fox — 12 Tinh Tú",
    symbol: "🦊",
    badgeLabel: "Tinh Ấn Hồ Ly",
    accentHex: "#F472B6",
    secondaryHex: "#FB7185",
    glowRgba: "rgba(244, 114, 182, 0.65)",
    description:
      "Linh thú Cửu Vĩ lướt qua dải tinh vân hồng ngọc, biểu tượng của trí tuệ sắc sảo và vận may huyền bí.",
    stars: [
      { index: 0, number: 1, name: "Linh Nhãn", lore: "Đôi mắt tinh anh nhìn xuyên qua bức màn ảo ảnh.", x: 220, y: 260, cost: 500_000 },
      { index: 1, number: 2, name: "Song Nhĩ", lore: "Đôi tai nhạy bén lắng nghe tiếng thì thầm của các vì sao.", x: 270, y: 145, cost: 1_000_000 },
      { index: 2, number: 3, name: "Thiên Đỉnh Hồ", lore: "Ấn ký hỏa hồ tỏa sáng giữa trán linh thú.", x: 345, y: 175, cost: 1_700_000 },
      { index: 3, number: 4, name: "Hồng Tâm", lore: "Trái tim nhiệt huyết bùng cháy sắc hồng vũ trụ.", x: 350, y: 295, cost: 2_600_000, connectFrom: 0 },
      { index: 4, number: 5, name: "Phi Bộ", lore: "Bước chân không trọng lực lướt trên bụi sao băng.", x: 310, y: 425, cost: 3_800_000 },
      { index: 5, number: 6, name: "Linh Cốt", lore: "Sống lưng uyển chuyển tích tụ linh khí ngàn năm.", x: 465, y: 280, cost: 5_200_000, connectFrom: 3 },
      { index: 6, number: 7, name: "Vân Túc", lore: "Đạp mây vượt qua chín tầng gió lốc ngân hà.", x: 505, y: 420, cost: 7_000_000 },
      { index: 7, number: 8, name: "Khởi Vĩ", lore: "Gốc đuôi linh quang mở ra chín luồng sáng huyền ảo.", x: 590, y: 310, cost: 9_000_000, connectFrom: 5 },
      { index: 8, number: 9, name: "Lưu Hỏa Vĩ", lore: "Ngọn lửa hồng ngọc uốn lượn theo từng nhịp nhảy.", x: 695, y: 220, cost: 11_000_000 },
      { index: 9, number: 10, name: "Mộng Tinh Vĩ", lore: "Bụi sao rơi xuống từ chóp đuôi hóa thành giấc mộng đẹp.", x: 790, y: 265, cost: 13_000_000 },
      { index: 10, number: 11, name: "Huyền Châu", lore: "Viên ngọc hồ ly lơ lửng giữa vòng xoáy ánh sáng.", x: 750, y: 390, cost: 15_200_000 },
      { index: 11, number: 12, name: "Cửu Vĩ Thiên Hồ", lore: "Chân thân Hồ Ly Tinh Tú thức tỉnh — khắc Tinh Ấn Hồ Ly vĩnh viễn lên danh tính của bạn!", x: 845, y: 155, cost: 17_000_000, connectFrom: 9, isApex: true },
    ],
  },
  {
    id: "frost_dragon",
    name: "Thanh Long Băng Giá",
    subtitle: "Frost Dragon — 14 Tinh Tú",
    symbol: "🐉",
    badgeLabel: "Tinh Ấn Hàn Long",
    accentHex: "#38BDF8",
    secondaryHex: "#2DD4BF",
    glowRgba: "rgba(56, 189, 248, 0.68)",
    description:
      "Thần long băng tuyết cuộn mình qua bầu trời cực quang, mang uy thế trấn áp cả vùng tinh không.",
    stars: [
      { index: 0, number: 1, name: "Long Châu", lore: "Viên ngọc băng vĩnh cửu hội tụ hơi thở cực hàn.", x: 155, y: 210, cost: 500_000 },
      { index: 1, number: 2, name: "Hàn Hàm", lore: "Hàm rồng ngậm sương giá, gầm vang chấn động tầng mây.", x: 245, y: 245, cost: 950_000 },
      { index: 2, number: 3, name: "Long Nhãn", lore: "Ánh nhìn băng lam sắc lạnh soi rọi màn đêm.", x: 260, y: 165, cost: 1_600_000 },
      { index: 3, number: 4, name: "Băng Giác", lore: "Cặp sừng pha lê vươn cao đón lấy tia cực quang.", x: 345, y: 105, cost: 2_500_000 },
      { index: 4, number: 5, name: "Nghịch Lân", lore: "Chiếc vảy ngược bất khả xâm phạm nơi cổ thần long.", x: 365, y: 225, cost: 3_600_000, connectFrom: 2 },
      { index: 5, number: 6, name: "Tiền Trảo", lore: "Móng vuốt sắc bén xé toạc bão tuyết không gian.", x: 330, y: 345, cost: 5_000_000 },
      { index: 6, number: 7, name: "Thiên Khu", lore: "Khúc lượn đầu tiên nâng thân rồng bay lên chín tầng mây.", x: 475, y: 295, cost: 6_600_000, connectFrom: 4 },
      { index: 7, number: 8, name: "Cực Quang Tích", lore: "Sống lưng phản chiếu dải cực quang xanh ngọc bích.", x: 565, y: 185, cost: 8_400_000 },
      { index: 8, number: 9, name: "Băng Vân Phúc", lore: "Khúc cuộn giữa bầu trời tạo nên mưa sao băng mùa đông.", x: 655, y: 255, cost: 10_200_000 },
      { index: 9, number: 10, name: "Hậu Trảo", lore: "Chân sau đạp lên đỉnh núi băng ngàn năm.", x: 625, y: 385, cost: 12_000_000 },
      { index: 10, number: 11, name: "Hàn Phong Khúc", lore: "Luồng gió lạnh xoay chuyển theo nhịp quẫy đuôi.", x: 745, y: 350, cost: 13_800_000, connectFrom: 8 },
      { index: 11, number: 12, name: "Tuyệt Tuyết", lore: "Nơi bông tuyết hóa thành tinh thể kim cương bất diệt.", x: 815, y: 455, cost: 15_500_000 },
      { index: 12, number: 13, name: "Long Vĩ Kiếm", lore: "Đuôi rồng sắc tựa thần kiếm chẻ đôi màn sương.", x: 875, y: 340, cost: 17_000_000 },
      { index: 13, number: 14, name: "Chân Long Cực Hàn", lore: "Thần long xuất thế trọn vẹn — mở khóa Tinh Ấn Hàn Long rực rỡ sắc lam cực quang!", x: 895, y: 195, cost: 18_500_000, isApex: true },
    ],
  },
  {
    id: "eternal_crown",
    name: "Vương Miện Vĩnh Hằng",
    subtitle: "Eternal Crown — 15 Tinh Tú",
    symbol: "👑",
    badgeLabel: "Tinh Ấn Vương Miện",
    accentHex: "#FACC15",
    secondaryHex: "#F59E0B",
    glowRgba: "rgba(250, 204, 21, 0.72)",
    description:
      "Đỉnh cao danh vọng tối thượng của đế chế Moonys — chỉ những bậc đại gia huyền thoại mới thắp sáng trọn 15 ngôi sao hoàng kim.",
    stars: [
      { index: 0, number: 1, name: "Tả Đế", lore: "Viên đá nền phía tây mở ra vương miện hoàng gia.", x: 215, y: 455, cost: 500_000 },
      { index: 1, number: 2, name: "Kim Hoàn Tả", lore: "Vành đai vàng ròng khắc cổ ngữ ánh trăng.", x: 355, y: 475, cost: 1_000_000 },
      { index: 2, number: 3, name: "Trung Đế Bảo", lore: "Viên hồng ngọc trung tâm giữ vững uy quyền.", x: 500, y: 485, cost: 1_800_000 },
      { index: 3, number: 4, name: "Kim Hoàn Hữu", lore: "Vành đai hoàng kim đối xứng tỏa hào quang bất tận.", x: 645, y: 475, cost: 2_800_000 },
      { index: 4, number: 5, name: "Hữu Đế", lore: "Viên đá nền phía đông khép kín vòng kim miện.", x: 785, y: 455, cost: 4_000_000 },
      { index: 5, number: 6, name: "Tây Phong Đỉnh", lore: "Mũi nhọn thứ nhất vươn lên trời tây.", x: 175, y: 260, cost: 5_500_000, connectFrom: 0 },
      { index: 6, number: 7, name: "Tả Minh Cốc", lore: "Hõm sáng nối liền mũi tây và tháp phụ.", x: 295, y: 345, cost: 7_200_000 },
      { index: 7, number: 8, name: "Tả Phụ Tinh", lore: "Đỉnh tháp hộ vệ bên trái ngôi vương.", x: 355, y: 195, cost: 9_000_000 },
      { index: 8, number: 9, name: "Tiền Vương Cốc", lore: "Cánh cổng dẫn lên đỉnh trung tâm vương miện.", x: 430, y: 320, cost: 10_800_000 },
      { index: 9, number: 10, name: "Đông Phong Đỉnh", lore: "Mũi nhọn phía đông rực sáng ánh bình minh.", x: 825, y: 260, cost: 12_600_000, connectFrom: 4 },
      { index: 10, number: 11, name: "Hữu Minh Cốc", lore: "Hõm sáng kết nối tháp hộ vệ phương đông.", x: 705, y: 345, cost: 14_400_000 },
      { index: 11, number: 12, name: "Hữu Phụ Tinh", lore: "Đỉnh tháp hộ vệ bên phải ngôi vương.", x: 645, y: 195, cost: 16_000_000 },
      { index: 12, number: 13, name: "Hậu Vương Cốc", lore: " Nấc thang cuối cùng hội tụ về đỉnh tối cao.", x: 570, y: 320, cost: 17_500_000 },
      { index: 13, number: 14, name: "Hoàng Tâm Châu", lore: "Trái tim vương miện kết nối trực tiếp từ Trung Đế Bảo.", x: 500, y: 290, cost: 18_900_000, connectFrom: 2 },
      { index: 14, number: 15, name: "Đế Tinh Vĩnh Hằng", lore: "Ngôi sao tối thượng trên đỉnh Vương Miện — ban tặng Tinh Ấn Vương Miện Hoàng Kim danh giá bậc nhất!", x: 500, y: 110, cost: 20_000_000, isApex: true },
    ],
  },
];

export const CONSTELLATION_CATALOG: ConstellationDefinition[] =
  RAW_CONSTELLATIONS.map((item) => ({
    ...item,
    totalCost: item.stars.reduce((sum, s) => sum + s.cost, 0),
  }));

export const CONSTELLATION_BY_ID: Record<
  ConstellationId,
  ConstellationDefinition
> = {
  lunar_soul: CONSTELLATION_CATALOG[0],
  cosmic_fox: CONSTELLATION_CATALOG[1],
  frost_dragon: CONSTELLATION_CATALOG[2],
  eternal_crown: CONSTELLATION_CATALOG[3],
};

export function isConstellationId(val: unknown): val is ConstellationId {
  return (
    val === "lunar_soul" ||
    val === "cosmic_fox" ||
    val === "frost_dragon" ||
    val === "eternal_crown"
  );
}

export interface UserConstellationPublicBadge {
  equippedBadge: ConstellationId | null;
  completedConstellations: ConstellationId[];
  totalStarsLit: number;
  totalSpent: number;
}
