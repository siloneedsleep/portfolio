export type SiloPresenceStatus = "online" | "idle" | "dnd" | "invisible";
export type SiloPresenceType = 0 | 1 | 2 | 3 | 4 | 5;
export type SiloRichActivityType = 0 | 1 | 2 | 3 | 5;
export type SiloPresenceMode = "off" | "static" | "loop" | "random" | "schedule";
export type SiloStatusDisplayType = 0 | 1 | 2;
export type SiloStreamPlatform = "none" | "twitch" | "youtube";
export type SiloGamePlatform =
  | ""
  | "desktop"
  | "ps5"
  | "xbox"
  | "samsung"
  | "ios"
  | "android"
  | "embedded"
  | "meta_quest";
export type SiloWatchPlatform = "none" | "crunchyroll" | "youtube" | "meta_quest";
export type SiloListenPlatform = "none" | "spotify";
export type SiloTimestampMode = "elapsed" | "countdown" | "custom" | "none";
export type SiloScheduleRepeat = "daily" | "weekly";
export type SiloWeekdayKey = "0" | "1" | "2" | "3" | "4" | "5" | "6";

export type SiloPresenceButton = {
  label: string;
  url: string;
};

export type SiloRichPresenceSlot = {
  id: string;
  config_name: string;
  activity_type: SiloRichActivityType;
  name: string;
  application_id: string;
  stream_platform: SiloStreamPlatform;
  stream_url: string;
  platform: SiloGamePlatform;
  watch_platform: SiloWatchPlatform;
  listen_platform: SiloListenPlatform;
  spotify_url: string;
  details: string;
  details_url: string;
  state: string;
  state_url: string;
  status_display_type: SiloStatusDisplayType;
  large_image: string;
  large_text: string;
  large_url: string;
  small_image: string;
  small_text: string;
  small_url: string;
  buttons: SiloPresenceButton[];
  timestamp_mode: SiloTimestampMode;
  start_offset_seconds: number;
  end_offset_seconds: number;
  timestamp_repeat: boolean;
  party_size: number;
  party_max: number;
};

export type SiloCustomStatusSlot = {
  id: string;
  config_name: string;
  text: string;
  emoji: string;
  online_status: SiloPresenceStatus;
};

export type SiloPresenceScheduleSlot = {
  id: string;
  time: string; // "HH:MM" 24h
  config_id: string;
};

export type SiloPresenceSchedule = {
  repeat: SiloScheduleRepeat;
  timezone: string;
  daily_slots: SiloPresenceScheduleSlot[];
  weekly_slots: Record<SiloWeekdayKey, SiloPresenceScheduleSlot[]>;
};

export type SiloPresenceEngineConfig = {
  rich_mode: SiloPresenceMode;
  rich_static_id: string;
  rich_rotation_seconds: number;
  rich_slots: SiloRichPresenceSlot[];
  rich_schedule: SiloPresenceSchedule;

  status_mode: SiloPresenceMode;
  status_static_id: string;
  status_rotation_seconds: number;
  status_slots: SiloCustomStatusSlot[];
  status_schedule: SiloPresenceSchedule;

  default_online_status: SiloPresenceStatus;
};

export type LegacyPresenceInput = {
  presence_enabled: boolean;
  presence_status: SiloPresenceStatus;
  presence_type: SiloPresenceType;
  presence_name: string;
  presence_details: string;
  presence_state: string;
  presence_large_image: string;
  presence_small_image: string;
  presence_application_id: string;
  presence_stream_url: string;
  presence_start_offset_seconds: number;
  presence_buttons: SiloPresenceButton[];
};

export const PRESENCE_MODES: readonly SiloPresenceMode[] = [
  "off",
  "static",
  "loop",
  "random",
  "schedule",
];

export const WEEKDAY_KEYS: readonly SiloWeekdayKey[] = ["0", "1", "2", "3", "4", "5", "6"];

export const COMMON_TIMEZONES: readonly string[] = [
  "Asia/Ho_Chi_Minh",
  "Asia/Bangkok",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Taipei",
  "Europe/London",
  "Europe/Paris",
  "Europe/Berlin",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Australia/Sydney",
  "UTC",
];

