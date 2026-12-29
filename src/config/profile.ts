export type BootLine =
  | { type: "cmd"; text: string }
  | { type: "muted"; text: string }
  | { type: "ok"; text: string }
  | { type: "welcome"; text: string };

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
} as const;
