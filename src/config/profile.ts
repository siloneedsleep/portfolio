export type BootLine =
  | { type: "cmd"; text: string }
  | { type: "muted"; text: string }
  | { type: "ok"; text: string }
  | { type: "welcome"; text: string };

export interface AudioTrack {
  title: string;
  artist: string;
  src: string;
}

export const profileConfig = {
  terminalTitle: "yui — ~/yui.siloneedsleep.xyz",
  bootLines: [
    { type: "cmd", text: "connecting..." },
    { type: "muted", text: "resolving yui.siloneedsleep.xyz ..." },
    { type: "ok", text: "handshake ok" },
    { type: "ok", text: "profile found" },
    { type: "ok", text: "assets loaded" },
    { type: "cmd", text: "cat welcome.txt" },
    { type: "welcome", text: "hi, i'm yui." },
  ] satisfies BootLine[],
  displayName: "yui",
  handle: "@tea_keai_dw.lilwie",
  location: "vietnam",
  timezone: "Asia/Ho_Chi_Minh",
  discordUserId: "1300024791075393596",
  avatarUrl: "/avatar.png",
  backgroundMediaUrl: "",
  coupleLink: {
    label: "silo.name.vn ↗",
    href: "https://www.silo.name.vn/",
  },
  socials: {
    discord: "https://discord.com/users/1300024791075393596",
  },
  audio: {
    targetVolume: 0.35,
    fadeDurationMs: 1400,
    shuffleOnLoad: true,
    tracks: [
      { title: "Lắng Nghe Nước Mắt", artist: "Mr. Siro", src: "/music/lang-nghe-nuoc-mat.mp3" },
      { title: "Một Bước Yêu, Vạn Dặm Đau", artist: "Mr. Siro", src: "/music/mot-buoc-yeu-van-dam-dau.mp3" },
      { title: "Dưới Những Cơn Mưa", artist: "Mr. Siro", src: "/music/duoi-nhung-con-mua.mp3" },
      { title: "Tự Lau Nước Mắt", artist: "Mr. Siro", src: "/music/tu-lau-nuoc-mat.mp3" },
      { title: "Gương Mặt Lạ Lẫm", artist: "Mr. Siro", src: "/music/guong-mat-la-lam.mp3" },
      { title: "Bức Tranh Từ Nước Mắt", artist: "Mr. Siro", src: "/music/buc-tranh-tu-nuoc-mat.mp3" },
      { title: "Day Dứt Nỗi Đau", artist: "Mr. Siro", src: "/music/day-dut-noi-dau.mp3" },
      { title: "Tìm Được Nhau Khó Thế Nào", artist: "Mr. Siro", src: "/music/tim-duoc-nhau-kho-the-nao.mp3" },
      { title: "Tình Yêu Chắp Vá", artist: "Mr. Siro", src: "/music/tinh-yeu-chap-va.mp3" },
      { title: "Vô Hình Trong Tim Em", artist: "Mr. Siro", src: "/music/vo-hinh-trong-tim-em.mp3" },
      { title: "Đã Từng Vô Giá", artist: "Mr. Siro", src: "/music/da-tung-vo-gia.mp3" },
      { title: "Cô Đơn Không Muốn Về Nhà", artist: "Mr. Siro", src: "/music/co-don-khong-muon-ve-nha.mp3" },
      { title: "Yêu Mấy Cũng Đừng Quay Lại", artist: "Mr. Siro", src: "/music/yeu-may-cung-dung-quay-lai.mp3" },
      { title: "Khóc Cùng Em", artist: "Mr. Siro x Gray x Wind", src: "/music/khoc-cung-em.mp3" },
      { title: "Chạm Đáy Nỗi Đau (Piano)", artist: "Mr. Siro", src: "/music/cham-day-noi-dau.mp3" },
    ] satisfies AudioTrack[],
  },
} as const;