const VALID_MODES = new Set<string>(PRESENCE_MODES);
const VALID_STATUSES = new Set<SiloPresenceStatus>(["online", "idle", "dnd", "invisible"]);
const VALID_RICH_TYPES = new Set<number>([0, 1, 2, 3, 5]);
const VALID_DISPLAY_TYPES = new Set<number>([0, 1, 2]);
const VALID_STREAM_PLATFORMS = new Set<SiloStreamPlatform>(["none", "twitch", "youtube"]);
const VALID_GAME_PLATFORMS = new Set<SiloGamePlatform>([
  "",
  "desktop",
  "ps5",
  "xbox",
  "samsung",
  "ios",
  "android",
  "embedded",
  "meta_quest",
]);
const VALID_WATCH_PLATFORMS = new Set<SiloWatchPlatform>([
  "none",
  "crunchyroll",
  "youtube",
  "meta_quest",
]);
const VALID_LISTEN_PLATFORMS = new Set<SiloListenPlatform>(["none", "spotify"]);
const VALID_TS_MODES = new Set<SiloTimestampMode>(["elapsed", "countdown", "custom", "none"]);

export function createEmptyWeeklySlots(): Record<SiloWeekdayKey, SiloPresenceScheduleSlot[]> {
  return {
    "0": [],
    "1": [],
    "2": [],
    "3": [],
    "4": [],
    "5": [],
    "6": [],
  };
}

export function createDefaultSchedule(timezone = "Asia/Ho_Chi_Minh"): SiloPresenceSchedule {
  return {
    repeat: "daily",
    timezone,
    daily_slots: [],
    weekly_slots: createEmptyWeeklySlots(),
  };
}

export function createEmptyRichSlot(
  id?: string,
  overrides?: Partial<SiloRichPresenceSlot>,
): SiloRichPresenceSlot {
  return {
    id: id || `rpc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    config_name: "Rich Presence mới",
    activity_type: 0,
    name: "Moonys Hub",
    application_id: "",
    stream_platform: "none",
    stream_url: "",
    platform: "",
    watch_platform: "none",
    listen_platform: "none",
    spotify_url: "",
    details: "",
    details_url: "",
    state: "",
    state_url: "",
    status_display_type: 0,
    large_image: "",
    large_text: "",
    large_url: "",
    small_image: "",
    small_text: "",
    small_url: "",
    buttons: [],
    timestamp_mode: "elapsed",
    start_offset_seconds: 0,
    end_offset_seconds: 0,
    timestamp_repeat: false,
    party_size: 0,
    party_max: 0,
    ...overrides,
  };
}

export function createEmptyStatusSlot(
  id?: string,
  overrides?: Partial<SiloCustomStatusSlot>,
): SiloCustomStatusSlot {
  return {
    id: id || `st-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    config_name: "Trạng thái mới",
    text: "siloneedsleep.xyz/moonys",
    emoji: "🌙",
    online_status: "online",
    ...overrides,
  };
}

export function extractSpotifyTrackId(raw: string): string {
  const val = (raw || "").trim();
  if (!val) return "";
  const uriMatch = val.match(/spotify:(?:track|episode):([A-Za-z0-9]+)/i);
  if (uriMatch) return uriMatch[1];
  const urlMatch = val.match(
    /open\.spotify\.com\/(?:intl-[a-z]+\/)?(?:track|episode)\/([A-Za-z0-9]+)/i,
  );
  if (urlMatch) return urlMatch[1];
  if (/^[A-Za-z0-9]{16,32}$/.test(val)) return val;
  return "";
}

