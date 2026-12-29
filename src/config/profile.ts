import bio from "./bio.json";

export type BootLine =
  | { type: "cmd"; text: string }
  | { type: "muted"; text: string }
  | { type: "ok"; text: string }
  | { type: "welcome"; text: string };

export const profileConfig = {
  terminalTitle: bio.terminalTitle,
  bootLines: [
    { type: "cmd", text: "connecting..." },
    { type: "muted", text: "resolving yui.siloneedsleep.xyz ..." },
    { type: "ok", text: "handshake ok" },
    { type: "ok", text: "profile found" },
    { type: "ok", text: "assets loaded" },
    { type: "cmd", text: "cat welcome.txt" },
    { type: "welcome", text: bio.welcomeText },
  ] satisfies BootLine[],
  displayName: bio.displayName,
  handle: bio.handle,
  location: bio.location,
  timezone: bio.timezone,
  discordUserId: bio.discordUserId,
  avatarUrl: bio.avatarUrl,
  backgroundMediaUrl: bio.backgroundMediaUrl,
  statusPhrases: bio.statusPhrases.length > 0 ? bio.statusPhrases : ["softly dreaming"],
  coupleLink: bio.coupleLink,
  socials: bio.socials,
} as const;
