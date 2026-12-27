import type { Db } from "mongodb";
import { moonysDb } from "../../lib/moonys/mongodb.ts";
import {
  computeEffectiveLiveState,
  computeStreamTierProgress,
  encryptSiloSecret,
  extractDiscordSnowflake,
  type SiloStreamTierProgress,
} from "./silo-zone-crypto.ts";

export const SILO_CONFIG_COLLECTION = "silo_zone_config";
export const SILO_STATUS_COLLECTION = "silo_zone_status";
export const SILO_DEFAULT_DOC_ID = "default";

export type SiloPresenceStatus = "online" | "idle" | "dnd" | "invisible";
export type SiloPresenceType = 0 | 1 | 2 | 3 | 4 | 5;

export type SiloPresenceButton = {
  label: string;
  url: string;
};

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
  presence_buttons: SiloPresenceButton[];
};

export type SiloPresencePreset = SiloPresenceFields & {
  id: string;
  label: string;
};

export type SiloConfigDoc = SiloPresenceFields & {
  _id: string;
  id: string;
  channel_id: string;
  auto_stream: boolean;
  alt_viewer_enabled: boolean;
  discord_token_enc: string | null;
  alt_token_enc: string | null;
  cf_cookie_enc: string | null;
  presets: SiloPresencePreset[];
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
};

export type SiloStatusDoc = {
  _id: string;
  id: string;
  is_online: boolean;
  stream_active: boolean;
  viewers: number;
  counted_session_seconds: number;
  total_stream_hours: number;
  alt_viewer_online: boolean;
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
  channel_id: string;
  channel_name: string | null;
  last_error: string | null;
  last_heartbeat_at: string | null;
  heartbeat_age_seconds: number | null;
  config_version: number;
  auto_stream: boolean;
  alt_viewer_enabled: boolean;
  presence: SiloPresenceFields & {
    user_id: string | null;
    user_tag: string | null;
    display_name: string | null;
    avatar_url: string | null;
    started_at: string | null;
  };
  tier_progress: SiloStreamTierProgress;
  server_time: string;
};

export type AdminSiloZoneConfig = SiloPresenceFields & {
  channel_id: string;
  auto_stream: boolean;
  alt_viewer_enabled: boolean;
  has_token: boolean;
  has_alt_token: boolean;
  has_cookie: boolean;
  presets: SiloPresencePreset[];
  config_version: number;
  updated_at: string;
  total_stream_hours: number;
};

export type HostSyncConfigPayload = SiloPresenceFields & {
  id: string;
  channel_id: string;
  auto_stream: boolean;
  alt_viewer_enabled: boolean;
  discord_token_enc: string | null;
  alt_token_enc: string | null;
  cf_cookie_enc: string | null;
  config_version: number;
  updated_at: string;
};

export const DEFAULT_PRESETS: SiloPresencePreset[] = [
  {
    id: "moonys-nocturne",
    label: "Moonys Nocturne",
    presence_enabled: true,
    presence_status: "online",
    presence_type: 0,
    presence_name: "Moonys Hub",
    presence_details: "Silo Zone · AutoBadge 24/7",
    presence_state: "siloneedsleep.xyz/moonys",
    presence_large_image: "",
    presence_small_image: "",
    presence_application_id: "",
    presence_stream_url: "",
    presence_buttons: [{ label: "Mở Moonys Hub", url: "https://siloneedsleep.xyz/moonys" }],
  },
  {
    id: "live-stream",
    label: "Đang Phát Sóng",
    presence_enabled: true,
    presence_status: "dnd",
    presence_type: 1,
    presence_name: "Silo Zone Live",
    presence_details: "Đang treo Go Live trong VC",
    presence_state: "Cày huy hiệu Stream tự động",
    presence_large_image: "",
    presence_small_image: "",
    presence_application_id: "",
    presence_stream_url: "https://www.twitch.tv/siloneedsleep",
    presence_buttons: [{ label: "Xem Trạng Thái", url: "https://siloneedsleep.xyz/moonys/silo-zone" }],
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
    presence_buttons: [],
  },
];