export function buildBuiltinRichTemplates(brand = "Playground"): SiloRichPresenceSlot[] {
  const url =
    brand === "Silo Zone"
      ? "https://www.siloneedsleep.xyz/moonys/silo-zone"
      : "https://www.siloneedsleep.xyz/moonys/playground";
  return [
    createEmptyRichSlot("tpl-moonys-nocturne", {
      config_name: "Moonys Nocturne",
      activity_type: 3,
      name: "siloneedsleep.xyz",
      details: `${brand} · AutoPresence 24/7`,
      state: "Tùy biến hồ sơ Discord",
      status_display_type: 0,
      buttons: [{ label: "Mở Moonys Hub", url: "https://www.siloneedsleep.xyz/moonys" }],
      timestamp_mode: "elapsed",
      start_offset_seconds: 3600,
    }),
    createEmptyRichSlot("tpl-live-stream", {
      config_name: "Đang Phát Sóng",
      activity_type: 1,
      name: `${brand} Live`,
      stream_platform: "twitch",
      stream_url: "https://www.twitch.tv/siloneedsleep",
      details: "Đang treo Go Live 24/7",
      state: "Cày huy hiệu Stream tự động",
      buttons: [{ label: "Xem Trạng Thái", url }],
      timestamp_mode: "elapsed",
    }),
    createEmptyRichSlot("tpl-spotify-chill", {
      config_name: "Nghe Nhạc Spotify",
      activity_type: 2,
      name: "Spotify",
      listen_platform: "spotify",
      details: "Midnight Nocturne",
      state: "Silo · Lo-fi Beats",
      status_display_type: 2,
      timestamp_mode: "countdown",
      start_offset_seconds: 0,
      end_offset_seconds: 215,
      timestamp_repeat: true,
    }),
    createEmptyRichSlot("tpl-gaming-party", {
      config_name: "Party Ranked (2/4)",
      activity_type: 0,
      name: "Furicord · Moonys Arena",
      platform: "desktop",
      details: "Chế độ: Defensive Anti-Aim",
      state: "Đang ghép trận",
      party_size: 2,
      party_max: 4,
      timestamp_mode: "elapsed",
    }),
    createEmptyRichSlot("tpl-watching-anime", {
      config_name: "Xem Anime (Crunchyroll)",
      activity_type: 3,
      name: "Crunchyroll",
      watch_platform: "crunchyroll",
      details: "Tập 12 · Mùa 2",
      state: "HD · Vietsub",
      timestamp_mode: "countdown",
      end_offset_seconds: 1440,
      timestamp_repeat: false,
    }),
    createEmptyRichSlot("tpl-competing", {
      config_name: "Đang Thi Đấu",
      activity_type: 5,
      name: "Moonys Championship",
      details: "Vòng Chung Kết · Bảng A",
      state: "Chuỗi thắng: 9 trận",
      party_size: 1,
      party_max: 8,
      timestamp_mode: "elapsed",
    }),
  ];
}

export function buildBuiltinStatusTemplates(): SiloCustomStatusSlot[] {
  return [
    createEmptyStatusSlot("st-tpl-chill", {
      config_name: "Treo đêm",
      text: "siloneedsleep.xyz · 24/7",
      emoji: "🌙",
      online_status: "dnd",
    }),
    createEmptyStatusSlot("st-tpl-coding", {
      config_name: "Đang code",
      text: "Đang build tính năng mới...",
      emoji: "⚡",
      online_status: "online",
    }),
    createEmptyStatusSlot("st-tpl-afk", {
      config_name: "Vắng mặt",
      text: "Đang ngủ, để lại lời nhắn nhé",
      emoji: "💤",
      online_status: "idle",
    }),
  ];
}

