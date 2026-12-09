import type { Db, Document } from "mongodb";
import { snowflakeToLong } from "./moonys-db.ts";

export const TET_EVENT_KEYS = ["daugia", "arg", "xongdat", "seduyen"] as const;
export type TetEventKey = (typeof TET_EVENT_KEYS)[number];
export const TET_REMINDER_LEAD_SECONDS = 300;

export type TetScheduleRow = {
  eventKey: TetEventKey;
  title: string;
  description: string;
  lunarLabel: string;
  startAt: number;
  endAt: number;
  channelId: string | null;
  enabled: boolean;
  subscriberCount: number;
  viewerSubscribed: boolean;
};

type DefaultSpec = {
  eventKey: TetEventKey;
  title: string;
  description: string;
  lunarLabel: string;
  startIso: string;
  endIso: string;
};

const DEFAULT_TET_2027: DefaultSpec[] = [
  {
    eventKey: "daugia",
    title: "🎭 Phiên Chợ Túi Mù & Đấu Giá Ngược",
    description:
      "Tối 28 Tết • Đấu giá ngược Thẻ Xóa Nợ, Cosplay Staff, Role Riêng & khui Túi Mù Thần Tài Live.",
    lunarLabel: "Tối 28 Tết",
    startIso: "2027-02-04T20:30:00+07:00",
    endIso: "2027-02-04T22:00:00+07:00",
  },
  {
    eventKey: "arg",
    title: "🕵️ Điệp Vụ Giải Cứu Giao Thừa (ARG)",
    description:
      "Đêm 29 Tết • Săn mật mã giải cứu Đồng Hồ Giao Thừa qua tin ghim, Moonys AI (/ask) và Web Tết Hub.",
    lunarLabel: "Đêm Giao Thừa (29 Tết)",
    startIso: "2027-02-05T23:00:00+07:00",
    endIso: "2027-02-06T00:00:00+07:00",
  },
  {
    eventKey: "xongdat",
    title: "✨ Ai Là Thần Tài Xông Đất? (Đua 10 Phút)",
    description:
      "00:00 Mùng 1 Tết • Đua tốc độ 10 phút hoàn thành 3 thử thách solo nhận danh hiệu Top 3 Thần Tài 2027.",
    lunarLabel: "00:00 Mùng 1 Tết",
    startIso: "2027-02-06T00:00:00+07:00",
    endIso: "2027-02-06T00:10:00+07:00",
  },
  {
    eventKey: "seduyen",
    title: "💘 Se Duyên Đầu Xuân & Giải Đấu UNO 2v2",
    description:
      "Tối Mùng 2 Tết • Tài trợ nhẫn cưới miễn phí & giải đấu cặp đôi UNO 2v2 trên Voice.",
    lunarLabel: "Tối Mùng 2 Tết",
    startIso: "2027-02-07T20:00:00+07:00",
    endIso: "2027-02-07T22:30:00+07:00",
  },
];

export function defaultTet2027Schedule(): Array<{
  eventKey: TetEventKey;
  title: string;
  description: string;
  lunarLabel: string;
  startAt: number;
  endAt: number;
}> {
  return DEFAULT_TET_2027.map((spec) => ({
    eventKey: spec.eventKey,
    title: spec.title,
    description: spec.description,
    lunarLabel: spec.lunarLabel,
    startAt: Date.parse(spec.startIso) / 1000,
    endAt: Date.parse(spec.endIso) / 1000,
  }));
}

export function isTetEventKey(raw: unknown): raw is TetEventKey {
  return typeof raw === "string" && (TET_EVENT_KEYS as readonly string[]).includes(raw);
}

export function canEditTetSchedule(tier: string): boolean {
  return tier === "OWNER_BOT" || tier === "OWNER_SERVER" || tier === "EVENT_MANAGER";
}

function guildFilter(guildId: string): Document {
  return { $in: [snowflakeToLong(guildId), guildId, Number(guildId)] };
}

function userFilter(userId: string): Document {
  return { $in: [snowflakeToLong(userId), userId, Number(userId)] };
}

function lunarLabelFor(key: TetEventKey): string {
  return DEFAULT_TET_2027.find((s) => s.eventKey === key)?.lunarLabel ?? "";
}

export async function ensureTetSchedules(db: Db, guildId: string): Promise<Document[]> {
  const col = db.collection<Document>("tet_event_schedules");
  const docs: Document[] = await col.find({ guild_id: guildFilter(guildId) }).toArray();
  const existing = new Set(docs.map((d) => String(d.event_key)));
  const missing = defaultTet2027Schedule().filter((d) => !existing.has(d.eventKey));
  for (const def of missing) {
    const doc: Document = {
      guild_id: snowflakeToLong(guildId),
      event_key: def.eventKey,
      title: def.title,
      description: def.description,
      start_at: def.startAt,
      end_at: def.endAt,
      channel_id: null,
      reminded_5m: false,
      started_notified: false,
      enabled: true,
    };
    await col.updateOne(
      { guild_id: guildFilter(guildId), event_key: def.eventKey },
      { $setOnInsert: doc },
      { upsert: true },
    );
    docs.push(doc);
  }
  return docs;
}

