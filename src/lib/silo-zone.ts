import type { Db } from "mongodb";
import { moonysDb } from "../../lib/moonys/mongodb.ts";
import {
  computeEffectiveLiveState,
  computeGameTierProgress,
  computeStreamTierProgress,
  decryptSiloSecret,
  detectMaxBadgeCompletion,
  encryptSiloSecret,
  extractDiscordSnowflake,
  type SiloStreamTierProgress,
} from "./silo-zone-crypto.ts";
import {
  getSiloOwnerId,
  isSiloOwnerId,
  listActiveSiloUserIds,
} from "./silo-zone-subscription.ts";

import {
  buildDefaultPresenceEngineFromLegacy,
  projectLegacyFieldsFromEngine,
  sanitizePresenceEngine,
  type SiloPresenceButton,
  type SiloPresenceEngineConfig,
  type SiloPresenceMode,
  type SiloPresenceStatus,
  type SiloPresenceType,
  type SiloRichPresenceSlot,
  type SiloCustomStatusSlot,
} from "./presence-engine.ts";

export type {
  SiloPresenceButton,
  SiloPresenceEngineConfig,
  SiloPresenceMode,
  SiloPresenceStatus,
  SiloPresenceType,
  SiloRichPresenceSlot,
  SiloCustomStatusSlot,
};

export const SILO_CONFIG_COLLECTION = "silo_zone_config";
export const SILO_STATUS_COLLECTION = "silo_zone_status";
export const SILO_DEFAULT_DOC_ID = "default";