export function buildDefaultPresenceEngineFromLegacy(
  legacy: LegacyPresenceInput,
  brand = "Playground",
): SiloPresenceEngineConfig {
  const isCustomStatus = legacy.presence_type === 4;
  const richId = "rpc-default";
  const statusId = "st-default";

  const richSlot = createEmptyRichSlot(richId, {
    config_name: legacy.presence_name || "Mặc định",
    activity_type: isCustomStatus ? 0 : (legacy.presence_type as SiloRichActivityType),
    name: legacy.presence_name || "Moonys Hub",
    application_id: legacy.presence_application_id || "",
    stream_platform: legacy.presence_stream_url
      ? legacy.presence_stream_url.toLowerCase().includes("youtube")
        ? "youtube"
        : "twitch"
      : "none",
    stream_url: legacy.presence_stream_url || "",
    details: legacy.presence_details || `${brand} · AutoBadge 24/7`,
    state: legacy.presence_state || "siloneedsleep.xyz/moonys",
    large_image: legacy.presence_large_image || "",
    small_image: legacy.presence_small_image || "",
    buttons: Array.isArray(legacy.presence_buttons)
      ? legacy.presence_buttons.slice(0, 2).map((b) => ({ label: b.label, url: b.url }))
      : [],
    timestamp_mode: legacy.presence_start_offset_seconds < 0 ? "none" : "elapsed",
    start_offset_seconds: Math.max(0, legacy.presence_start_offset_seconds || 0),
  });

  const statusSlot = createEmptyStatusSlot(statusId, {
    config_name: "Trạng thái chính",
    text: isCustomStatus
      ? legacy.presence_state || legacy.presence_name || `${brand} 24/7`
      : "siloneedsleep.xyz/moonys",
    emoji: "🌙",
    online_status: legacy.presence_status || "online",
  });

  return {
    rich_mode: !legacy.presence_enabled ? "off" : isCustomStatus ? "off" : "static",
    rich_static_id: richId,
    rich_rotation_seconds: 60,
    rich_slots: [richSlot],
    rich_schedule: createDefaultSchedule(),

    status_mode: !legacy.presence_enabled ? "off" : isCustomStatus ? "static" : "off",
    status_static_id: statusId,
    status_rotation_seconds: 60,
    status_slots: [statusSlot],
    status_schedule: createDefaultSchedule(),

    default_online_status: legacy.presence_status || "online",
  };
}

function clampStr(raw: unknown, maxLen: number, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  return raw.trim().slice(0, maxLen);
}

function sanitizeOptionalHttpUrl(raw: unknown, maxLen = 512): string {
  const val = clampStr(raw, maxLen);
  if (!val) return "";
  try {
    const parsed = new URL(val);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return val;
    }
    return "";
  } catch {
    return "";
  }
}