export async function listTetSchedules(params: {
  db: Db;
  guildId: string;
  viewerId: string | null;
}): Promise<TetScheduleRow[]> {
  const { db, guildId, viewerId } = params;
  const remCol = db.collection<Document>("tet_event_reminders");
  const [docs, countDocs, viewerDocs] = await Promise.all([
    ensureTetSchedules(db, guildId),
    remCol
      .aggregate([
        { $match: { guild_id: guildFilter(guildId) } },
        { $group: { _id: "$event_key", total: { $sum: 1 } } },
      ])
      .toArray(),
    viewerId
      ? remCol.find({ guild_id: guildFilter(guildId), user_id: userFilter(viewerId) }).toArray()
      : Promise.resolve([] as Document[]),
  ]);

  const counts = new Map<string, number>();
  for (const c of countDocs) counts.set(String(c._id), Number(c.total ?? 0));
  const viewerKeys = new Set(viewerDocs.map((d) => String(d.event_key)));
  const byKey = new Map<string, Document>();
  for (const d of docs) byKey.set(String(d.event_key), d);

  return TET_EVENT_KEYS.flatMap((key) => {
    const d = byKey.get(key);
    if (!d) return [];
    const rawCh = d.channel_id;
    return [
      {
        eventKey: key,
        title: String(d.title ?? ""),
        description: String(d.description ?? ""),
        lunarLabel: lunarLabelFor(key),
        startAt: Number(d.start_at ?? 0),
        endAt: Number(d.end_at ?? d.start_at ?? 0),
        channelId: rawCh !== null && rawCh !== undefined && String(rawCh) !== "0" ? String(rawCh) : null,
        enabled: d.enabled !== false,
        subscriberCount: counts.get(key) ?? 0,
        viewerSubscribed: viewerKeys.has(key),
      },
    ];
  });
}

export async function setTetReminder(params: {
  db: Db;
  guildId: string;
  userId: string;
  eventKey: TetEventKey | "all";
  subscribe: boolean;
  nowSec?: number;
}): Promise<TetEventKey[]> {
  const { db, guildId, userId, subscribe } = params;
  if (!/^[1-9]\d{15,19}$/.test(userId)) {
    throw new Error("Tài khoản Discord không hợp lệ.");
  }
  const nowSec = params.nowSec ?? Date.now() / 1000;
  const col = db.collection<Document>("tet_event_reminders");
  let targets: TetEventKey[];
  if (params.eventKey === "all") {
    if (subscribe) {
      const docs = await ensureTetSchedules(db, guildId);
      targets = docs
        .filter((d) => d.enabled !== false && Number(d.start_at ?? 0) > nowSec)
        .map((d) => String(d.event_key))
        .filter(isTetEventKey);
    } else {
      targets = [...TET_EVENT_KEYS];
    }
  } else {
    targets = [params.eventKey];
  }

  for (const key of targets) {
    const filter = { guild_id: guildFilter(guildId), event_key: key, user_id: userFilter(userId) };
    if (subscribe) {
      await col.updateOne(
        filter,
        {
          $setOnInsert: {
            guild_id: snowflakeToLong(guildId),
            event_key: key,
            user_id: snowflakeToLong(userId),
            subscribed_at: nowSec,
            notified_5m: false,
          },
        },
        { upsert: true },
      );
    } else {
      await col.deleteMany(filter);
    }
  }
  return targets;
}

export async function updateTetSchedule(params: {
  db: Db;
  guildId: string;
  eventKey: TetEventKey;
  startAt?: number;
  channelId?: string | null;
  enabled?: boolean;
  nowSec?: number;
}): Promise<void> {
  const { db, guildId, eventKey } = params;
  const nowSec = params.nowSec ?? Date.now() / 1000;
  const docs = await ensureTetSchedules(db, guildId);
  const current = docs.find((d) => String(d.event_key) === eventKey);
  if (!current) throw new Error("Không tìm thấy sự kiện.");

  const set: Document = {};
  let resetReminders = false;
  if (typeof params.startAt === "number") {
    if (!Number.isFinite(params.startAt) || params.startAt <= 0) {
      throw new Error("Thời gian bắt đầu không hợp lệ.");
    }
    const duration = Math.max(
      60,
      Number(current.end_at ?? 0) - Number(current.start_at ?? 0),
    );
    set.start_at = params.startAt;
    set.end_at = params.startAt + duration;
    if (params.startAt > nowSec) {
      set.reminded_5m = false;
      set.started_notified = false;
      resetReminders = true;
    }
  }
  if (params.channelId !== undefined) {
    if (params.channelId === null || params.channelId === "") {
      set.channel_id = null;
    } else if (/^[1-9]\d{15,19}$/.test(params.channelId)) {
      set.channel_id = snowflakeToLong(params.channelId);
    } else {
      throw new Error("Channel ID không hợp lệ.");
    }
  }
  if (typeof params.enabled === "boolean") set.enabled = params.enabled;
  if (Object.keys(set).length === 0) return;

  await db
    .collection<Document>("tet_event_schedules")
    .updateOne({ guild_id: guildFilter(guildId), event_key: eventKey }, { $set: set });
  if (resetReminders) {
    await db
      .collection<Document>("tet_event_reminders")
      .updateMany(
        { guild_id: guildFilter(guildId), event_key: eventKey },
        { $set: { notified_5m: false } },
      );
  }
}