export type SiloPresenceFields = {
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

export type SiloPresencePreset = SiloPresenceFields & {
  id: string;
  label: string;
};

export type SiloVoiceChannelOption = {
  guild_id: string;
  guild_name: string;
  channel_id: string;
  channel_name: string;
};

export type SiloSubAccountConfigDoc = {
  slot: number;
  token_enc: string | null;
  channel_id: string;
  voice_camping_enabled: boolean;
  follow_main_vc: boolean;
  auto_stream: boolean;
  voice_self_mute: boolean;
  voice_self_deaf: boolean;
  voice_self_video: boolean;
  auto_watch_stream: boolean;
};

export type SiloSubAccountAdminConfig = Omit<SiloSubAccountConfigDoc, "token_enc"> & {
  has_token: boolean;
};

export type SiloSubAccountStatus = {
  slot: number;
  has_token: boolean;
  is_online: boolean;
  voice_connected: boolean;
  voice_joined_at: string | null;
  voice_guild_name: string | null;
  channel_id: string;
  channel_name: string | null;
  stream_active: boolean;
  watching_stream: boolean;
  watching_stream_key: string | null;
  viewers: number;
  user_id: string | null;
  user_tag: string | null;
  display_name: string | null;
  avatar_url: string | null;
  last_error: string | null;
  available_voice_channels: SiloVoiceChannelOption[];
  voice_camping_enabled: boolean;
  follow_main_vc: boolean;
  auto_stream: boolean;
  voice_self_mute: boolean;
  voice_self_deaf: boolean;
  voice_self_video: boolean;
  auto_watch_stream: boolean;
};

export type SiloConfigDoc = SiloPresenceFields & {
  _id: string;
  id: string;
  channel_id: string;
  auto_stream: boolean;
  voice_camping_enabled: boolean;
  voice_self_mute: boolean;
  voice_self_deaf: boolean;
  voice_self_video: boolean;
  auto_watch_stream: boolean;
  sub_accounts?: SiloSubAccountConfigDoc[];
  auto_stop_on_max_badge: boolean;
  alt_viewer_enabled: boolean;
  discord_token_enc: string | null;
  alt_token_enc: string | null;
  cf_cookie_enc: string | null;
  voice_keeper_enabled: boolean;
  voice_keeper_channel_id: string;
  voice_keeper_self_mute: boolean;
  voice_keeper_self_deaf: boolean;
  voice_keeper_op20_enabled: boolean;
  voice_keeper_token_enc: string | null;
  game_playtime_enabled: boolean;
  game_interval_minutes: number;
  game_batch_count: number;
  game_hours_per_game: number;
  game_fingerprint_enc: string | null;
  game_fingerprint_count?: number;
  game_claim_nonce: number;
  game_claim_count: number;
  game_claim_hours: number;
  presets: SiloPresencePreset[];
  presence_engine?: SiloPresenceEngineConfig;
  config_version: number;
  updated_at: Date;
};

export type SiloCurrentPresenceSnapshot = Partial<SiloPresenceFields> & {
  user_id?: string | null;
  user_tag?: string | null;
  display_name?: string | null;
  avatar_url?: string | null;
  channel_id?: string | null;
  channel_name?: string | null;
  started_at?: string | null;
  active_rich_mode?: SiloPresenceMode | null;
  active_rich_slot_name?: string | null;
  active_status_text?: string | null;
  active_status_emoji?: string | null;
  large_text?: string | null;
  small_text?: string | null;
  party_size?: number | null;
  party_max?: number | null;
  platform?: string | null;
  end_at?: string | null;
};

export type SiloProfileBadge = {
  id: string;
  description: string;
  icon: string;
};

export type SiloStatusDoc = {
  _id: string;
  id: string;
  profile_badges?: SiloProfileBadge[];
  is_online: boolean;
  voice_connected?: boolean;
  voice_joined_at?: Date | null;
  voice_guild_name?: string | null;
  watching_stream?: boolean;
  watching_stream_key?: string | null;
  available_voice_channels?: SiloVoiceChannelOption[];
  sub_statuses?: Partial<SiloSubAccountStatus>[];
  stream_active: boolean;
  viewers: number;
  counted_session_seconds: number;
  total_stream_hours: number;
  alt_viewer_online: boolean;
  voice_keeper_online?: boolean;
  voice_keeper_watching_stream?: boolean;
  voice_keeper_user_tag?: string | null;
  voice_keeper_channel_name?: string | null;
  voice_keeper_error?: string | null;
  game_active?: boolean;
  total_game_hours?: number;
  total_games_claimed?: number;
  last_game_name?: string | null;
  last_game_sync_at?: Date | null;
  last_game_error?: string | null;
  last_processed_claim_nonce?: number;
  current_presence: SiloCurrentPresenceSnapshot | null;
  last_error: string | null;
  last_heartbeat_at: Date | null;
};

export type PublicSiloZoneStatus = {
  live_state: "live" | "paused" | "standby" | "offline";
  is_online: boolean;
  stream_active: boolean;
  viewers: number;
  counted_session_seconds: number;
  total_stream_hours: number;
  alt_viewer_online: boolean;
  voice_keeper_enabled: boolean;
  voice_keeper_op20_enabled: boolean;
  voice_keeper_online: boolean;
  voice_keeper_watching_stream: boolean;
  voice_keeper_user_tag: string | null;
  voice_keeper_channel_id: string;
  voice_keeper_channel_name: string | null;
  voice_keeper_error: string | null;
  channel_id: string;
  channel_name: string | null;
  voice_connected: boolean;
  voice_joined_at: string | null;
  voice_guild_name: string | null;
  voice_camping_enabled: boolean;
  voice_self_mute: boolean;
  voice_self_deaf: boolean;
  voice_self_video: boolean;
  auto_watch_stream: boolean;
  watching_stream: boolean;
  watching_stream_key: string | null;
  available_voice_channels: SiloVoiceChannelOption[];
  sub_accounts: SiloSubAccountStatus[];
  last_error: string | null;
  last_heartbeat_at: string | null;
  heartbeat_age_seconds: number | null;
  config_version: number;
  auto_stream: boolean;
  auto_stop_on_max_badge: boolean;
  alt_viewer_enabled: boolean;
  game_playtime_enabled: boolean;
  game_active: boolean;
  total_game_hours: number;
  total_games_claimed: number;
  last_game_name: string | null;
  last_game_sync_at: string | null;
  last_game_error: string | null;
  game_tier_progress: SiloStreamTierProgress;
  profile_badges: SiloProfileBadge[];
  presence: SiloPresenceFields & {
    user_id: string | null;
    user_tag: string | null;
    display_name: string | null;
    avatar_url: string | null;
    started_at: string | null;
    active_rich_mode?: SiloPresenceMode | null;
    active_rich_slot_name?: string | null;
    active_status_text?: string | null;
    active_status_emoji?: string | null;
    large_text?: string | null;
    small_text?: string | null;
    party_size?: number | null;
    party_max?: number | null;
    platform?: string | null;
    end_at?: string | null;
  };
  presence_engine: SiloPresenceEngineConfig;
  tier_progress: SiloStreamTierProgress;
  server_time: string;
};

export type AdminSiloZoneConfig = SiloPresenceFields & {
  channel_id: string;
  auto_stream: boolean;
  voice_camping_enabled: boolean;
  voice_self_mute: boolean;
  voice_self_deaf: boolean;
  voice_self_video: boolean;
  auto_watch_stream: boolean;
  sub_accounts: SiloSubAccountAdminConfig[];
  auto_stop_on_max_badge: boolean;
  alt_viewer_enabled: boolean;
  voice_keeper_enabled: boolean;
  voice_keeper_channel_id: string;
  voice_keeper_self_mute: boolean;
  voice_keeper_self_deaf: boolean;
  voice_keeper_op20_enabled: boolean;
  has_token: boolean;
  has_alt_token: boolean;
  has_voice_keeper_token: boolean;
  has_cookie: boolean;
  has_fingerprint: boolean;
  fingerprint_count: number;
  game_playtime_enabled: boolean;
  game_interval_minutes: number;
  game_batch_count: number;
  game_hours_per_game: number;
  game_claim_nonce: number;
  game_claim_count: number;
  game_claim_hours: number;
  total_game_hours: number;
  total_games_claimed: number;
  presets: SiloPresencePreset[];
  presence_engine: SiloPresenceEngineConfig;
  config_version: number;
  updated_at: string;
  total_stream_hours: number;
};

export type HostSyncConfigPayload = SiloPresenceFields & {
  id: string;
  channel_id: string;
  auto_stream: boolean;
  voice_camping_enabled: boolean;
  voice_self_mute: boolean;
  voice_self_deaf: boolean;
  voice_self_video: boolean;
  auto_watch_stream: boolean;
  sub_accounts: SiloSubAccountConfigDoc[];
  auto_stop_on_max_badge: boolean;
  alt_viewer_enabled: boolean;
  discord_token_enc: string | null;
  alt_token_enc: string | null;
  cf_cookie_enc: string | null;
  voice_keeper_enabled: boolean;
  voice_keeper_channel_id: string;
  voice_keeper_self_mute: boolean;
  voice_keeper_self_deaf: boolean;
  voice_keeper_op20_enabled: boolean;
  voice_keeper_token_enc: string | null;
  game_playtime_enabled: boolean;
  game_interval_minutes: number;
  game_batch_count: number;
  game_hours_per_game: number;
  game_fingerprint_enc: string | null;
  game_fingerprint_count?: number;
  game_claim_nonce: number;
  game_claim_count: number;
  game_claim_hours: number;
  presence_engine: SiloPresenceEngineConfig;
  config_version: number;
  updated_at: string;
};

export function buildDefaultPresets(isOwner = false): SiloPresencePreset[] {
  const brand = isOwner ? "Silo Zone" : "Playground";
  const zoneUrl = isOwner
    ? "https://www.siloneedsleep.xyz/moonys/silo-zone"
    : "https://www.siloneedsleep.xyz/moonys/playground";
  return [
    {
      id: "moonys-nocturne",
      label: "Moonys Nocturne",
      presence_enabled: true,
      presence_status: "online",
      presence_type: 0,
      presence_name: "Moonys Hub",
      presence_details: `${brand} · AutoBadge 24/7`,
      presence_state: "siloneedsleep.xyz/moonys",
      presence_large_image: "",
      presence_small_image: "",
      presence_application_id: "",
      presence_stream_url: "",
      presence_start_offset_seconds: 0,
      presence_buttons: [{ label: "Mở Moonys Hub", url: "https://www.siloneedsleep.xyz/moonys" }],
    },
    {
      id: "live-stream",
      label: "Đang Phát Sóng",
      presence_enabled: true,
      presence_status: "dnd",
      presence_type: 1,
      presence_name: `${brand} Live`,
      presence_details: "Đang treo Go Live trong VC",
      presence_state: "Cày huy hiệu Stream tự động",
      presence_large_image: "",
      presence_small_image: "",
      presence_application_id: "",
      presence_stream_url: "https://www.twitch.tv/siloneedsleep",
      presence_start_offset_seconds: 0,
      presence_buttons: [{ label: "Xem Trạng Thái", url: zoneUrl }],
    },
    {
      id: "focus-coding",
      label: "Tập Trung Code",
      presence_enabled: true,
      presence_status: "idle",
      presence_type: 3,
      presence_name: "Nocturne Workspace",
      presence_details: "Đang phát triển Moonys",
      presence_state: "Chế độ yên lặng",
      presence_large_image: "",
      presence_small_image: "",
      presence_application_id: "",
      presence_stream_url: "",
      presence_start_offset_seconds: 0,
      presence_buttons: [],
    },
  ];
}

export const DEFAULT_PRESETS: SiloPresencePreset[] = buildDefaultPresets(false);

const VALID_STATUSES = new Set<SiloPresenceStatus>(["online", "idle", "dnd", "invisible"]);
const VALID_TYPES = new Set<number>([0, 1, 2, 3, 4, 5]);

function defaultAppId(): string {
  return (process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID || process.env.DISCORD_CLIENT_ID || "").trim();
}

export function buildDefaultConfigDoc(docId: string = SILO_DEFAULT_DOC_ID): SiloConfigDoc {
  const isOwner = docId === SILO_DEFAULT_DOC_ID || isSiloOwnerId(docId);
  const brand = isOwner ? "Silo Zone" : "Playground";
  const presets = buildDefaultPresets(isOwner);
  return {
    _id: docId,
    id: docId,
    channel_id: "",
    auto_stream: true,
    voice_camping_enabled: true,
    voice_self_mute: false,
    voice_self_deaf: false,
    voice_self_video: false,
    auto_watch_stream: true,
    sub_accounts: [
      {
        slot: 0,
        token_enc: null,
        channel_id: "",
        voice_camping_enabled: true,
        follow_main_vc: true,
        auto_stream: false,
        voice_self_mute: true,
        voice_self_deaf: false,
        voice_self_video: false,
        auto_watch_stream: true,
      },
      {
        slot: 1,
        token_enc: null,
        channel_id: "",
        voice_camping_enabled: true,
        follow_main_vc: true,
        auto_stream: false,
        voice_self_mute: true,
        voice_self_deaf: false,
        voice_self_video: false,
        auto_watch_stream: true,
      },
    ],
    auto_stop_on_max_badge: true,
    alt_viewer_enabled: false,
    discord_token_enc: null,
    alt_token_enc: null,
    cf_cookie_enc: null,
    voice_keeper_enabled: false,
    voice_keeper_channel_id: "",
    voice_keeper_self_mute: true,
    voice_keeper_self_deaf: false,
    voice_keeper_op20_enabled: true,
    voice_keeper_token_enc: null,
    game_playtime_enabled: false,
    game_interval_minutes: 15,
    game_batch_count: 1,
    game_hours_per_game: 1,
    game_fingerprint_enc: null,
    game_fingerprint_count: 0,
    game_claim_nonce: 0,
    game_claim_count: 5,
    game_claim_hours: 1,
    presence_enabled: true,
    presence_status: "online",
    presence_type: 0,
    presence_name: "Moonys Hub",
    presence_details: `${brand} · AutoBadge 24/7`,
    presence_state: "siloneedsleep.xyz/moonys",
    presence_large_image: "",
    presence_small_image: "",
    presence_application_id: defaultAppId(),
    presence_stream_url: "",
    presence_start_offset_seconds: 0,
    presence_buttons: [{ label: "Mở Moonys Hub", url: "https://www.siloneedsleep.xyz/moonys" }],
    presets: presets.map((p) => ({
      ...p,
      presence_buttons: p.presence_buttons.map((b) => ({ ...b })),
    })),
    config_version: 1,
    updated_at: new Date(),
  };
}

function clampString(raw: unknown, maxLen: number, fallback = ""): string {
  if (typeof raw !== "string") return fallback;
  return raw.trim().slice(0, maxLen);
}

function sanitizeHttpUrl(raw: unknown, maxLen = 512): string {
  const val = clampString(raw, maxLen);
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

function sanitizePresenceImage(raw: unknown): string {
  const val = clampString(raw, 512);
  if (!val) return "";
  if (val.startsWith("mp:external/") || val.startsWith("mp:attachments/")) return val;
  if (/^https?:\/\//i.test(val)) return sanitizeHttpUrl(val, 512);
  if (/^[a-zA-Z0-9_-]{1,128}$/.test(val)) return val;
  throw new Error("Ảnh Presence phải là URL https://, mã mp:... hoặc asset key hợp lệ.");
}

async function resolvePresenceImageToDiscordMp(
  rawUrl: string,
  appId: string,
  discordTokenEnc: string | null,
): Promise<string> {
  const val = (rawUrl || "").trim();
  if (!val || val.startsWith("mp:") || !/^https?:\/\//i.test(val)) return val;

  // Discord CDN attachment links can be converted directly without any API call
  try {
    const parsed = new URL(val);
    const host = parsed.hostname.toLowerCase();
    if (
      (host === "cdn.discordapp.com" || host === "media.discordapp.net") &&
      parsed.pathname.startsWith("/attachments/")
    ) {
      return `mp:${parsed.pathname.replace(/^\/+/, "")}`;
    }
  } catch {
    return val;
  }

  if (!appId || !/^\d{17,20}$/.test(appId) || !discordTokenEnc) {
    return val;
  }

  let token = "";
  try {
    token = decryptSiloSecret(discordTokenEnc);
  } catch {
    return val;
  }
  if (!token) return val;

  try {
    const res = await fetch(
      `https://discord.com/api/v9/applications/${appId}/external-assets`,
      {
        method: "POST",
        headers: {
          Authorization: token,
          "Content-Type": "application/json",
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) discord/1.0.9253 Chrome/148.0.7778.280 Electron/42.7.1 Safari/537.36",
        },
        body: JSON.stringify({ urls: [val] }),
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!res.ok) return val;
    const items = (await res.json()) as Array<{ external_asset_path?: string }>;
    const extPath = Array.isArray(items) ? items[0]?.external_asset_path : undefined;
    if (typeof extPath === "string" && extPath.trim()) {
      return `mp:${extPath.trim()}`;
    }
  } catch {
    // Fallback cleanly to original URL if Discord proxy times out
  }
  return val;
}

function sanitizeButtons(raw: unknown): SiloPresenceButton[] {
  if (!Array.isArray(raw)) return [];
  const out: SiloPresenceButton[] = [];
  for (const item of raw.slice(0, 2)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const label = clampString(obj.label, 32);
    const url = clampString(obj.url, 512);
    if (!label && !url) continue;
    if (!label) {
      throw new Error("Nút bấm Presence thiếu nhãn hiển thị.");
    }
    const cleanUrl = sanitizeHttpUrl(url, 512);
    if (!cleanUrl) {
      throw new Error(`URL nút bấm "${label}" phải bắt đầu bằng https:// hoặc http://.`);
    }
    out.push({ label, url: cleanUrl });
  }
  return out;
}

function normalizePresenceFields(
  raw: Record<string, unknown>,
  fallback: SiloPresenceFields,
): SiloPresenceFields {
  const rawStatus = typeof raw.presence_status === "string" ? raw.presence_status.trim() : fallback.presence_status;
  const presence_status: SiloPresenceStatus = VALID_STATUSES.has(rawStatus as SiloPresenceStatus)
    ? (rawStatus as SiloPresenceStatus)
    : "online";

  const rawType = typeof raw.presence_type === "number" ? Math.trunc(raw.presence_type) : fallback.presence_type;
  const presence_type: SiloPresenceType = VALID_TYPES.has(rawType)
    ? (rawType as SiloPresenceType)
    : 0;

  const appIdRaw =
    raw.presence_application_id !== undefined
      ? clampString(raw.presence_application_id, 32)
      : fallback.presence_application_id;
  if (appIdRaw && !/^\d{17,20}$/.test(appIdRaw)) {
    throw new Error("Application ID phải là Discord Snowflake 17–20 chữ số.");
  }

  const streamUrlRaw =
    raw.presence_stream_url !== undefined
      ? clampString(raw.presence_stream_url, 256)
      : fallback.presence_stream_url;
  let presence_stream_url = "";
  if (streamUrlRaw) {
    const validStreamUrl = sanitizeHttpUrl(streamUrlRaw, 256);
    if (!validStreamUrl) {
      throw new Error("Stream URL phải là đường dẫn https:// hợp lệ.");
    }
    presence_stream_url = validStreamUrl;
  }

  const rawOffset =
    raw.presence_start_offset_seconds !== undefined
      ? Math.trunc(Number(raw.presence_start_offset_seconds))
      : fallback.presence_start_offset_seconds;
  const presence_start_offset_seconds = Number.isFinite(rawOffset)
    ? Math.max(-1, Math.min(315_360_000, rawOffset))
    : 0;

  return {
    presence_enabled:
      typeof raw.presence_enabled === "boolean"
        ? raw.presence_enabled
        : fallback.presence_enabled,
    presence_status,
    presence_type,
    presence_name:
      raw.presence_name !== undefined ? clampString(raw.presence_name, 128) : fallback.presence_name,
    presence_details:
      raw.presence_details !== undefined
        ? clampString(raw.presence_details, 128)
        : fallback.presence_details,
    presence_state:
      raw.presence_state !== undefined
        ? clampString(raw.presence_state, 128)
        : fallback.presence_state,
    presence_large_image:
      raw.presence_large_image !== undefined
        ? sanitizePresenceImage(raw.presence_large_image)
        : fallback.presence_large_image,
    presence_small_image:
      raw.presence_small_image !== undefined
        ? sanitizePresenceImage(raw.presence_small_image)
        : fallback.presence_small_image,
    presence_application_id: appIdRaw,
    presence_stream_url,
    presence_start_offset_seconds,
    presence_buttons:
      raw.presence_buttons !== undefined
        ? sanitizeButtons(raw.presence_buttons)
        : fallback.presence_buttons,
  };
}

function sanitizePresets(raw: unknown, fallback: SiloPresencePreset[]): SiloPresencePreset[] {
  if (!Array.isArray(raw)) return fallback;
  const out: SiloPresencePreset[] = [];
  const baseDefaults = buildDefaultConfigDoc();
  for (const item of raw.slice(0, 16)) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const label = clampString(obj.label, 48);
    if (!label) continue;
    const idRaw = clampString(obj.id, 48).replace(/[^a-zA-Z0-9_-]/g, "");
    const id = idRaw || `preset-${out.length + 1}`;
    const fields = normalizePresenceFields(obj, baseDefaults);
    out.push({ id, label, ...fields });
  }
  return out;
}

function hydrateConfigDoc(
  doc: Partial<SiloConfigDoc> | null,
  docId: string = SILO_DEFAULT_DOC_ID,
): SiloConfigDoc {
  const base = buildDefaultConfigDoc(docId);
  if (!doc) {
    return { ...base, _id: docId, id: docId };
  }
  const resolvedId = docId || doc._id || doc.id || SILO_DEFAULT_DOC_ID;
  const hydrated: SiloConfigDoc = {
    ...base,
    ...doc,
    _id: resolvedId,
    id: resolvedId,
    channel_id: typeof doc.channel_id === "string" ? doc.channel_id : base.channel_id,
    auto_stream: typeof doc.auto_stream === "boolean" ? doc.auto_stream : base.auto_stream,
    voice_camping_enabled:
      typeof doc.voice_camping_enabled === "boolean"
        ? doc.voice_camping_enabled
        : typeof doc.auto_stream === "boolean"
          ? doc.auto_stream
          : base.voice_camping_enabled,
    voice_self_mute:
      typeof doc.voice_self_mute === "boolean" ? doc.voice_self_mute : base.voice_self_mute,
    voice_self_deaf:
      typeof doc.voice_self_deaf === "boolean" ? doc.voice_self_deaf : base.voice_self_deaf,
    voice_self_video:
      typeof doc.voice_self_video === "boolean" ? doc.voice_self_video : base.voice_self_video,
    auto_watch_stream:
      typeof doc.auto_watch_stream === "boolean"
        ? doc.auto_watch_stream
        : base.auto_watch_stream,
    sub_accounts: [0, 1].map((slotIdx) => {
      const rawArr = Array.isArray(doc.sub_accounts) ? doc.sub_accounts : [];
      const found = rawArr.find(
        (item) => item && typeof item === "object" && Number(item.slot) === slotIdx,
      ) as Partial<SiloSubAccountConfigDoc> | undefined;
      const def = base.sub_accounts![slotIdx];
      return {
        slot: slotIdx,
        token_enc:
          typeof found?.token_enc === "string" && found.token_enc ? found.token_enc : null,
        channel_id: typeof found?.channel_id === "string" ? found.channel_id : def.channel_id,
        voice_camping_enabled:
          typeof found?.voice_camping_enabled === "boolean"
            ? found.voice_camping_enabled
            : def.voice_camping_enabled,
        follow_main_vc:
          typeof found?.follow_main_vc === "boolean" ? found.follow_main_vc : def.follow_main_vc,
        auto_stream:
          typeof found?.auto_stream === "boolean" ? found.auto_stream : def.auto_stream,
        voice_self_mute:
          typeof found?.voice_self_mute === "boolean"
            ? found.voice_self_mute
            : def.voice_self_mute,
        voice_self_deaf:
          typeof found?.voice_self_deaf === "boolean"
            ? found.voice_self_deaf
            : def.voice_self_deaf,
        voice_self_video:
          typeof found?.voice_self_video === "boolean"
            ? found.voice_self_video
            : def.voice_self_video,
        auto_watch_stream:
          typeof found?.auto_watch_stream === "boolean"
            ? found.auto_watch_stream
            : def.auto_watch_stream,
      };
    }),
    auto_stop_on_max_badge:
      typeof doc.auto_stop_on_max_badge === "boolean"
        ? doc.auto_stop_on_max_badge
        : base.auto_stop_on_max_badge,
    alt_viewer_enabled:
      typeof doc.alt_viewer_enabled === "boolean"
        ? doc.alt_viewer_enabled
        : base.alt_viewer_enabled,
    discord_token_enc:
      typeof doc.discord_token_enc === "string" && doc.discord_token_enc
        ? doc.discord_token_enc
        : null,
    alt_token_enc:
      typeof doc.alt_token_enc === "string" && doc.alt_token_enc ? doc.alt_token_enc : null,
    cf_cookie_enc:
      typeof doc.cf_cookie_enc === "string" && doc.cf_cookie_enc ? doc.cf_cookie_enc : null,
    voice_keeper_enabled:
      typeof doc.voice_keeper_enabled === "boolean"
        ? doc.voice_keeper_enabled
        : base.voice_keeper_enabled,
    voice_keeper_channel_id:
      typeof doc.voice_keeper_channel_id === "string"
        ? doc.voice_keeper_channel_id
        : base.voice_keeper_channel_id,
    voice_keeper_self_mute:
      typeof doc.voice_keeper_self_mute === "boolean"
        ? doc.voice_keeper_self_mute
        : base.voice_keeper_self_mute,
    voice_keeper_self_deaf:
      typeof doc.voice_keeper_self_deaf === "boolean"
        ? doc.voice_keeper_self_deaf
        : base.voice_keeper_self_deaf,
    voice_keeper_op20_enabled:
      typeof doc.voice_keeper_op20_enabled === "boolean"
        ? doc.voice_keeper_op20_enabled
        : base.voice_keeper_op20_enabled,
    voice_keeper_token_enc:
      typeof doc.voice_keeper_token_enc === "string" && doc.voice_keeper_token_enc
        ? doc.voice_keeper_token_enc
        : null,
    game_playtime_enabled:
      typeof doc.game_playtime_enabled === "boolean"
        ? doc.game_playtime_enabled
        : base.game_playtime_enabled,
    game_interval_minutes:
      typeof doc.game_interval_minutes === "number" && Number.isFinite(doc.game_interval_minutes)
        ? Math.max(1, Math.min(120, Math.trunc(doc.game_interval_minutes)))
        : base.game_interval_minutes,
    game_batch_count:
      typeof doc.game_batch_count === "number" && Number.isFinite(doc.game_batch_count)
        ? Math.max(1, Math.min(250, Math.trunc(doc.game_batch_count)))
        : base.game_batch_count,
    game_hours_per_game:
      typeof doc.game_hours_per_game === "number" && Number.isFinite(doc.game_hours_per_game)
        ? Math.max(0.25, Math.min(48, Number(doc.game_hours_per_game)))
        : base.game_hours_per_game,
    game_fingerprint_enc:
      typeof doc.game_fingerprint_enc === "string" && doc.game_fingerprint_enc
        ? doc.game_fingerprint_enc
        : null,
    game_fingerprint_count:
      typeof doc.game_fingerprint_count === "number" && Number.isFinite(doc.game_fingerprint_count)
        ? Math.max(0, Math.trunc(doc.game_fingerprint_count))
        : doc.game_fingerprint_enc
          ? 1
          : 0,
    game_claim_nonce:
      typeof doc.game_claim_nonce === "number" && Number.isFinite(doc.game_claim_nonce)
        ? Math.max(0, Math.trunc(doc.game_claim_nonce))
        : 0,
    game_claim_count:
      typeof doc.game_claim_count === "number" && Number.isFinite(doc.game_claim_count)
        ? Math.max(1, Math.min(500, Math.trunc(doc.game_claim_count)))
        : base.game_claim_count,
    game_claim_hours:
      typeof doc.game_claim_hours === "number" && Number.isFinite(doc.game_claim_hours)
        ? Math.max(0.25, Math.min(48, Number(doc.game_claim_hours)))
        : base.game_claim_hours,
    presence_enabled:
      typeof doc.presence_enabled === "boolean" ? doc.presence_enabled : base.presence_enabled,
    presence_status: VALID_STATUSES.has(doc.presence_status as SiloPresenceStatus)
      ? (doc.presence_status as SiloPresenceStatus)
      : base.presence_status,
    presence_type: VALID_TYPES.has(Number(doc.presence_type))
      ? (Number(doc.presence_type) as SiloPresenceType)
      : base.presence_type,
    presence_name:
      typeof doc.presence_name === "string" ? doc.presence_name : base.presence_name,
    presence_details:
      typeof doc.presence_details === "string" ? doc.presence_details : base.presence_details,
    presence_state:
      typeof doc.presence_state === "string" ? doc.presence_state : base.presence_state,
    presence_large_image:
      typeof doc.presence_large_image === "string"
        ? doc.presence_large_image
        : base.presence_large_image,
    presence_small_image:
      typeof doc.presence_small_image === "string"
        ? doc.presence_small_image
        : base.presence_small_image,
    presence_application_id:
      typeof doc.presence_application_id === "string"
        ? doc.presence_application_id
        : base.presence_application_id,
    presence_stream_url:
      typeof doc.presence_stream_url === "string"
        ? doc.presence_stream_url
        : base.presence_stream_url,
    presence_start_offset_seconds:
      typeof doc.presence_start_offset_seconds === "number" &&
      Number.isFinite(doc.presence_start_offset_seconds)
        ? Math.max(-1, Math.min(315_360_000, Math.trunc(doc.presence_start_offset_seconds)))
        : base.presence_start_offset_seconds,
    presence_buttons: Array.isArray(doc.presence_buttons)
      ? doc.presence_buttons.slice(0, 2).map((b) => ({
          label: typeof b?.label === "string" ? b.label : "",
          url: typeof b?.url === "string" ? b.url : "",
        }))
      : base.presence_buttons,
    presets: Array.isArray(doc.presets) ? doc.presets : base.presets,
    config_version:
      typeof doc.config_version === "number" && Number.isFinite(doc.config_version)
        ? Math.max(1, Math.trunc(doc.config_version))
        : 1,
    updated_at: doc.updated_at instanceof Date ? doc.updated_at : new Date(),
  };

  const brand =
    resolvedId === SILO_DEFAULT_DOC_ID || isSiloOwnerId(resolvedId) ? "Silo Zone" : "Playground";
  const defaultEngine = buildDefaultPresenceEngineFromLegacy(hydrated, brand);
  hydrated.presence_engine = doc.presence_engine
    ? sanitizePresenceEngine(doc.presence_engine, defaultEngine)
    : defaultEngine;

  return hydrated;
}

export function buildPublicStatusFromDocs(
  configDocRaw: Partial<SiloConfigDoc> | null,
  statusDocRaw: Partial<SiloStatusDoc> | null,
  nowMs = Date.now(),
): PublicSiloZoneStatus {
  const cfg = hydrateConfigDoc(configDocRaw);
  const lastHb =
    statusDocRaw?.last_heartbeat_at instanceof Date
      ? statusDocRaw.last_heartbeat_at
      : statusDocRaw?.last_heartbeat_at
        ? new Date(statusDocRaw.last_heartbeat_at)
        : null;
  const validLastHb = lastHb && !Number.isNaN(lastHb.getTime()) ? lastHb : null;

  const effective = computeEffectiveLiveState({
    isOnline: Boolean(statusDocRaw?.is_online),
    streamActive: Boolean(statusDocRaw?.stream_active),
    viewers: Number(statusDocRaw?.viewers ?? 0),
    lastHeartbeatAt: validLastHb,
    nowMs,
  });

  const totalHours =
    typeof statusDocRaw?.total_stream_hours === "number" &&
    Number.isFinite(statusDocRaw.total_stream_hours)
      ? Math.max(0, statusDocRaw.total_stream_hours)
      : 0;
  const countedSessionSeconds = effective.isOnline
    ? Math.max(0, Math.trunc(Number(statusDocRaw?.counted_session_seconds ?? 0)))
    : 0;

  const snap = statusDocRaw?.current_presence ?? null;
  const useSnap = Boolean(effective.isOnline && snap && typeof snap === "object");

  const presenceStatusRaw = useSnap ? snap?.presence_status : cfg.presence_status;
  const presenceTypeRaw = useSnap ? snap?.presence_type : cfg.presence_type;

  const presence: PublicSiloZoneStatus["presence"] = {
    presence_enabled: useSnap
      ? typeof snap?.presence_enabled === "boolean"
        ? snap.presence_enabled
        : cfg.presence_enabled
      : cfg.presence_enabled,
    presence_status: VALID_STATUSES.has(presenceStatusRaw as SiloPresenceStatus)
      ? (presenceStatusRaw as SiloPresenceStatus)
      : cfg.presence_status,
    presence_type: VALID_TYPES.has(Number(presenceTypeRaw))
      ? (Number(presenceTypeRaw) as SiloPresenceType)
      : cfg.presence_type,
    presence_name:
      useSnap && typeof snap?.presence_name === "string"
        ? snap.presence_name
        : cfg.presence_name,
    presence_details:
      useSnap && typeof snap?.presence_details === "string"
        ? snap.presence_details
        : cfg.presence_details,
    presence_state:
      useSnap && typeof snap?.presence_state === "string"
        ? snap.presence_state
        : cfg.presence_state,
    presence_large_image:
      useSnap && typeof snap?.presence_large_image === "string"
        ? snap.presence_large_image
        : cfg.presence_large_image,
    presence_small_image:
      useSnap && typeof snap?.presence_small_image === "string"
        ? snap.presence_small_image
        : cfg.presence_small_image,
    presence_application_id:
      useSnap && typeof snap?.presence_application_id === "string"
        ? snap.presence_application_id
        : cfg.presence_application_id,
    presence_stream_url:
      useSnap && typeof snap?.presence_stream_url === "string"
        ? snap.presence_stream_url
        : cfg.presence_stream_url,
    presence_start_offset_seconds:
      useSnap &&
      typeof snap?.presence_start_offset_seconds === "number" &&
      Number.isFinite(snap.presence_start_offset_seconds)
        ? Math.max(-1, Math.min(315_360_000, Math.trunc(snap.presence_start_offset_seconds)))
        : cfg.presence_start_offset_seconds,
    presence_buttons:
      useSnap && Array.isArray(snap?.presence_buttons)
        ? snap.presence_buttons.slice(0, 2)
        : cfg.presence_buttons,
    user_id: typeof snap?.user_id === "string" ? snap.user_id : null,
    user_tag: typeof snap?.user_tag === "string" ? snap.user_tag : null,
    display_name: typeof snap?.display_name === "string" ? snap.display_name : null,
    avatar_url: typeof snap?.avatar_url === "string" ? snap.avatar_url : null,
    started_at: effective.isOnline && typeof snap?.started_at === "string" ? snap.started_at : null,
    active_rich_mode:
      useSnap && typeof snap?.active_rich_mode === "string"
        ? (snap.active_rich_mode as SiloPresenceMode)
        : cfg.presence_engine?.rich_mode ?? null,
    active_rich_slot_name:
      useSnap && typeof snap?.active_rich_slot_name === "string"
        ? snap.active_rich_slot_name
        : null,
    active_status_text:
      useSnap && typeof snap?.active_status_text === "string" ? snap.active_status_text : null,
    active_status_emoji:
      useSnap && typeof snap?.active_status_emoji === "string" ? snap.active_status_emoji : null,
    large_text: useSnap && typeof snap?.large_text === "string" ? snap.large_text : null,
    small_text: useSnap && typeof snap?.small_text === "string" ? snap.small_text : null,
    party_size:
      useSnap && typeof snap?.party_size === "number" && Number.isFinite(snap.party_size)
        ? Math.max(0, Math.trunc(snap.party_size))
        : null,
    party_max:
      useSnap && typeof snap?.party_max === "number" && Number.isFinite(snap.party_max)
        ? Math.max(0, Math.trunc(snap.party_max))
        : null,
    platform: useSnap && typeof snap?.platform === "string" ? snap.platform : null,
    end_at: effective.isOnline && typeof snap?.end_at === "string" ? snap.end_at : null,
  };

  const totalGameHours =
    typeof statusDocRaw?.total_game_hours === "number" &&
    Number.isFinite(statusDocRaw.total_game_hours)
      ? Math.max(0, statusDocRaw.total_game_hours)
      : 0;
  const totalGamesClaimed = Math.max(
    0,
    Math.trunc(Number(statusDocRaw?.total_games_claimed ?? 0) || 0),
  );
  const lastGameSync =
    statusDocRaw?.last_game_sync_at instanceof Date
      ? statusDocRaw.last_game_sync_at
      : statusDocRaw?.last_game_sync_at
        ? new Date(statusDocRaw.last_game_sync_at)
        : null;
  const validLastGameSync =
    lastGameSync && !Number.isNaN(lastGameSync.getTime()) ? lastGameSync : null;

  return {
    live_state: effective.liveState,
    is_online: effective.isOnline,
    stream_active: effective.streamActive,
    viewers: effective.viewers,
    counted_session_seconds: countedSessionSeconds,
    total_stream_hours: Math.round(totalHours * 1000) / 1000,
    alt_viewer_online: effective.isOnline
      ? Boolean(statusDocRaw?.voice_keeper_online ?? statusDocRaw?.alt_viewer_online)
      : false,
    voice_keeper_enabled: cfg.voice_keeper_enabled,
    voice_keeper_op20_enabled: cfg.voice_keeper_op20_enabled,
    voice_keeper_online: effective.isOnline ? Boolean(statusDocRaw?.voice_keeper_online) : false,
    voice_keeper_watching_stream: effective.isOnline
      ? Boolean(statusDocRaw?.voice_keeper_watching_stream)
      : false,
    voice_keeper_user_tag:
      typeof statusDocRaw?.voice_keeper_user_tag === "string" &&
      statusDocRaw.voice_keeper_user_tag.trim()
        ? statusDocRaw.voice_keeper_user_tag.trim().slice(0, 64)
        : null,
    voice_keeper_channel_id: cfg.voice_keeper_channel_id || cfg.channel_id,
    voice_keeper_channel_name:
      typeof statusDocRaw?.voice_keeper_channel_name === "string" &&
      statusDocRaw.voice_keeper_channel_name.trim()
        ? statusDocRaw.voice_keeper_channel_name.trim().slice(0, 100)
        : null,
    voice_keeper_error:
      typeof statusDocRaw?.voice_keeper_error === "string" &&
      statusDocRaw.voice_keeper_error.trim()
        ? statusDocRaw.voice_keeper_error.trim().slice(0, 300)
        : null,
    channel_id:
      effective.isOnline && typeof snap?.channel_id === "string" && snap.channel_id
        ? snap.channel_id
        : cfg.channel_id,
    channel_name:
      typeof snap?.channel_name === "string" && snap.channel_name ? snap.channel_name : null,
    voice_connected: effective.isOnline
      ? Boolean(statusDocRaw?.voice_connected ?? effective.streamActive)
      : false,
    voice_joined_at:
      effective.isOnline && statusDocRaw?.voice_joined_at
        ? (statusDocRaw.voice_joined_at instanceof Date
            ? statusDocRaw.voice_joined_at.toISOString()
            : typeof statusDocRaw.voice_joined_at === "string"
              ? statusDocRaw.voice_joined_at
              : null)
        : null,
    voice_guild_name:
      typeof statusDocRaw?.voice_guild_name === "string" && statusDocRaw.voice_guild_name.trim()
        ? statusDocRaw.voice_guild_name.trim().slice(0, 100)
        : null,
    voice_camping_enabled: cfg.voice_camping_enabled,
    voice_self_mute: cfg.voice_self_mute,
    voice_self_deaf: cfg.voice_self_deaf,
    voice_self_video: cfg.voice_self_video,
    auto_watch_stream: cfg.auto_watch_stream,
    watching_stream: effective.isOnline ? Boolean(statusDocRaw?.watching_stream) : false,
    watching_stream_key:
      effective.isOnline && typeof statusDocRaw?.watching_stream_key === "string"
        ? statusDocRaw.watching_stream_key.slice(0, 128)
        : null,
    available_voice_channels: Array.isArray(statusDocRaw?.available_voice_channels)
      ? statusDocRaw.available_voice_channels.slice(0, 200)
      : [],
    sub_accounts: (cfg.sub_accounts ?? []).slice(0, 2).map((subCfg) => {
      const rawSubs = Array.isArray(statusDocRaw?.sub_statuses) ? statusDocRaw.sub_statuses : [];
      const st = rawSubs.find(
        (s) => s && typeof s === "object" && Number(s.slot) === subCfg.slot,
      );
      const subOnline = effective.isOnline ? Boolean(st?.is_online) : false;
      return {
        slot: subCfg.slot,
        has_token: Boolean(subCfg.token_enc),
        is_online: subOnline,
        voice_connected: subOnline ? Boolean(st?.voice_connected) : false,
        voice_joined_at:
          subOnline && typeof st?.voice_joined_at === "string" ? st.voice_joined_at : null,
        voice_guild_name:
          typeof st?.voice_guild_name === "string" && st.voice_guild_name.trim()
            ? st.voice_guild_name.trim().slice(0, 100)
            : null,
        channel_id:
          subOnline && typeof st?.channel_id === "string" && st.channel_id
            ? st.channel_id
            : subCfg.channel_id,
        channel_name:
          typeof st?.channel_name === "string" && st.channel_name ? st.channel_name : null,
        stream_active: subOnline ? Boolean(st?.stream_active) : false,
        watching_stream: subOnline ? Boolean(st?.watching_stream) : false,
        watching_stream_key:
          subOnline && typeof st?.watching_stream_key === "string"
            ? st.watching_stream_key.slice(0, 128)
            : null,
        viewers: subOnline ? Math.max(0, Math.trunc(Number(st?.viewers ?? 0) || 0)) : 0,
        user_id: typeof st?.user_id === "string" ? st.user_id : null,
        user_tag: typeof st?.user_tag === "string" ? st.user_tag : null,
        display_name: typeof st?.display_name === "string" ? st.display_name : null,
        avatar_url: typeof st?.avatar_url === "string" ? st.avatar_url : null,
        last_error:
          typeof st?.last_error === "string" && st.last_error.trim()
            ? st.last_error.trim().slice(0, 300)
            : null,
        available_voice_channels: Array.isArray(st?.available_voice_channels)
          ? st.available_voice_channels.slice(0, 200)
          : [],
        voice_camping_enabled: subCfg.voice_camping_enabled,
        follow_main_vc: subCfg.follow_main_vc,
        auto_stream: subCfg.auto_stream,
        voice_self_mute: subCfg.voice_self_mute,
        voice_self_deaf: subCfg.voice_self_deaf,
        voice_self_video: subCfg.voice_self_video,
        auto_watch_stream: subCfg.auto_watch_stream,
      };
    }),
    last_error:
      typeof statusDocRaw?.last_error === "string" && statusDocRaw.last_error.trim()
        ? statusDocRaw.last_error.trim().slice(0, 300)
        : null,
    last_heartbeat_at: validLastHb ? validLastHb.toISOString() : null,
    heartbeat_age_seconds: effective.heartbeatAgeSeconds,
    config_version: cfg.config_version,
    auto_stream: cfg.auto_stream,
    auto_stop_on_max_badge: cfg.auto_stop_on_max_badge,
    alt_viewer_enabled: cfg.alt_viewer_enabled,
    game_playtime_enabled: cfg.game_playtime_enabled,
    game_active: effective.isOnline ? Boolean(statusDocRaw?.game_active) : false,
    total_game_hours: Math.round(totalGameHours * 100) / 100,
    total_games_claimed: totalGamesClaimed,
    last_game_name:
      typeof statusDocRaw?.last_game_name === "string" && statusDocRaw.last_game_name.trim()
        ? statusDocRaw.last_game_name.trim().slice(0, 128)
        : null,
    last_game_sync_at: validLastGameSync ? validLastGameSync.toISOString() : null,
    last_game_error:
      typeof statusDocRaw?.last_game_error === "string" && statusDocRaw.last_game_error.trim()
        ? statusDocRaw.last_game_error.trim().slice(0, 300)
        : null,
    game_tier_progress: computeGameTierProgress(totalGameHours),
    profile_badges: Array.isArray(statusDocRaw?.profile_badges)
      ? statusDocRaw.profile_badges.slice(0, 30)
      : [],
    presence,
    presence_engine: cfg.presence_engine!,
    tier_progress: computeStreamTierProgress(totalHours),
    server_time: new Date(nowMs).toISOString(),
  };
}

let legacyMigratedOwner: string | null = null;

function resolveSiloDocId(userId?: string): string {
  const cleaned = String(userId ?? "").trim();
  return cleaned || getSiloOwnerId();
}

export async function migrateLegacyDefaultDocIfNeeded(docId: string, db: Db): Promise<void> {
  if (!isSiloOwnerId(docId) || legacyMigratedOwner === docId) return;
  const configs = db.collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION);
  const statuses = db.collection<SiloStatusDoc>(SILO_STATUS_COLLECTION);

  const [ownerCfg, legacyCfg] = await Promise.all([
    configs.findOne({ _id: docId }, { projection: { _id: 1 } }),
    configs.findOne({ _id: SILO_DEFAULT_DOC_ID }),
  ]);
  if (!ownerCfg && legacyCfg) {
    const { _id: _omit, ...rest } = legacyCfg;
    await configs.updateOne(
      { _id: docId },
      { $setOnInsert: { ...rest, id: docId } },
      { upsert: true },
    );
  }

  const [ownerSt, legacySt] = await Promise.all([
    statuses.findOne({ _id: docId }, { projection: { _id: 1 } }),
    statuses.findOne({ _id: SILO_DEFAULT_DOC_ID }),
  ]);
  if (!ownerSt && legacySt) {
    const { _id: _omit, ...rest } = legacySt;
    await statuses.updateOne(
      { _id: docId },
      { $setOnInsert: { ...rest, id: docId } },
      { upsert: true },
    );
  }

  legacyMigratedOwner = docId;
}

export async function getPublicSiloZoneStatus(
  dbArg?: Db,
  userId?: string,
): Promise<PublicSiloZoneStatus> {
  const db = dbArg ?? (await moonysDb());
  const docId = resolveSiloDocId(userId);
  await migrateLegacyDefaultDocIfNeeded(docId, db);
  const [configDoc, statusDoc] = await Promise.all([
    db.collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION).findOne(
      { _id: docId },
      {
        projection: {
          discord_token_enc: 0,
          alt_token_enc: 0,
          voice_keeper_token_enc: 0,
          cf_cookie_enc: 0,
          game_fingerprint_enc: 0,
        },
      },
    ),
    db
      .collection<SiloStatusDoc>(SILO_STATUS_COLLECTION)
      .findOne({ _id: docId }),
  ]);
  return buildPublicStatusFromDocs(configDoc, statusDoc);
}

export async function getAdminSiloZoneConfig(
  dbArg?: Db,
  userId?: string,
): Promise<AdminSiloZoneConfig> {
  const db = dbArg ?? (await moonysDb());
  const docId = resolveSiloDocId(userId);
  await migrateLegacyDefaultDocIfNeeded(docId, db);
  const [rawCfg, statusDoc] = await Promise.all([
    db
      .collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION)
      .findOne({ _id: docId }),
    db
      .collection<SiloStatusDoc>(SILO_STATUS_COLLECTION)
      .findOne(
        { _id: docId },
        { projection: { total_stream_hours: 1, total_game_hours: 1, total_games_claimed: 1 } },
      ),
  ]);
  const cfg = hydrateConfigDoc(rawCfg);
  const totalHours =
    typeof statusDoc?.total_stream_hours === "number" &&
    Number.isFinite(statusDoc.total_stream_hours)
      ? Math.max(0, statusDoc.total_stream_hours)
      : 0;
  const totalGameHours =
    typeof statusDoc?.total_game_hours === "number" &&
    Number.isFinite(statusDoc.total_game_hours)
      ? Math.max(0, statusDoc.total_game_hours)
      : 0;
  const totalGamesClaimed = Math.max(
    0,
    Math.trunc(Number(statusDoc?.total_games_claimed ?? 0) || 0),
  );

  return {
    channel_id: cfg.channel_id,
    auto_stream: cfg.auto_stream,
    voice_camping_enabled: cfg.voice_camping_enabled,
    voice_self_mute: cfg.voice_self_mute,
    voice_self_deaf: cfg.voice_self_deaf,
    voice_self_video: cfg.voice_self_video,
    auto_watch_stream: cfg.auto_watch_stream,
    sub_accounts: (cfg.sub_accounts ?? []).slice(0, 2).map((s) => ({
      slot: s.slot,
      has_token: Boolean(s.token_enc),
      channel_id: s.channel_id,
      voice_camping_enabled: s.voice_camping_enabled,
      follow_main_vc: s.follow_main_vc,
      auto_stream: s.auto_stream,
      voice_self_mute: s.voice_self_mute,
      voice_self_deaf: s.voice_self_deaf,
      voice_self_video: s.voice_self_video,
      auto_watch_stream: s.auto_watch_stream,
    })),
    auto_stop_on_max_badge: cfg.auto_stop_on_max_badge,
    alt_viewer_enabled: cfg.alt_viewer_enabled,
    voice_keeper_enabled: cfg.voice_keeper_enabled,
    voice_keeper_channel_id: cfg.voice_keeper_channel_id,
    voice_keeper_self_mute: cfg.voice_keeper_self_mute,
    voice_keeper_self_deaf: cfg.voice_keeper_self_deaf,
    voice_keeper_op20_enabled: cfg.voice_keeper_op20_enabled,
    has_token: Boolean(cfg.discord_token_enc),
    has_alt_token: Boolean(cfg.alt_token_enc),
    has_voice_keeper_token: Boolean(cfg.voice_keeper_token_enc),
    has_cookie: Boolean(cfg.cf_cookie_enc),
    has_fingerprint: Boolean(cfg.game_fingerprint_enc),
    fingerprint_count: cfg.game_fingerprint_enc ? Math.max(1, cfg.game_fingerprint_count ?? 1) : 0,
    game_playtime_enabled: cfg.game_playtime_enabled,
    game_interval_minutes: cfg.game_interval_minutes,
    game_batch_count: cfg.game_batch_count,
    game_hours_per_game: cfg.game_hours_per_game,
    game_claim_nonce: cfg.game_claim_nonce,
    game_claim_count: cfg.game_claim_count,
    game_claim_hours: cfg.game_claim_hours,
    total_game_hours: Math.round(totalGameHours * 100) / 100,
    total_games_claimed: totalGamesClaimed,
    presence_enabled: cfg.presence_enabled,
    presence_status: cfg.presence_status,
    presence_type: cfg.presence_type,
    presence_name: cfg.presence_name,
    presence_details: cfg.presence_details,
    presence_state: cfg.presence_state,
    presence_large_image: cfg.presence_large_image,
    presence_small_image: cfg.presence_small_image,
    presence_application_id: cfg.presence_application_id,
    presence_stream_url: cfg.presence_stream_url,
    presence_start_offset_seconds: cfg.presence_start_offset_seconds,
    presence_buttons: cfg.presence_buttons,
    presets: cfg.presets,
    presence_engine: cfg.presence_engine!,
    config_version: cfg.config_version,
    updated_at: cfg.updated_at.toISOString(),
    total_stream_hours: Math.round(totalHours * 1000) / 1000,
  };
}