const VALID_STATUSES = new Set<SiloPresenceStatus>(["online", "idle", "dnd", "invisible"]);
const VALID_TYPES = new Set<number>([0, 1, 2, 3, 4, 5]);

function defaultAppId(): string {
  return (process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID || process.env.DISCORD_CLIENT_ID || "").trim();
}

export function buildDefaultConfigDoc(): SiloConfigDoc {
  return {
    _id: SILO_DEFAULT_DOC_ID,
    id: SILO_DEFAULT_DOC_ID,
    channel_id: "",
    auto_stream: true,
    alt_viewer_enabled: false,
    discord_token_enc: null,
    alt_token_enc: null,
    cf_cookie_enc: null,
    presence_enabled: true,
    presence_status: "online",
    presence_type: 0,
    presence_name: "Moonys Hub",
    presence_details: "Silo Zone · AutoBadge 24/7",
    presence_state: "siloneedsleep.xyz/moonys",
    presence_large_image: "",
    presence_small_image: "",
    presence_application_id: defaultAppId(),
    presence_stream_url: "",
    presence_buttons: [{ label: "Mở Moonys Hub", url: "https://siloneedsleep.xyz/moonys" }],
    presets: DEFAULT_PRESETS.map((p) => ({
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

function hydrateConfigDoc(doc: Partial<SiloConfigDoc> | null): SiloConfigDoc {
  const base = buildDefaultConfigDoc();
  if (!doc) return base;
  return {
    ...base,
    ...doc,
    _id: SILO_DEFAULT_DOC_ID,
    id: SILO_DEFAULT_DOC_ID,
    channel_id: typeof doc.channel_id === "string" ? doc.channel_id : base.channel_id,
    auto_stream: typeof doc.auto_stream === "boolean" ? doc.auto_stream : base.auto_stream,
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
    presence_buttons:
      useSnap && Array.isArray(snap?.presence_buttons)
        ? snap.presence_buttons.slice(0, 2)
        : cfg.presence_buttons,
    user_id: typeof snap?.user_id === "string" ? snap.user_id : null,
    user_tag: typeof snap?.user_tag === "string" ? snap.user_tag : null,
    display_name: typeof snap?.display_name === "string" ? snap.display_name : null,
    avatar_url: typeof snap?.avatar_url === "string" ? snap.avatar_url : null,
    started_at: effective.isOnline && typeof snap?.started_at === "string" ? snap.started_at : null,
  };

  return {
    live_state: effective.liveState,
    is_online: effective.isOnline,
    stream_active: effective.streamActive,
    viewers: effective.viewers,
    counted_session_seconds: countedSessionSeconds,
    total_stream_hours: Math.round(totalHours * 1000) / 1000,
    alt_viewer_online: effective.isOnline ? Boolean(statusDocRaw?.alt_viewer_online) : false,
    channel_id:
      effective.isOnline && typeof snap?.channel_id === "string" && snap.channel_id
        ? snap.channel_id
        : cfg.channel_id,
    channel_name:
      typeof snap?.channel_name === "string" && snap.channel_name ? snap.channel_name : null,
    last_error:
      typeof statusDocRaw?.last_error === "string" && statusDocRaw.last_error.trim()
        ? statusDocRaw.last_error.trim().slice(0, 300)
        : null,
    last_heartbeat_at: validLastHb ? validLastHb.toISOString() : null,
    heartbeat_age_seconds: effective.heartbeatAgeSeconds,
    config_version: cfg.config_version,
    auto_stream: cfg.auto_stream,
    alt_viewer_enabled: cfg.alt_viewer_enabled,
    presence,
    tier_progress: computeStreamTierProgress(totalHours),
    server_time: new Date(nowMs).toISOString(),
  };
}

export async function getPublicSiloZoneStatus(dbArg?: Db): Promise<PublicSiloZoneStatus> {
  const db = dbArg ?? (await moonysDb());
  const [configDoc, statusDoc] = await Promise.all([
    db.collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION).findOne(
      { _id: SILO_DEFAULT_DOC_ID },
      {
        projection: {
          discord_token_enc: 0,
          alt_token_enc: 0,
          cf_cookie_enc: 0,
        },
      },
    ),
    db
      .collection<SiloStatusDoc>(SILO_STATUS_COLLECTION)
      .findOne({ _id: SILO_DEFAULT_DOC_ID }),
  ]);
  return buildPublicStatusFromDocs(configDoc, statusDoc);
}

export async function getAdminSiloZoneConfig(dbArg?: Db): Promise<AdminSiloZoneConfig> {
  const db = dbArg ?? (await moonysDb());
  const [rawCfg, statusDoc] = await Promise.all([
    db
      .collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION)
      .findOne({ _id: SILO_DEFAULT_DOC_ID }),
    db
      .collection<SiloStatusDoc>(SILO_STATUS_COLLECTION)
      .findOne(
        { _id: SILO_DEFAULT_DOC_ID },
        { projection: { total_stream_hours: 1 } },
      ),
  ]);
  const cfg = hydrateConfigDoc(rawCfg);
  const totalHours =
    typeof statusDoc?.total_stream_hours === "number" &&
    Number.isFinite(statusDoc.total_stream_hours)
      ? Math.max(0, statusDoc.total_stream_hours)
      : 0;

  return {
    channel_id: cfg.channel_id,
    auto_stream: cfg.auto_stream,
    alt_viewer_enabled: cfg.alt_viewer_enabled,
    has_token: Boolean(cfg.discord_token_enc),
    has_alt_token: Boolean(cfg.alt_token_enc),
    has_cookie: Boolean(cfg.cf_cookie_enc),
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
    presence_buttons: cfg.presence_buttons,
    presets: cfg.presets,
    config_version: cfg.config_version,
    updated_at: cfg.updated_at.toISOString(),
    total_stream_hours: Math.round(totalHours * 1000) / 1000,
  };
}

export async function updateAdminSiloZoneConfig(
  input: unknown,
  dbArg?: Db,
): Promise<AdminSiloZoneConfig> {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("Dữ liệu cấu hình không hợp lệ.");
  }
  const body = input as Record<string, unknown>;
  const db = dbArg ?? (await moonysDb());
  const configs = db.collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION);
  const existing = hydrateConfigDoc(await configs.findOne({ _id: SILO_DEFAULT_DOC_ID }));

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
  const alt_viewer_enabled =
    typeof body.alt_viewer_enabled === "boolean"
      ? body.alt_viewer_enabled
      : existing.alt_viewer_enabled;

  const presence = normalizePresenceFields(body, existing);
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

  let cf_cookie_enc = existing.cf_cookie_enc;
  if (body.clear_cf_cookie === true) {
    cf_cookie_enc = null;
  } else if (typeof body.cf_cookie === "string" && body.cf_cookie.trim().length > 0) {
    const raw = body.cf_cookie.trim();
    if (raw.length > 4096) throw new Error("Cookie cf_clearance quá dài.");
    cf_cookie_enc = encryptSiloSecret(raw);
  }

  const now = new Date();
  const nextVersion = existing.config_version + 1;

  await configs.updateOne(
    { _id: SILO_DEFAULT_DOC_ID },
    {
      $set: {
        id: SILO_DEFAULT_DOC_ID,
        channel_id,
        auto_stream,
        alt_viewer_enabled,
        discord_token_enc,
        alt_token_enc,
        cf_cookie_enc,
        ...presence,
        presets,
        config_version: nextVersion,
        updated_at: now,
      },
    },
    { upsert: true },
  );

  if (
    body.total_stream_hours_override !== undefined &&
    body.total_stream_hours_override !== null &&
    body.total_stream_hours_override !== ""
  ) {
    const overrideHours = Number(body.total_stream_hours_override);
    if (!Number.isFinite(overrideHours) || overrideHours < 0 || overrideHours > 100_000) {
      throw new Error("Mốc tổng giờ phải nằm trong khoảng 0 – 100,000.");
    }
    await db.collection<SiloStatusDoc>(SILO_STATUS_COLLECTION).updateOne(
      { _id: SILO_DEFAULT_DOC_ID },
      {
        $set: {
          id: SILO_DEFAULT_DOC_ID,
          total_stream_hours: Math.round(overrideHours * 1000) / 1000,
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

  return getAdminSiloZoneConfig(db);
}

export async function processHostSyncHeartbeat(
  input: unknown,
  dbArg?: Db,
): Promise<{
  ok: true;
  config: HostSyncConfigPayload;
  total_stream_hours: number;
  server_time: string;
}> {
  const body =
    input && typeof input === "object" && !Array.isArray(input)
      ? (input as Record<string, unknown>)
      : {};
  const db = dbArg ?? (await moonysDb());
  const statuses = db.collection<SiloStatusDoc>(SILO_STATUS_COLLECTION);
  const now = new Date();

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
  if (body.current_presence && typeof body.current_presence === "object" && !Array.isArray(body.current_presence)) {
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
    };
  }

  const deltaSecondsRaw = Number(body.delta_counted_seconds ?? 0);
  const deltaHours =
    Number.isFinite(deltaSecondsRaw) && deltaSecondsRaw > 0 && deltaSecondsRaw <= 3600
      ? deltaSecondsRaw / 3600
      : 0;

  const existingStatus = await statuses.findOne({ _id: SILO_DEFAULT_DOC_ID });
  const initialTotalHoursRaw = Number(body.initial_total_stream_hours ?? 0);
  const setFields: Partial<SiloStatusDoc> = {
    id: SILO_DEFAULT_DOC_ID,
    is_online,
    stream_active,
    viewers,
    counted_session_seconds,
    alt_viewer_online,
    current_presence,
    last_error,
    last_heartbeat_at: now,
  };

  if (existingStatus) {
    const updateOp: {
      $set: Partial<SiloStatusDoc>;
      $inc?: { total_stream_hours: number };
    } = { $set: setFields };
    if (deltaHours > 0) {
      updateOp.$inc = { total_stream_hours: deltaHours };
    }
    await statuses.updateOne({ _id: SILO_DEFAULT_DOC_ID }, updateOp);
  } else {
    const seedHours =
      Number.isFinite(initialTotalHoursRaw) && initialTotalHoursRaw > 0
        ? initialTotalHoursRaw
        : 0;
    await statuses.updateOne(
      { _id: SILO_DEFAULT_DOC_ID },
      {
        $set: {
          ...setFields,
          total_stream_hours: seedHours + deltaHours,
        },
      },
      { upsert: true },
    );
  }

  const [rawCfg, updatedStatus] = await Promise.all([
    db
      .collection<SiloConfigDoc>(SILO_CONFIG_COLLECTION)
      .findOne({ _id: SILO_DEFAULT_DOC_ID }),
    statuses.findOne(
      { _id: SILO_DEFAULT_DOC_ID },
      { projection: { total_stream_hours: 1 } },
    ),
  ]);
  const cfg = hydrateConfigDoc(rawCfg);

  return {
    ok: true,
    config: {
      id: cfg.id,
      channel_id: cfg.channel_id,
      auto_stream: cfg.auto_stream,
      alt_viewer_enabled: cfg.alt_viewer_enabled,
      discord_token_enc: cfg.discord_token_enc,
      alt_token_enc: cfg.alt_token_enc,
      cf_cookie_enc: cfg.cf_cookie_enc,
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
      presence_buttons: cfg.presence_buttons,
      config_version: cfg.config_version,
      updated_at: cfg.updated_at.toISOString(),
    },
    total_stream_hours: Math.round(Math.max(0, Number(updatedStatus?.total_stream_hours ?? 0)) * 1000) / 1000,
    server_time: now.toISOString(),
  };
}