function sanitizeImageField(raw: unknown): string {
  const val = clampStr(raw, 512);
  if (!val) return "";
  if (val.startsWith("mp:external/") || val.startsWith("mp:attachments/")) return val;
  if (/^https?:\/\//i.test(val)) return sanitizeOptionalHttpUrl(val, 512);
  if (/^[a-zA-Z0-9_-]{1,128}$/.test(val)) return val;
  return "";
}

function sanitizeSlotButtons(raw: unknown): SiloPresenceButton[] {
  if (!Array.isArray(raw)) return [];
  const out: SiloPresenceButton[] = [];
  for (const item of raw.slice(0, 2)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const label = clampStr(obj.label, 32);
    const url = sanitizeOptionalHttpUrl(obj.url, 512);
    if (label && url) out.push({ label, url });
  }
  return out;
}

export function sanitizeRichSlot(raw: unknown, index: number): SiloRichPresenceSlot {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const idClean = clampStr(obj.id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
  const rawType = Math.trunc(Number(obj.activity_type ?? 0));
  const activity_type: SiloRichActivityType = VALID_RICH_TYPES.has(rawType)
    ? (rawType as SiloRichActivityType)
    : 0;

  const rawDisplay = Math.trunc(Number(obj.status_display_type ?? 0));
  const status_display_type: SiloStatusDisplayType = VALID_DISPLAY_TYPES.has(rawDisplay)
    ? (rawDisplay as SiloStatusDisplayType)
    : 0;

  const appIdRaw = clampStr(obj.application_id, 32);
  const application_id = /^\d{17,20}$/.test(appIdRaw) ? appIdRaw : "";

  const streamPlatformRaw = clampStr(obj.stream_platform, 16) as SiloStreamPlatform;
  const stream_platform: SiloStreamPlatform = VALID_STREAM_PLATFORMS.has(streamPlatformRaw)
    ? streamPlatformRaw
    : "none";

  const platformRaw = clampStr(obj.platform, 24) as SiloGamePlatform;
  const platform: SiloGamePlatform = VALID_GAME_PLATFORMS.has(platformRaw) ? platformRaw : "";

  const watchRaw = clampStr(obj.watch_platform, 24) as SiloWatchPlatform;
  const watch_platform: SiloWatchPlatform = VALID_WATCH_PLATFORMS.has(watchRaw) ? watchRaw : "none";

  const listenRaw = clampStr(obj.listen_platform, 24) as SiloListenPlatform;
  const listen_platform: SiloListenPlatform = VALID_LISTEN_PLATFORMS.has(listenRaw)
    ? listenRaw
    : "none";

  const tsModeRaw = clampStr(obj.timestamp_mode, 16) as SiloTimestampMode;
  const timestamp_mode: SiloTimestampMode = VALID_TS_MODES.has(tsModeRaw) ? tsModeRaw : "elapsed";

  const startOffset = Math.trunc(Number(obj.start_offset_seconds ?? 0));
  const endOffset = Math.trunc(Number(obj.end_offset_seconds ?? 0));
  const partySize = Math.max(0, Math.min(999, Math.trunc(Number(obj.party_size ?? 0) || 0)));
  const partyMax = Math.max(0, Math.min(999, Math.trunc(Number(obj.party_max ?? 0) || 0)));

  return {
    id: idClean || `rpc-${index + 1}`,
    config_name: clampStr(obj.config_name, 48) || `Slot #${index + 1}`,
    activity_type,
    name: clampStr(obj.name, 128) || "Moonys Hub",
    application_id,
    stream_platform,
    stream_url: sanitizeOptionalHttpUrl(obj.stream_url, 256),
    platform,
    watch_platform,
    listen_platform,
    spotify_url: clampStr(obj.spotify_url, 256),
    details: clampStr(obj.details, 128),
    details_url: sanitizeOptionalHttpUrl(obj.details_url, 512),
    state: clampStr(obj.state, 128),
    state_url: sanitizeOptionalHttpUrl(obj.state_url, 512),
    status_display_type,
    large_image: sanitizeImageField(obj.large_image),
    large_text: clampStr(obj.large_text, 128),
    large_url: sanitizeOptionalHttpUrl(obj.large_url, 512),
    small_image: sanitizeImageField(obj.small_image),
    small_text: clampStr(obj.small_text, 128),
    small_url: sanitizeOptionalHttpUrl(obj.small_url, 512),
    buttons: sanitizeSlotButtons(obj.buttons),
    timestamp_mode,
    start_offset_seconds: Number.isFinite(startOffset)
      ? Math.max(0, Math.min(315_360_000, startOffset))
      : 0,
    end_offset_seconds: Number.isFinite(endOffset)
      ? Math.max(0, Math.min(864_000, endOffset))
      : 0,
    timestamp_repeat: Boolean(obj.timestamp_repeat),
    party_size: partyMax > 0 ? Math.min(partySize, partyMax) : partySize,
    party_max: partyMax,
  };
}

export function sanitizeStatusSlot(raw: unknown, index: number): SiloCustomStatusSlot {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const idClean = clampStr(obj.id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
  const stRaw = clampStr(obj.online_status, 16) as SiloPresenceStatus;
  return {
    id: idClean || `st-${index + 1}`,
    config_name: clampStr(obj.config_name, 48) || `Status #${index + 1}`,
    text: clampStr(obj.text, 128),
    emoji: clampStr(obj.emoji, 64),
    online_status: VALID_STATUSES.has(stRaw) ? stRaw : "online",
  };
}

function sanitizeScheduleSlots(raw: unknown): SiloPresenceScheduleSlot[] {
  if (!Array.isArray(raw)) return [];
  const seenTimes = new Set<string>();
  const out: SiloPresenceScheduleSlot[] = [];
  for (const item of raw.slice(0, 24)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const timeStr = clampStr(obj.time, 5);
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeStr)) continue;
    if (seenTimes.has(timeStr)) continue;
    seenTimes.add(timeStr);
    const config_id = clampStr(obj.config_id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
    if (!config_id) continue;
    const id = clampStr(obj.id, 48).replace(/[^a-zA-Z0-9_-]/g, "") || `sch-${out.length + 1}`;
    out.push({ id, time: timeStr, config_id });
  }
  out.sort((a, b) => a.time.localeCompare(b.time));
  return out;
}

function sanitizeSchedule(raw: unknown): SiloPresenceSchedule {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const repeat: SiloScheduleRepeat = obj.repeat === "weekly" ? "weekly" : "daily";
  const tzRaw = clampStr(obj.timezone, 64) || "Asia/Ho_Chi_Minh";
  const timezone = /^[A-Za-z0-9_/+.-]{2,64}$/.test(tzRaw) ? tzRaw : "Asia/Ho_Chi_Minh";
  const daily_slots = sanitizeScheduleSlots(obj.daily_slots);
  const weekly_slots = createEmptyWeeklySlots();
  const rawWeekly =
    obj.weekly_slots && typeof obj.weekly_slots === "object"
      ? (obj.weekly_slots as Record<string, unknown>)
      : {};
  for (const day of WEEKDAY_KEYS) {
    weekly_slots[day] = sanitizeScheduleSlots(rawWeekly[day]);
  }
  return { repeat, timezone, daily_slots, weekly_slots };
}

export function sanitizePresenceEngine(
  raw: unknown,
  fallback: SiloPresenceEngineConfig,
): SiloPresenceEngineConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return fallback;
  }
  const obj = raw as Record<string, unknown>;

  const richModeRaw = clampStr(obj.rich_mode, 16);
  const rich_mode: SiloPresenceMode = VALID_MODES.has(richModeRaw)
    ? (richModeRaw as SiloPresenceMode)
    : fallback.rich_mode;

  const statusModeRaw = clampStr(obj.status_mode, 16);
  const status_mode: SiloPresenceMode = VALID_MODES.has(statusModeRaw)
    ? (statusModeRaw as SiloPresenceMode)
    : fallback.status_mode;

  const rich_slots = Array.isArray(obj.rich_slots)
    ? obj.rich_slots.slice(0, 16).map((s, i) => sanitizeRichSlot(s, i))
    : fallback.rich_slots;

  const status_slots = Array.isArray(obj.status_slots)
    ? obj.status_slots.slice(0, 16).map((s, i) => sanitizeStatusSlot(s, i))
    : fallback.status_slots;

  const richStaticRaw = clampStr(obj.rich_static_id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
  const rich_static_id = rich_slots.some((s) => s.id === richStaticRaw)
    ? richStaticRaw
    : rich_slots[0]?.id ?? "";

  const statusStaticRaw = clampStr(obj.status_static_id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
  const status_static_id = status_slots.some((s) => s.id === statusStaticRaw)
    ? statusStaticRaw
    : status_slots[0]?.id ?? "";

  const richRotRaw = Math.trunc(Number(obj.rich_rotation_seconds ?? fallback.rich_rotation_seconds));
  const statusRotRaw = Math.trunc(
    Number(obj.status_rotation_seconds ?? fallback.status_rotation_seconds),
  );

  const defStatusRaw = clampStr(obj.default_online_status, 16) as SiloPresenceStatus;

  return {
    rich_mode,
    rich_static_id,
    rich_rotation_seconds: Number.isFinite(richRotRaw)
      ? Math.max(15, Math.min(86400, richRotRaw))
      : 60,
    rich_slots,
    rich_schedule: obj.rich_schedule ? sanitizeSchedule(obj.rich_schedule) : fallback.rich_schedule,

    status_mode,
    status_static_id,
    status_rotation_seconds: Number.isFinite(statusRotRaw)
      ? Math.max(15, Math.min(86400, statusRotRaw))
      : 60,
    status_slots,
    status_schedule: obj.status_schedule
      ? sanitizeSchedule(obj.status_schedule)
      : fallback.status_schedule,

    default_online_status: VALID_STATUSES.has(defStatusRaw)
      ? defStatusRaw
      : fallback.default_online_status,
  };
}

/**
 * Resolve which scheduled config_id is active at `nowDate` in `schedule.timezone`.
 * Holds the most recent slot <= current HH:MM (wrapping to previous day's last slot if before first slot).
 */
export function resolveScheduledConfigId(
  schedule: SiloPresenceSchedule,
  nowDate: Date = new Date(),
): string | null {
  let weekday = nowDate.getUTCDay();
  let hhmm = `${String(nowDate.getUTCHours()).padStart(2, "0")}:${String(
    nowDate.getUTCMinutes(),
  ).padStart(2, "0")}`;

  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: schedule.timezone || "Asia/Ho_Chi_Minh",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(nowDate);
    const wdMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const wdPart = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
    const hPart = parts.find((p) => p.type === "hour")?.value ?? "00";
    const mPart = parts.find((p) => p.type === "minute")?.value ?? "00";
    weekday = wdMap[wdPart] ?? weekday;
    hhmm = `${hPart.padStart(2, "0")}:${mPart.padStart(2, "0")}`;
  } catch {
    // Keep UTC fallback if invalid timezone
  }

  if (schedule.repeat === "daily") {
    const slots = [...schedule.daily_slots].sort((a, b) => a.time.localeCompare(b.time));
    if (slots.length === 0) return null;
    let chosen: SiloPresenceScheduleSlot | null = null;
    for (const s of slots) {
      if (s.time <= hhmm) chosen = s;
    }
    return (chosen ?? slots[slots.length - 1]).config_id;
  }

  // Weekly: check today first, then walk back up to 7 days
  for (let offset = 0; offset < 7; offset += 1) {
    const d = String((weekday - offset + 7) % 7) as SiloWeekdayKey;
    const slots = [...(schedule.weekly_slots[d] ?? [])].sort((a, b) =>
      a.time.localeCompare(b.time),
    );
    if (slots.length === 0) continue;
    if (offset === 0) {
      let chosen: SiloPresenceScheduleSlot | null = null;
      for (const s of slots) {
        if (s.time <= hhmm) chosen = s;
      }
      if (chosen) return chosen.config_id;
    } else {
      return slots[slots.length - 1].config_id;
    }
  }
  return null;
}

/**
 * Project legacy flat `presence_*` fields from `presence_engine` so older consumers stay 100% synced.
 */
export function projectLegacyFieldsFromEngine(
  engine: SiloPresenceEngineConfig,
): LegacyPresenceInput {
  const richActive =
    engine.rich_mode !== "off"
      ? engine.rich_slots.find((s) => s.id === engine.rich_static_id) ?? engine.rich_slots[0] ?? null
      : null;
  const statusActive =
    engine.status_mode !== "off"
      ? engine.status_slots.find((s) => s.id === engine.status_static_id) ??
        engine.status_slots[0] ??
        null
      : null;

  const onlineStatus: SiloPresenceStatus =
    statusActive?.online_status ?? engine.default_online_status ?? "online";

  if (richActive) {
    return {
      presence_enabled: true,
      presence_status: onlineStatus,
      presence_type: richActive.activity_type,
      presence_name: richActive.name,
      presence_details: richActive.details,
      presence_state: richActive.state,
      presence_large_image: richActive.large_image,
      presence_small_image: richActive.small_image,
      presence_application_id: richActive.application_id,
      presence_stream_url: richActive.stream_url,
      presence_start_offset_seconds:
        richActive.timestamp_mode === "none" ? -1 : richActive.start_offset_seconds,
      presence_buttons: richActive.buttons.slice(0, 2),
    };
  }

  if (statusActive) {
    return {
      presence_enabled: true,
      presence_status: onlineStatus,
      presence_type: 4,
      presence_name: statusActive.config_name || "Custom Status",
      presence_details: "",
      presence_state: statusActive.text,
      presence_large_image: "",
      presence_small_image: "",
      presence_application_id: "",
      presence_stream_url: "",
      presence_start_offset_seconds: -1,
      presence_buttons: [],
    };
  }

  return {
    presence_enabled: false,
    presence_status: onlineStatus,
    presence_type: 0,
    presence_name: "Moonys Hub",
    presence_details: "",
    presence_state: "",
    presence_large_image: "",
    presence_small_image: "",
    presence_application_id: "",
    presence_stream_url: "",
    presence_start_offset_seconds: 0,
    presence_buttons: [],
  };
}