export async function updateAdminSiloZoneConfig(
  input: unknown,
  dbArg?: Db,
  userId?: string,
): Promise<AdminSiloZoneConfig> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Dữ liệu cấu hình không hợp lệ.");
  }
  const body = input as Record<string, unknown>;
  const db = dbArg ?? (await moonysDb());
  const docId = resolveSiloDocId(userId);
  await migrateLegacyDefaultDocIfNeeded(docId, db);
  const configs = db.collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION);
  const existing = hydrateConfigDoc(await configs.findOne({ _id: docId }));

  let channel_id = existing.channel_id;
  if (body.channel_id !== undefined) {
    const extracted = extractDiscordSnowflake(clampString(body.channel_id, 200));
    if (extracted && !/^\d{17,20}$/.test(extracted)) {
      throw new Error("Channel ID phải là Discord Snowflake 17–20 chữ số hoặc link kênh thoại.");
    }
    channel_id = extracted;
  }

  const auto_stream =
    typeof body.auto_stream === "boolean" ? body.auto_stream : existing.auto_stream;
  const auto_stop_on_max_badge =
    typeof body.auto_stop_on_max_badge === "boolean"
      ? body.auto_stop_on_max_badge
      : existing.auto_stop_on_max_badge;
  const alt_viewer_enabled =
    typeof body.alt_viewer_enabled === "boolean"
      ? body.alt_viewer_enabled
      : existing.alt_viewer_enabled;

  let voice_keeper_channel_id = existing.voice_keeper_channel_id;
  if (body.voice_keeper_channel_id !== undefined) {
    const extracted = extractDiscordSnowflake(clampString(body.voice_keeper_channel_id, 200));
    if (extracted && !/^\d{17,20}$/.test(extracted)) {
      throw new Error(
        "Voice Keeper Channel ID phải là Discord Snowflake 17–20 chữ số hoặc link kênh thoại.",
      );
    }
    voice_keeper_channel_id = extracted;
  }

  const voice_keeper_enabled =
    typeof body.voice_keeper_enabled === "boolean"
      ? body.voice_keeper_enabled
      : existing.voice_keeper_enabled;
  const voice_keeper_self_mute =
    typeof body.voice_keeper_self_mute === "boolean"
      ? body.voice_keeper_self_mute
      : existing.voice_keeper_self_mute;
  const voice_keeper_self_deaf =
    typeof body.voice_keeper_self_deaf === "boolean"
      ? body.voice_keeper_self_deaf
      : existing.voice_keeper_self_deaf;
  const voice_keeper_op20_enabled =
    typeof body.voice_keeper_op20_enabled === "boolean"
      ? body.voice_keeper_op20_enabled
      : existing.voice_keeper_op20_enabled;

  const voice_camping_enabled =
    typeof body.voice_camping_enabled === "boolean"
      ? body.voice_camping_enabled
      : existing.voice_camping_enabled;
  const voice_self_mute =
    typeof body.voice_self_mute === "boolean"
      ? body.voice_self_mute
      : existing.voice_self_mute;
  const voice_self_deaf =
    typeof body.voice_self_deaf === "boolean"
      ? body.voice_self_deaf
      : existing.voice_self_deaf;
  const voice_self_video =
    typeof body.voice_self_video === "boolean"
      ? body.voice_self_video
      : existing.voice_self_video;
  const auto_watch_stream =
    typeof body.auto_watch_stream === "boolean"
      ? body.auto_watch_stream
      : existing.auto_watch_stream;

  const existingSubs = existing.sub_accounts ?? [];
  const sub_accounts: SiloSubAccountConfigDoc[] = [0, 1].map((slotIdx) => {
    const prev = existingSubs.find((s) => s.slot === slotIdx) ?? {
      slot: slotIdx,
      token_enc: null,
      channel_id: "",
      voice_camping_enabled: true,
      follow_main_vc: true,
      auto_stream: false,
      voice_self_mute: true,
      voice_self_deaf: false,
      voice_self_video: false,
      auto_watch_stream: true,
    };
    const incomingList = Array.isArray(body.sub_accounts) ? body.sub_accounts : [];
    const inc = incomingList.find(
      (item): item is Record<string, unknown> =>
        Boolean(item && typeof item === "object" && Number((item as Record<string, unknown>).slot) === slotIdx),
    );
    if (!inc) return prev;

    let token_enc = prev.token_enc;
    if (inc.clear_token === true) {
      token_enc = null;
    } else if (typeof inc.token === "string" && inc.token.trim().length > 0) {
      const rawTok = inc.token.trim().replace(/^["']+|["']+$/g, "").trim();
      if (rawTok.length > 512) throw new Error(`Token Acc phụ #${slotIdx + 1} quá dài.`);
      token_enc = encryptSiloSecret(rawTok);
    }

    let subChannelId = prev.channel_id;
    if (inc.channel_id !== undefined) {
      const extracted = extractDiscordSnowflake(clampString(inc.channel_id, 200));
      if (extracted && !/^\d{17,20}$/.test(extracted)) {
        throw new Error(`Channel ID Acc phụ #${slotIdx + 1} không hợp lệ.`);
      }
      subChannelId = extracted;
    }

    return {
      slot: slotIdx,
      token_enc,
      channel_id: subChannelId,
      voice_camping_enabled:
        typeof inc.voice_camping_enabled === "boolean"
          ? inc.voice_camping_enabled
          : prev.voice_camping_enabled,
      follow_main_vc:
        typeof inc.follow_main_vc === "boolean" ? inc.follow_main_vc : prev.follow_main_vc,
      auto_stream: typeof inc.auto_stream === "boolean" ? inc.auto_stream : prev.auto_stream,
      voice_self_mute:
        typeof inc.voice_self_mute === "boolean" ? inc.voice_self_mute : prev.voice_self_mute,
      voice_self_deaf:
        typeof inc.voice_self_deaf === "boolean" ? inc.voice_self_deaf : prev.voice_self_deaf,
      voice_self_video:
        typeof inc.voice_self_video === "boolean" ? inc.voice_self_video : prev.voice_self_video,
      auto_watch_stream:
        typeof inc.auto_watch_stream === "boolean"
          ? inc.auto_watch_stream
          : prev.auto_watch_stream,
    };
  });

  const baseEngine =
    existing.presence_engine ??
    buildDefaultPresenceEngineFromLegacy(
      existing,
      isSiloOwnerId(docId) ? "Silo Zone" : "Playground",
    );
  const rawEngine =
    body.presence_engine !== undefined
      ? sanitizePresenceEngine(body.presence_engine, baseEngine)
      : null;

  const presence = rawEngine
    ? projectLegacyFieldsFromEngine(rawEngine)
    : normalizePresenceFields(body, existing);
  const presets = sanitizePresets(body.presets, existing.presets);

  let discord_token_enc = existing.discord_token_enc;
  if (body.clear_discord_token === true) {
    discord_token_enc = null;
  } else if (typeof body.discord_token === "string" && body.discord_token.trim().length > 0) {
    const raw = body.discord_token.trim();
    if (raw.length > 512) throw new Error("Main Discord Token quá dài.");
    discord_token_enc = encryptSiloSecret(raw);
  }

  let alt_token_enc = existing.alt_token_enc;
  if (body.clear_alt_token === true) {
    alt_token_enc = null;
  } else if (typeof body.alt_token === "string" && body.alt_token.trim().length > 0) {
    const raw = body.alt_token.trim();
    if (raw.length > 512) throw new Error("Alt Viewer Token quá dài.");
    alt_token_enc = encryptSiloSecret(raw);
  }

  let voice_keeper_token_enc = existing.voice_keeper_token_enc;
  if (body.clear_voice_keeper_token === true) {
    voice_keeper_token_enc = null;
  } else if (
    typeof body.voice_keeper_token === "string" &&
    body.voice_keeper_token.trim().length > 0
  ) {
    const raw = body.voice_keeper_token.trim();
    if (raw.length > 512) throw new Error("Voice Keeper Discord Token quá dài.");
    voice_keeper_token_enc = encryptSiloSecret(raw);
  }

  let cf_cookie_enc = existing.cf_cookie_enc;
  if (body.clear_cf_cookie === true) {
    cf_cookie_enc = null;
  } else if (typeof body.cf_cookie === "string" && body.cf_cookie.trim().length > 0) {
    const raw = body.cf_cookie.trim();
    if (raw.length > 4096) throw new Error("Cookie cf_clearance quá dài.");
    cf_cookie_enc = encryptSiloSecret(raw);
  }

  let game_fingerprint_enc = existing.game_fingerprint_enc;
  let game_fingerprint_count = existing.game_fingerprint_enc
    ? Math.max(1, existing.game_fingerprint_count ?? 1)
    : 0;
  if (body.clear_game_fingerprint === true) {
    game_fingerprint_enc = null;
    game_fingerprint_count = 0;
  } else if (
    typeof body.game_fingerprint === "string" &&
    body.game_fingerprint.trim().length > 0
  ) {
    const lines = Array.from(
      new Set(
        body.game_fingerprint
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter((line) => line.length > 0),
      ),
    ).slice(0, 20);
    if (lines.length === 0) {
      game_fingerprint_enc = null;
      game_fingerprint_count = 0;
    } else {
      for (const line of lines) {
        if (line.length > 1024) {
          throw new Error("Mỗi chuỗi Executable Fingerprint tối đa 1024 ký tự.");
        }
      }
      game_fingerprint_enc = encryptSiloSecret(lines.join("\n"));
      game_fingerprint_count = lines.length;
    }
  }

  const game_playtime_enabled =
    typeof body.game_playtime_enabled === "boolean"
      ? body.game_playtime_enabled
      : existing.game_playtime_enabled;

  const game_interval_minutes =
    body.game_interval_minutes !== undefined
      ? Math.max(1, Math.min(120, Math.trunc(Number(body.game_interval_minutes) || 15)))
      : existing.game_interval_minutes;

  const game_batch_count =
    body.game_batch_count !== undefined
      ? Math.max(1, Math.min(250, Math.trunc(Number(body.game_batch_count) || 1)))
      : existing.game_batch_count;

  const game_hours_per_game =
    body.game_hours_per_game !== undefined
      ? Math.max(0.25, Math.min(48, Number(body.game_hours_per_game) || 1))
      : existing.game_hours_per_game;

  const game_claim_count =
    body.game_claim_count !== undefined
      ? Math.max(1, Math.min(500, Math.trunc(Number(body.game_claim_count) || 5)))
      : existing.game_claim_count;

  const game_claim_hours =
    body.game_claim_hours !== undefined
      ? Math.max(0.25, Math.min(48, Number(body.game_claim_hours) || 1))
      : existing.game_claim_hours;

  const game_claim_nonce =
    body.trigger_game_claim === true
      ? existing.game_claim_nonce + 1
      : existing.game_claim_nonce;

  const [resolvedLargeImage, resolvedSmallImage] = await Promise.all([
    resolvePresenceImageToDiscordMp(
      presence.presence_large_image,
      presence.presence_application_id,
      discord_token_enc,
    ),
    resolvePresenceImageToDiscordMp(
      presence.presence_small_image,
      presence.presence_application_id,
      discord_token_enc,
    ),
  ]);
  const resolvedPresence: SiloPresenceFields = {
    ...presence,
    presence_large_image: resolvedLargeImage,
    presence_small_image: resolvedSmallImage,
  };

  let resolvedEngine: SiloPresenceEngineConfig = rawEngine ?? baseEngine;
  if (!rawEngine) {
    // Keep legacy-only callers synced into the engine's default slot
    resolvedEngine = buildDefaultPresenceEngineFromLegacy(
      resolvedPresence,
      isSiloOwnerId(docId) ? "Silo Zone" : "Playground",
    );
  } else {
    const resolvedRichSlots = await Promise.all(
      resolvedEngine.rich_slots.map(async (slot) => {
        const slotAppId = slot.application_id || resolvedPresence.presence_application_id || defaultAppId();
        const [lg, sm] = await Promise.all([
          resolvePresenceImageToDiscordMp(slot.large_image, slotAppId, discord_token_enc),
          resolvePresenceImageToDiscordMp(slot.small_image, slotAppId, discord_token_enc),
        ]);
        return { ...slot, large_image: lg, small_image: sm };
      }),
    );
    resolvedEngine = { ...resolvedEngine, rich_slots: resolvedRichSlots };
  }

  const now = new Date();
  const nextVersion = existing.config_version + 1;

  await configs.updateOne(
    { _id: docId },
    {
      $set: {
        id: docId,
        channel_id,
        auto_stream,
        voice_camping_enabled,
        voice_self_mute,
        voice_self_deaf,
        voice_self_video,
        auto_watch_stream,
        sub_accounts,
        auto_stop_on_max_badge,
        alt_viewer_enabled,
        discord_token_enc,
        alt_token_enc,
        cf_cookie_enc,
        voice_keeper_enabled,
        voice_keeper_channel_id,
        voice_keeper_self_mute,
        voice_keeper_self_deaf,
        voice_keeper_op20_enabled,
        voice_keeper_token_enc,
        game_playtime_enabled,
        game_interval_minutes,
        game_batch_count,
        game_hours_per_game,
        game_fingerprint_enc,
        game_fingerprint_count,
        game_claim_nonce,
        game_claim_count,
        game_claim_hours,
        ...resolvedPresence,
        presets,
        presence_engine: resolvedEngine,
        config_version: nextVersion,
        updated_at: now,
      },
    },
    { upsert: true },
  );

  const statusOverrideSet: Record<string, unknown> = {};
  if (
    body.total_stream_hours_override !== undefined &&
    body.total_stream_hours_override !== null &&
    body.total_stream_hours_override !== ""
  ) {
    const overrideHours = Number(body.total_stream_hours_override);
    if (!Number.isFinite(overrideHours) || overrideHours < 0 || overrideHours > 100_000) {
      throw new Error("Mốc tổng giờ stream phải nằm trong khoảng 0 – 100,000.");
    }
    statusOverrideSet.total_stream_hours = Math.round(overrideHours * 1000) / 1000;
  }

  if (
    body.total_game_hours_override !== undefined &&
    body.total_game_hours_override !== null &&
    body.total_game_hours_override !== ""
  ) {
    const overrideGameHours = Number(body.total_game_hours_override);
    if (
      !Number.isFinite(overrideGameHours) ||
      overrideGameHours < 0 ||
      overrideGameHours > 100_000
    ) {
      throw new Error("Mốc tổng giờ chơi game phải nằm trong khoảng 0 – 100,000.");
    }
    statusOverrideSet.total_game_hours = Math.round(overrideGameHours * 100) / 100;
  }

  if (Object.keys(statusOverrideSet).length > 0) {
    await db.collection<SiloStatusDoc>(SILO_STATUS_COLLECTION).updateOne(
      { _id: docId },
      {
        $set: {
          id: docId,
          ...statusOverrideSet,
        },
        $setOnInsert: {
          is_online: false,
          stream_active: false,
          viewers: 0,
          counted_session_seconds: 0,
          alt_viewer_online: false,
          current_presence: null,
          last_error: null,
          last_heartbeat_at: null,
        },
      },
      { upsert: true },
    );
  }

  return getAdminSiloZoneConfig(db, docId);
}

function serializeHostConfig(cfg: SiloConfigDoc): HostSyncConfigPayload {
  return {
    id: cfg.id,
    channel_id: cfg.channel_id,
    auto_stream: cfg.auto_stream,
    voice_camping_enabled: cfg.voice_camping_enabled,
    voice_self_mute: cfg.voice_self_mute,
    voice_self_deaf: cfg.voice_self_deaf,
    voice_self_video: cfg.voice_self_video,
    auto_watch_stream: cfg.auto_watch_stream,
    sub_accounts: cfg.sub_accounts ?? [],
    auto_stop_on_max_badge: cfg.auto_stop_on_max_badge,
    alt_viewer_enabled: cfg.alt_viewer_enabled,
    discord_token_enc: cfg.discord_token_enc,
    alt_token_enc: cfg.alt_token_enc,
    cf_cookie_enc: cfg.cf_cookie_enc,
    voice_keeper_enabled: cfg.voice_keeper_enabled,
    voice_keeper_channel_id: cfg.voice_keeper_channel_id,
    voice_keeper_self_mute: cfg.voice_keeper_self_mute,
    voice_keeper_self_deaf: cfg.voice_keeper_self_deaf,
    voice_keeper_op20_enabled: cfg.voice_keeper_op20_enabled,
    voice_keeper_token_enc: cfg.voice_keeper_token_enc,
    game_playtime_enabled: cfg.game_playtime_enabled,
    game_interval_minutes: cfg.game_interval_minutes,
    game_batch_count: cfg.game_batch_count,
    game_hours_per_game: cfg.game_hours_per_game,
    game_fingerprint_enc: cfg.game_fingerprint_enc,
    game_claim_nonce: cfg.game_claim_nonce,
    game_claim_count: cfg.game_claim_count,
    game_claim_hours: cfg.game_claim_hours,
    presence_enabled: cfg.presence_enabled,
    presence_status: cfg.presence_status,
    presence_type: cfg.presence_type,
    presence_name: cfg.presence_name,
    presence_details: cfg.presence_details,
    presence_state: cfg.presence_state,
    presence_large_image: cfg.presence_large_image,
    presence_small_image: cfg.presence_small_image,
    presence_application_id: cfg.presence_application_id,
    presence_stream_url: cfg.presence_stream_url,
    presence_start_offset_seconds: cfg.presence_start_offset_seconds,
    presence_buttons: cfg.presence_buttons,
    presence_engine: cfg.presence_engine!,
    config_version: cfg.config_version,
    updated_at: cfg.updated_at.toISOString(),
  };
}

async function upsertSingleWorkerStatus(
  docId: string,
  body: Record<string, unknown>,
  now: Date,
  db: Db,
): Promise<void> {
  const statuses = db.collection<SiloStatusDoc>(SILO_STATUS_COLLECTION);
  const is_online = typeof body.is_online === "boolean" ? body.is_online : true;
  const stream_active = Boolean(body.stream_active);
  const viewers = Math.max(0, Math.min(500, Math.trunc(Number(body.viewers ?? 0) || 0)));
  const counted_session_seconds = Math.max(
    0,
    Math.trunc(Number(body.counted_session_seconds ?? 0) || 0),
  );
  const alt_viewer_online = Boolean(body.alt_viewer_online);
  const last_error =
    typeof body.last_error === "string" && body.last_error.trim()
      ? body.last_error.trim().slice(0, 300)
      : null;

  let current_presence: SiloCurrentPresenceSnapshot | null = null;
  if (
    body.current_presence &&
    typeof body.current_presence === "object" &&
    !Array.isArray(body.current_presence)
  ) {
    const rawSnap = body.current_presence as Record<string, unknown>;
    current_presence = {
      presence_enabled:
        typeof rawSnap.presence_enabled === "boolean" ? rawSnap.presence_enabled : undefined,
      presence_status: VALID_STATUSES.has(rawSnap.presence_status as SiloPresenceStatus)
        ? (rawSnap.presence_status as SiloPresenceStatus)
        : undefined,
      presence_type: VALID_TYPES.has(Number(rawSnap.presence_type))
        ? (Number(rawSnap.presence_type) as SiloPresenceType)
        : undefined,
      presence_name:
        typeof rawSnap.presence_name === "string" ? rawSnap.presence_name.slice(0, 128) : undefined,
      presence_details:
        typeof rawSnap.presence_details === "string"
          ? rawSnap.presence_details.slice(0, 128)
          : undefined,
      presence_state:
        typeof rawSnap.presence_state === "string" ? rawSnap.presence_state.slice(0, 128) : undefined,
      presence_large_image:
        typeof rawSnap.presence_large_image === "string"
          ? rawSnap.presence_large_image.slice(0, 512)
          : undefined,
      presence_small_image:
        typeof rawSnap.presence_small_image === "string"
          ? rawSnap.presence_small_image.slice(0, 512)
          : undefined,
      presence_application_id:
        typeof rawSnap.presence_application_id === "string"
          ? rawSnap.presence_application_id.slice(0, 32)
          : undefined,
      presence_stream_url:
        typeof rawSnap.presence_stream_url === "string"
          ? rawSnap.presence_stream_url.slice(0, 256)
          : undefined,
      presence_start_offset_seconds:
        typeof rawSnap.presence_start_offset_seconds === "number" &&
        Number.isFinite(rawSnap.presence_start_offset_seconds)
          ? Math.max(-1, Math.min(315_360_000, Math.trunc(rawSnap.presence_start_offset_seconds)))
          : undefined,
      presence_buttons: Array.isArray(rawSnap.presence_buttons)
        ? rawSnap.presence_buttons
            .slice(0, 2)
            .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === "object"))
            .map((b) => ({
              label: typeof b.label === "string" ? b.label.slice(0, 32) : "",
              url: typeof b.url === "string" ? b.url.slice(0, 512) : "",
            }))
            .filter((b) => b.label && b.url)
        : undefined,
      user_id: typeof rawSnap.user_id === "string" ? rawSnap.user_id.slice(0, 32) : null,
      user_tag: typeof rawSnap.user_tag === "string" ? rawSnap.user_tag.slice(0, 80) : null,
      display_name:
        typeof rawSnap.display_name === "string" ? rawSnap.display_name.slice(0, 80) : null,
      avatar_url:
        typeof rawSnap.avatar_url === "string" && /^https:\/\//i.test(rawSnap.avatar_url)
          ? rawSnap.avatar_url.slice(0, 512)
          : null,
      channel_id: typeof rawSnap.channel_id === "string" ? rawSnap.channel_id.slice(0, 32) : null,
      channel_name:
        typeof rawSnap.channel_name === "string" ? rawSnap.channel_name.slice(0, 100) : null,
      started_at: typeof rawSnap.started_at === "string" ? rawSnap.started_at.slice(0, 64) : null,
      active_rich_mode:
        typeof rawSnap.active_rich_mode === "string"
          ? (rawSnap.active_rich_mode.slice(0, 16) as SiloPresenceMode)
          : null,
      active_rich_slot_name:
        typeof rawSnap.active_rich_slot_name === "string"
          ? rawSnap.active_rich_slot_name.slice(0, 64)
          : null,
      active_status_text:
        typeof rawSnap.active_status_text === "string"
          ? rawSnap.active_status_text.slice(0, 128)
          : null,
      active_status_emoji:
        typeof rawSnap.active_status_emoji === "string"
          ? rawSnap.active_status_emoji.slice(0, 64)
          : null,
      large_text:
        typeof rawSnap.large_text === "string" ? rawSnap.large_text.slice(0, 128) : null,
      small_text:
        typeof rawSnap.small_text === "string" ? rawSnap.small_text.slice(0, 128) : null,
      party_size:
        typeof rawSnap.party_size === "number" && Number.isFinite(rawSnap.party_size)
          ? Math.max(0, Math.min(999, Math.trunc(rawSnap.party_size)))
          : null,
      party_max:
        typeof rawSnap.party_max === "number" && Number.isFinite(rawSnap.party_max)
          ? Math.max(0, Math.min(999, Math.trunc(rawSnap.party_max)))
          : null,
      platform: typeof rawSnap.platform === "string" ? rawSnap.platform.slice(0, 24) : null,
      end_at: typeof rawSnap.end_at === "string" ? rawSnap.end_at.slice(0, 64) : null,
    };
  }

  const deltaSecondsRaw = Number(body.delta_counted_seconds ?? 0);
  const deltaHours =
    Number.isFinite(deltaSecondsRaw) && deltaSecondsRaw > 0 && deltaSecondsRaw <= 3600
      ? deltaSecondsRaw / 3600
      : 0;

  const deltaGameHoursRaw = Number(body.delta_game_hours ?? 0);
  const deltaGameHours =
    Number.isFinite(deltaGameHoursRaw) && deltaGameHoursRaw > 0 && deltaGameHoursRaw <= 5000
      ? deltaGameHoursRaw
      : 0;

  const deltaGamesRaw = Math.trunc(Number(body.delta_games_claimed ?? 0) || 0);
  const deltaGames = deltaGamesRaw > 0 && deltaGamesRaw <= 500 ? deltaGamesRaw : 0;

  const game_active = Boolean(body.game_active);
  const last_game_name =
    typeof body.last_game_name === "string" && body.last_game_name.trim()
      ? body.last_game_name.trim().slice(0, 128)
      : undefined;
  const last_game_error =
    body.last_game_error === null
      ? null
      : typeof body.last_game_error === "string" && body.last_game_error.trim()
        ? body.last_game_error.trim().slice(0, 300)
        : undefined;
  const lastGameSyncDate =
    typeof body.last_game_sync_at === "string" && !Number.isNaN(Date.parse(body.last_game_sync_at))
      ? new Date(body.last_game_sync_at)
      : undefined;
  const lastProcessedNonce =
    typeof body.last_processed_claim_nonce === "number" &&
    Number.isFinite(body.last_processed_claim_nonce)
      ? Math.max(0, Math.trunc(body.last_processed_claim_nonce))
      : undefined;

  const voice_keeper_online = Boolean(body.voice_keeper_online);
  const voice_keeper_watching_stream = Boolean(body.voice_keeper_watching_stream);
  const voice_keeper_user_tag =
    body.voice_keeper_user_tag === null
      ? null
      : typeof body.voice_keeper_user_tag === "string" && body.voice_keeper_user_tag.trim()
        ? body.voice_keeper_user_tag.trim().slice(0, 64)
        : undefined;
  const voice_keeper_channel_name =
    body.voice_keeper_channel_name === null
      ? null
      : typeof body.voice_keeper_channel_name === "string" && body.voice_keeper_channel_name.trim()
        ? body.voice_keeper_channel_name.trim().slice(0, 100)
        : undefined;
  const voice_keeper_error =
    body.voice_keeper_error === null
      ? null
      : typeof body.voice_keeper_error === "string" && body.voice_keeper_error.trim()
        ? body.voice_keeper_error.trim().slice(0, 300)
        : undefined;

  const voice_connected = Boolean(body.voice_connected ?? stream_active);
  const voice_joined_at =
    body.voice_joined_at === null
      ? null
      : typeof body.voice_joined_at === "string" && !Number.isNaN(Date.parse(body.voice_joined_at))
        ? new Date(body.voice_joined_at)
        : undefined;
  const voice_guild_name =
    body.voice_guild_name === null
      ? null
      : typeof body.voice_guild_name === "string" && body.voice_guild_name.trim()
        ? body.voice_guild_name.trim().slice(0, 100)
        : undefined;
  const watching_stream = Boolean(body.watching_stream);
  const watching_stream_key =
    body.watching_stream_key === null
      ? null
      : typeof body.watching_stream_key === "string" && body.watching_stream_key.trim()
        ? body.watching_stream_key.trim().slice(0, 128)
        : undefined;
  const available_voice_channels: SiloVoiceChannelOption[] | undefined = Array.isArray(
    body.available_voice_channels,
  )
    ? body.available_voice_channels
        .slice(0, 200)
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
        .map((item) => ({
          guild_id: typeof item.guild_id === "string" ? item.guild_id.slice(0, 32) : "",
          guild_name: typeof item.guild_name === "string" ? item.guild_name.slice(0, 100) : "Server",
          channel_id: typeof item.channel_id === "string" ? item.channel_id.slice(0, 32) : "",
          channel_name:
            typeof item.channel_name === "string" ? item.channel_name.slice(0, 100) : "voice",
        }))
        .filter((item) => Boolean(item.channel_id))
    : undefined;

  const existingStatus = await statuses.findOne({ _id: docId });
  const initialTotalHoursRaw = Number(body.initial_total_stream_hours ?? 0);
  const setFields: Partial<SiloStatusDoc> = {
    id: docId,
    is_online,
    voice_connected,
    watching_stream,
    stream_active,
    viewers,
    counted_session_seconds,
    alt_viewer_online: voice_keeper_online || alt_viewer_online,
    voice_keeper_online,
    voice_keeper_watching_stream,
    game_active,
    current_presence,
    last_error,
    last_heartbeat_at: now,
  };
  if (voice_joined_at !== undefined) setFields.voice_joined_at = voice_joined_at;
  if (voice_guild_name !== undefined) setFields.voice_guild_name = voice_guild_name;
  if (watching_stream_key !== undefined) setFields.watching_stream_key = watching_stream_key;
  if (available_voice_channels !== undefined) {
    setFields.available_voice_channels = available_voice_channels;
  }
  if (Array.isArray(body.sub_statuses)) {
    setFields.sub_statuses = body.sub_statuses
      .slice(0, 2)
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
      .map((s) => ({
        slot: Math.max(0, Math.min(1, Math.trunc(Number(s.slot ?? 0) || 0))),
        is_online: Boolean(s.is_online),
        voice_connected: Boolean(s.voice_connected),
        voice_joined_at: typeof s.voice_joined_at === "string" ? s.voice_joined_at : null,
        voice_guild_name:
          typeof s.voice_guild_name === "string" ? s.voice_guild_name.slice(0, 100) : null,
        channel_id: typeof s.channel_id === "string" ? s.channel_id.slice(0, 32) : "",
        channel_name: typeof s.channel_name === "string" ? s.channel_name.slice(0, 100) : null,
        stream_active: Boolean(s.stream_active),
        watching_stream: Boolean(s.watching_stream),
        watching_stream_key:
          typeof s.watching_stream_key === "string" ? s.watching_stream_key.slice(0, 128) : null,
        viewers: Math.max(0, Math.min(500, Math.trunc(Number(s.viewers ?? 0) || 0))),
        user_id: typeof s.user_id === "string" ? s.user_id.slice(0, 32) : null,
        user_tag: typeof s.user_tag === "string" ? s.user_tag.slice(0, 64) : null,
        display_name: typeof s.display_name === "string" ? s.display_name.slice(0, 100) : null,
        avatar_url: typeof s.avatar_url === "string" ? s.avatar_url.slice(0, 512) : null,
        last_error: typeof s.last_error === "string" ? s.last_error.slice(0, 300) : null,
        available_voice_channels: Array.isArray(s.available_voice_channels)
          ? s.available_voice_channels
              .slice(0, 200)
              .filter((item): item is Record<string, unknown> =>
                Boolean(item && typeof item === "object"),
              )
              .map((item) => ({
                guild_id: typeof item.guild_id === "string" ? item.guild_id.slice(0, 32) : "",
                guild_name:
                  typeof item.guild_name === "string" ? item.guild_name.slice(0, 100) : "Server",
                channel_id:
                  typeof item.channel_id === "string" ? item.channel_id.slice(0, 32) : "",
                channel_name:
                  typeof item.channel_name === "string" ? item.channel_name.slice(0, 100) : "voice",
              }))
              .filter((item) => Boolean(item.channel_id))
          : [],
      }));
  }
  if (voice_keeper_user_tag !== undefined) {
    setFields.voice_keeper_user_tag = voice_keeper_user_tag;
  }
  if (voice_keeper_channel_name !== undefined) {
    setFields.voice_keeper_channel_name = voice_keeper_channel_name;
  }
  if (voice_keeper_error !== undefined) {
    setFields.voice_keeper_error = voice_keeper_error;
  }
  if (last_game_name !== undefined) setFields.last_game_name = last_game_name;
  if (Array.isArray(body.profile_badges) && body.profile_badges.length > 0) {
    setFields.profile_badges = body.profile_badges
      .slice(0, 30)
      .filter((b): b is Record<string, unknown> => Boolean(b && typeof b === "object"))
      .map((b) => ({
        id: typeof b.id === "string" ? b.id.slice(0, 64) : "",
        description: typeof b.description === "string" ? b.description.slice(0, 120) : "",
        icon: typeof b.icon === "string" ? b.icon.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64) : "",
      }))
      .filter((b) => b.id);
  }
  if (last_game_error !== undefined) setFields.last_game_error = last_game_error;
  if (lastGameSyncDate !== undefined) setFields.last_game_sync_at = lastGameSyncDate;
  if (lastProcessedNonce !== undefined) setFields.last_processed_claim_nonce = lastProcessedNonce;

  if (existingStatus) {
    const incFields: Record<string, number> = {};
    if (deltaHours > 0) incFields.total_stream_hours = deltaHours;
    if (deltaGameHours > 0) incFields.total_game_hours = deltaGameHours;
    if (deltaGames > 0) incFields.total_games_claimed = deltaGames;
    const updateOp: {
      $set: Partial<SiloStatusDoc>;
      $inc?: Record<string, number>;
    } = { $set: setFields };
    if (Object.keys(incFields).length > 0) {
      updateOp.$inc = incFields;
    }
    await statuses.updateOne({ _id: docId }, updateOp);
  } else {
    const seedHours =
      Number.isFinite(initialTotalHoursRaw) && initialTotalHoursRaw > 0
        ? initialTotalHoursRaw
        : 0;
    await statuses.updateOne(
      { _id: docId },
      {
        $set: {
          ...setFields,
          total_stream_hours: seedHours + deltaHours,
          total_game_hours: deltaGameHours,
          total_games_claimed: deltaGames,
        },
      },
      { upsert: true },
    );
  }
}

