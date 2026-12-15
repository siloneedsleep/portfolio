export type BroadcastDurationKey = "15m" | "30m" | "60m";
export type BroadcastThemeKey = "cosmic" | "romance" | "royal";
export type CelebrationEffectKey = "fireworks" | "heart_rain";

export interface BroadcastPackageDef {
  key: BroadcastDurationKey;
  durationMin: number;
  label: string;
  cost: number;
}

export const BROADCAST_PACKAGES: BroadcastPackageDef[] = [
  {
    key: "15m",
    durationMin: 15,
    label: "15 phút",
    cost: 2_000_000,
  },
  {
    key: "30m",
    durationMin: 30,
    label: "30 phút",
    cost: 4_500_000,
  },
  {
    key: "60m",
    durationMin: 60,
    label: "60 phút",
    cost: 8_000_000,
  },
];

export const BROADCAST_THEMES: Record<
  BroadcastThemeKey,
  {
    key: BroadcastThemeKey;
    label: string;
    badge: string;
    borderRgba: string;
    bgGradient: string;
    textHex: string;
  }
> = {
  cosmic: {
    key: "cosmic",
    label: "Cosmic Tím",
    badge: "📻 Đài Ánh Trăng",
    borderRgba: "rgba(192, 132, 252, 0.48)",
    bgGradient:
      "linear-gradient(90deg, rgba(24, 11, 48, 0.90), rgba(59, 20, 99, 0.88), rgba(24, 11, 48, 0.90))",
    textHex: "#F3E8FF",
  },
  romance: {
    key: "romance",
    label: "Tỏ Tình Hồng",
    badge: "💌 Lời Nhắn Ngọt Ngào",
    borderRgba: "rgba(244, 114, 182, 0.52)",
    bgGradient:
      "linear-gradient(90deg, rgba(46, 11, 36, 0.90), rgba(112, 26, 75, 0.88), rgba(46, 11, 36, 0.90))",
    textHex: "#FCE7F3",
  },
  royal: {
    key: "royal",
    label: "Hoàng Kim Vàng",
    badge: "👑 Chiếu Chỉ Đại Gia",
    borderRgba: "rgba(250, 204, 21, 0.55)",
    bgGradient:
      "linear-gradient(90deg, rgba(38, 24, 8, 0.92), rgba(92, 56, 12, 0.88), rgba(38, 24, 8, 0.92))",
    textHex: "#FEF9C3",
  },
};

export const CELEBRATION_EFFECTS: Record<
  CelebrationEffectKey,
  {
    key: CelebrationEffectKey;
    label: string;
    icon: string;
    cost: number;
    description: string;
  }
> = {
  fireworks: {
    key: "fireworks",
    label: "Pháo Hoa Đêm Trăng",
    icon: "🎆",
    cost: 5_000_000,
    description:
      "Bắn pháo hoa rực sáng 3 giây kèm thông báo vinh danh trên toàn bộ trang Moonys.",
  },
  heart_rain: {
    key: "heart_rain",
    label: "Mưa Tim Lãng Mạn",
    icon: "❤️",
    cost: 5_000_000,
    description:
      "Rải mưa trái tim hồng & ánh sao lãng mạn trên màn hình mọi thành viên đang online.",
  },
};

export interface AmbientVinylTrack {
  id: string;
  title: string;
  artist: string;
  bpm: number;
  accentHex: string;
  chordsHz: number[][];
}

export const AMBIENT_VINYL_TRACKS: AmbientVinylTrack[] = [
  {
    id: "lunar_lofi",
    title: "Đêm Trăng Tím Lo-Fi",
    artist: "Moonys Vinyl Synth",
    bpm: 76,
    accentHex: "#C084FC",
    chordsHz: [
      [220.0, 261.63, 329.63, 392.0], // Am7
      [174.61, 220.0, 261.63, 349.23], // Fmaj7
      [196.0, 246.94, 293.66, 392.0], // G6
      [164.81, 196.0, 246.94, 329.63], // Em7
    ],
  },
  {
    id: "starfall_rose",
    title: "Mưa Sao Băng Hồng",
    artist: "Nocturne Lounge",
    bpm: 82,
    accentHex: "#F472B6",
    chordsHz: [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 440.0], // Am9
      [293.66, 349.23, 440.0, 523.25], // Dm7
      [196.0, 246.94, 329.63, 392.0], // G13
    ],
  },
  {
    id: "aurora_chill",
    title: "Cực Quang Tuyết Lạnh",
    artist: "Frost Horizon",
    bpm: 70,
    accentHex: "#38BDF8",
    chordsHz: [
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 220.0, 246.94, 329.63], // Em9
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 293.66, 369.99, 440.0], // D6
    ],
  },
  {
    id: "golden_palace",
    title: "Cung Điện Hoàng Kim",
    artist: "Royal Astral",
    bpm: 86,
    accentHex: "#FACC15",
    chordsHz: [
      [233.08, 293.66, 349.23, 440.0], // Bbmaj7
      [196.0, 233.08, 293.66, 392.0], // Gm7
      [174.61, 220.0, 261.63, 349.23], // F6
      [155.56, 233.08, 293.66, 349.23], // Ebmaj9
    ],
  },
];

export interface ActiveBroadcastItem {
  broadcastId: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  theme: BroadcastThemeKey;
  message: string;
  trackVibe: string | null;
  durationMin: number;
  expiresAt: string;
  createdAt: string;
}

export interface ActiveCelebrationItem {
  eventId: string;
  userId: string;
  displayName: string;
  avatarUrl: string;
  effectType: CelebrationEffectKey;
  createdAt: string;
}