export async function processHostSyncHeartbeat(
  input: unknown,
  dbArg?: Db,
): Promise<{
  ok: true;
  mode: "single" | "multi";
  config: HostSyncConfigPayload;
  total_stream_hours: number;
  active_user_ids: string[];
  configs: Record<string, HostSyncConfigPayload>;
  total_stream_hours_map: Record<string, number>;
  server_time: string;
}> {
  const body =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const db = dbArg ?? (await moonysDb());
  const now = new Date();
  const ownerId = getSiloOwnerId();
  await migrateLegacyDefaultDocIfNeeded(ownerId, db);

  const isMulti = Boolean(
    body.workers && typeof body.workers === "object" && !Array.isArray(body.workers),
  );

  if (isMulti) {
    const workersMap = body.workers as Record<string, unknown>;
    const entries = Object.entries(workersMap).slice(0, 100);
    await Promise.all(
      entries.map(([uid, payload]) => {
        if (!/^\d{17,20}$/.test(uid)) return Promise.resolve();
        const rec =
          payload && typeof payload === "object" && !Array.isArray(payload)
            ? (payload as Record<string, unknown>)
            : {};
        return upsertSingleWorkerStatus(uid, rec, now, db);
      }),
    );
  } else {
    await upsertSingleWorkerStatus(ownerId, body, now, db);
  }

  const activeUserIds = await listActiveSiloUserIds(db);
  const [rawCfgDocs, statusDocs] = await Promise.all([
    db
      .collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION)
      .find({ _id: { $in: activeUserIds } })
      .toArray(),
    db
      .collection<SiloStatusDoc>(SILO_STATUS_COLLECTION)
      .find(
        { _id: { $in: activeUserIds } },
        {
          projection: {
            _id: 1,
            total_stream_hours: 1,
            total_game_hours: 1,
            profile_badges: 1,
          },
        },
      )
      .toArray(),
  ]);

  const cfgById = new Map<string, SiloConfigDoc>();
  for (const doc of rawCfgDocs) {
    cfgById.set(doc._id, doc);
  }
  const statusById = new Map<string, Partial<SiloStatusDoc>>();
  const hoursById = new Map<string, number>();
  for (const doc of statusDocs) {
    statusById.set(doc._id, doc);
    hoursById.set(
      doc._id,
      Math.round(Math.max(0, Number(doc.total_stream_hours ?? 0)) * 1000) / 1000,
    );
  }

  const configs: Record<string, HostSyncConfigPayload> = {};
  const total_stream_hours_map: Record<string, number> = {};
  const configsCol = db.collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION);
  const statusesCol = db.collection<SiloStatusDoc>(SILO_STATUS_COLLECTION);

  for (const uid of activeUserIds) {
    let hydrated = hydrateConfigDoc(cfgById.get(uid) ?? null, uid);
    const stDoc = statusById.get(uid);
    const streamH = hoursById.get(uid) ?? 0;
    const gameH = Math.max(0, Number(stDoc?.total_game_hours ?? 0) || 0);

    if (hydrated.auto_stop_on_max_badge && (hydrated.auto_stream || hydrated.game_playtime_enabled)) {
      const { streamMaxed, gameMaxed } = detectMaxBadgeCompletion({
        totalStreamHours: streamH,
        totalGameHours: gameH,
        profileBadges: stDoc?.profile_badges,
      });
      const cfgPatch: Partial<SiloConfigDoc> = {};
      const statusNoticePatch: Partial<SiloStatusDoc> = {};
      if (streamMaxed && hydrated.auto_stream) {
        cfgPatch.auto_stream = false;
        statusNoticePatch.last_error =
          "Đã đạt Full Huy hiệu Stream (Cấp 10 · 5.000h) — tự động tắt Auto Stream để bảo vệ tài khoản.";
      }
      if (gameMaxed && hydrated.game_playtime_enabled) {
        cfgPatch.game_playtime_enabled = false;
        statusNoticePatch.last_game_error =
          "Đã đạt Full Huy hiệu Thời gian chơi (Cấp 10 · 5.000h) — tự động tắt cày game để bảo vệ tài khoản.";
      }
      if (Object.keys(cfgPatch).length > 0) {
        const nextVer = hydrated.config_version + 1;
        hydrated = {
          ...hydrated,
          ...cfgPatch,
          config_version: nextVer,
          updated_at: now,
        };
        await Promise.all([
          configsCol.updateOne(
            { _id: uid },
            { $set: { ...cfgPatch, config_version: nextVer, updated_at: now } },
            { upsert: true },
          ),
          statusesCol.updateOne({ _id: uid }, { $set: statusNoticePatch }),
        ]);
      }
    }

    configs[uid] = serializeHostConfig(hydrated);
    total_stream_hours_map[uid] = streamH;
  }

  const ownerCfg = configs[ownerId] ?? serializeHostConfig(hydrateConfigDoc(null));
  const ownerHours = total_stream_hours_map[ownerId] ?? 0;

  return {
    ok: true,
    mode: isMulti ? "multi" : "single",
    config: ownerCfg,
    total_stream_hours: ownerHours,
    active_user_ids: activeUserIds,
    configs,
    total_stream_hours_map,
    server_time: now.toISOString(),
  };
}
