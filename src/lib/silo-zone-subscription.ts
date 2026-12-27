import { randomInt } from "node:crypto";
import { Long, type ClientSession, type Collection, type Db, type Document } from "mongodb";
import { mongoClient, moonysDb } from "../../lib/moonys/mongodb.ts";
import { assertNotBotBanned } from "./bot-ban.ts";
import {
  asSignedInt,
  getOwnerBotId,
  isValidSnowflake,
  recordDocId,
  resolveActiveGuildId,
} from "./moonys-db.ts";

export const SILO_SUB_COLLECTION = "silo_zone_subscriptions";
export const SILO_SUB_PRICE_PER_MONTH = 20_000_000;
export const SILO_SUB_DAYS_PER_MONTH = 30;
export const SILO_SUB_MS_PER_MONTH = SILO_SUB_DAYS_PER_MONTH * 24 * 60 * 60 * 1000;
export const SILO_SUB_REMIND_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
export const SILO_SUB_MAX_MONTHS_PER_TX = 12;
export const SILO_DEFAULT_OWNER_ID = "914831312295165982";

const INFINITE_RANK_SCORE = 9_007_199_254_740_000;

export function getSiloOwnerId(): string {
  const envOwner = getOwnerBotId();
  return isValidSnowflake(envOwner) ? envOwner : SILO_DEFAULT_OWNER_ID;
}

export function isSiloOwnerId(userId: string | null | undefined): boolean {
  const uid = String(userId ?? "").trim();
  if (!uid) return false;
  return uid === SILO_DEFAULT_OWNER_ID || uid === getSiloOwnerId();
}

export type SiloZoneSubscriptionDoc = {
  _id: string;
  user_id: string;
  guild_id: string;
  expires_at: Date;
  total_months_purchased: number;
  total_spent_mooncoin: number;
  last_purchased_at: Date;
  last_purchase_source: "web" | "bot" | "admin_grant";
  reminded_for_expires_at: Date | null;
  reminded_at: Date | null;
  dm_reminder_failed: boolean;
  created_at: Date;
  updated_at: Date;
};

export type SiloSubscriptionStatus = {
  user_id: string;
  has_access: boolean;
  is_owner: boolean;
  is_active: boolean;
  expiring_soon: boolean;
  expires_at: string | null;
  remaining_seconds: number;
  remaining_days: number;
  total_months_purchased: number;
  total_spent_mooncoin: number;
  price_per_month: number;
  days_per_month: number;
  max_months_per_tx: number;
};

export function computeStackedExpiry(
  currentExpiresAt: Date | string | null | undefined,
  months: number,
  nowMs = Date.now(),
): Date {
  const safeMonths = Math.max(1, Math.min(SILO_SUB_MAX_MONTHS_PER_TX, Math.trunc(months)));
  const curMs =
    currentExpiresAt instanceof Date
      ? currentExpiresAt.getTime()
      : typeof currentExpiresAt === "string"
        ? Date.parse(currentExpiresAt)
        : 0;
  const baseMs = Number.isFinite(curMs) && curMs > nowMs ? curMs : nowMs;
  return new Date(baseMs + safeMonths * SILO_SUB_MS_PER_MONTH);
}

export function computeSiloSubscriptionView(
  doc: Partial<SiloZoneSubscriptionDoc> | null | undefined,
  userId: string,
  nowMs = Date.now(),
): SiloSubscriptionStatus {
  const isOwner = isSiloOwnerId(userId);
  const expMs =
    doc?.expires_at instanceof Date
      ? doc.expires_at.getTime()
      : typeof doc?.expires_at === "string"
        ? Date.parse(doc.expires_at)
        : 0;
  const hasValidExpiry = Number.isFinite(expMs) && expMs > 0;
  const remainingMs = hasValidExpiry ? Math.max(0, expMs - nowMs) : 0;
  const isActive = hasValidExpiry && remainingMs > 0;
  const expiringSoon = !isOwner && isActive && remainingMs <= SILO_SUB_REMIND_WINDOW_MS;

  return {
    user_id: userId,
    has_access: isOwner || isActive,
    is_owner: isOwner,
    is_active: isActive,
    expiring_soon: expiringSoon,
    expires_at: hasValidExpiry ? new Date(expMs).toISOString() : null,
    remaining_seconds: Math.floor(remainingMs / 1000),
    remaining_days: Math.ceil(remainingMs / (24 * 60 * 60 * 1000)),
    total_months_purchased: Math.max(0, Math.trunc(Number(doc?.total_months_purchased ?? 0) || 0)),
    total_spent_mooncoin: Math.max(0, Math.trunc(Number(doc?.total_spent_mooncoin ?? 0) || 0)),
    price_per_month: SILO_SUB_PRICE_PER_MONTH,
    days_per_month: SILO_SUB_DAYS_PER_MONTH,
    max_months_per_tx: SILO_SUB_MAX_MONTHS_PER_TX,
  };
}

export function shouldSendExpiryReminder(
  doc: Pick<SiloZoneSubscriptionDoc, "expires_at" | "reminded_for_expires_at">,
  nowMs = Date.now(),
): boolean {
  const expMs = doc.expires_at instanceof Date ? doc.expires_at.getTime() : 0;
  if (!Number.isFinite(expMs) || expMs <= nowMs) return false;
  if (expMs - nowMs > SILO_SUB_REMIND_WINDOW_MS) return false;
  const remMs =
    doc.reminded_for_expires_at instanceof Date ? doc.reminded_for_expires_at.getTime() : 0;
  return remMs !== expMs;
}

type StoredRecordDoc = {
  _id: string;
  guild: Long;
  bucket: string;
  key: Long;
  score: number;
  body: Document;
  infinite_balance?: boolean;
};

let subIndexesPromise: Promise<void> | null = null;
async function ensureSubIndexes(db: Db): Promise<void> {
  if (!subIndexesPromise) {
    subIndexesPromise = db
      .collection<SiloZoneSubscriptionDoc>(SILO_SUB_COLLECTION)
      .createIndex({ expires_at: 1 })
      .then(() => undefined)
      .catch(() => {
        subIndexesPromise = null;
      });
  }
  await subIndexesPromise;
}

export async function getUserWalletSnapshot(
  userId: string,
  guildIdArg?: string,
  dbArg?: Db,
): Promise<{ guild_id: string; wallet: number; infinite_balance: boolean }> {
  const db = dbArg ?? (await moonysDb());
  const guildId = guildIdArg && isValidSnowflake(guildIdArg) ? guildIdArg : await resolveActiveGuildId(undefined, db);
  if (!isValidSnowflake(userId) || !isValidSnowflake(guildId)) {
    return { guild_id: guildId || "", wallet: 0, infinite_balance: false };
  }
  const walletId = recordDocId("wallet", guildId, userId);
  const doc = await db.collection<StoredRecordDoc>("records").findOne({ _id: walletId });
  const wallet = asSignedInt(doc?.body?.wallet, 0);
  const infinite = Boolean(doc?.infinite_balance || doc?.body?.infinite_balance);
  return { guild_id: guildId, wallet, infinite_balance: infinite };
}

export async function getSiloSubscriptionStatus(
  userId: string,
  dbArg?: Db,
): Promise<SiloSubscriptionStatus> {
  const db = dbArg ?? (await moonysDb());
  await ensureSubIndexes(db);
  const doc = await db
    .collection<SiloZoneSubscriptionDoc>(SILO_SUB_COLLECTION)
    .findOne({ _id: userId });
  return computeSiloSubscriptionView(doc, userId);
}

export async function listActiveSiloUserIds(dbArg?: Db): Promise<string[]> {
  const db = dbArg ?? (await moonysDb());
  await ensureSubIndexes(db);
  const now = new Date();
  const docs = await db
    .collection<SiloZoneSubscriptionDoc>(SILO_SUB_COLLECTION)
    .find({ expires_at: { $gt: now } }, { projection: { _id: 1, user_id: 1 } })
    .toArray();
  const ids = new Set<string>([SILO_DEFAULT_OWNER_ID, getSiloOwnerId()]);
  for (const d of docs) {
    const uid = String(d.user_id || d._id || "").trim();
    if (isValidSnowflake(uid)) {
      ids.add(uid);
    }
  }
  return Array.from(ids);
}

async function runWithOptionalTx<T>(
  work: (db: Db, session: ClientSession | undefined) => Promise<T>,
  injectedDb?: Db,
): Promise<T> {
  if (injectedDb) {
    return work(injectedDb, undefined);
  }
  const [client, db] = await Promise.all([mongoClient(), moonysDb()]);
  const session = client.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(db, session);
    });
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/Transaction numbers are only allowed on a replica set/i.test(msg)) {
      return work(db, undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export type PurchaseSiloSubscriptionResult = {
  ok: true;
  months: number;
  cost: number;
  wallet_after: number;
  infinite_balance: boolean;
  subscription: SiloSubscriptionStatus;
};

export async function purchaseSiloSubscription(params: {
  userId: string;
  guildId?: string;
  months: number;
  source?: "web" | "bot";
  db?: Db;
}): Promise<PurchaseSiloSubscriptionResult> {
  const userId = String(params.userId ?? "").trim();
  if (!isValidSnowflake(userId)) {
    throw new Error("Discord User ID không hợp lệ.");
  }
  const months = Math.trunc(Number(params.months));
  if (!Number.isFinite(months) || months < 1 || months > SILO_SUB_MAX_MONTHS_PER_TX) {
    throw new Error(`Số tháng mua phải từ 1 đến ${SILO_SUB_MAX_MONTHS_PER_TX}.`);
  }

  const dbForChecks = params.db ?? (await moonysDb());
  await ensureSubIndexes(dbForChecks);
  const guildId =
    params.guildId && isValidSnowflake(params.guildId)
      ? params.guildId
      : await resolveActiveGuildId(undefined, dbForChecks);
  if (!isValidSnowflake(guildId)) {
    throw new Error("Không tìm thấy máy chủ Moonys để thanh toán MoonCoin.");
  }

  await assertNotBotBanned({
    db: dbForChecks,
    guildId,
    userId,
    action: "economy",
  });

  const cost = months * SILO_SUB_PRICE_PER_MONTH;
  const source = params.source ?? "web";

  return runWithOptionalTx(async (db, session) => {
    const records: Collection<StoredRecordDoc> = db.collection<StoredRecordDoc>("records");
    const subs = db.collection<SiloZoneSubscriptionDoc>(SILO_SUB_COLLECTION);
    const guildLong = Long.fromString(guildId);
    const userLong = Long.fromString(userId);
    const walletId = recordDocId("wallet", guildId, userId);

    const existingWalletDoc = await records.findOne({ _id: walletId }, { session });
    const oldWallet = asSignedInt(existingWalletDoc?.body?.wallet, 0);
    const oldInfinite = Boolean(
      isSiloOwnerId(userId) ||
        existingWalletDoc?.infinite_balance ||
        existingWalletDoc?.body?.infinite_balance,
    );

    if (!oldInfinite && oldWallet < cost) {
      const missing = cost - Math.max(0, oldWallet);
      throw new Error(
        `Không đủ MoonCoin. Cần ${cost.toLocaleString("vi-VN")} MC, hiện có ${Math.max(0, oldWallet).toLocaleString("vi-VN")} MC (thiếu ${missing.toLocaleString("vi-VN")} MC).`,
      );
    }

    const newWallet = oldInfinite ? oldWallet : Math.max(0, oldWallet - cost);
    const score = oldInfinite ? INFINITE_RANK_SCORE : newWallet;
    const nextBody: Document = {
      ...(existingWalletDoc?.body ?? {}),
      guild_id: guildLong,
      id: userLong,
      wallet: newWallet,
      infinite_balance: oldInfinite,
    };

    const { _id: _omit, ...walletPayload } = {
      _id: walletId,
      guild: guildLong,
      bucket: "wallet",
      key: userLong,
      score,
      body: nextBody,
      infinite_balance: oldInfinite,
    };
    await records.replaceOne({ _id: walletId }, walletPayload, { upsert: true, session });

    const nowMs = Date.now();
    const nowSec = Math.floor(nowMs / 1000);
    const nowDate = new Date(nowMs);

    if (!oldInfinite && cost > 0) {
      const ledgerId = Long.fromNumber(nowMs * 1000 + randomInt(0, 1000));
      const ledgerDocId = recordDocId("economy_ledger", guildId, ledgerId.toString());
      await records.replaceOne(
        { _id: ledgerDocId },
        {
          guild: guildLong,
          bucket: "economy_ledger",
          key: ledgerId,
          score: nowSec,
          body: {
            guild_id: guildLong,
            id: ledgerId,
            user_id: userLong,
            delta: -cost,
            account: "wallet",
            reason: `silo_zone_pass_${source}_${months}m`,
            balance_after: newWallet,
            ts: nowSec,
          },
        },
        { upsert: true, session },
      );
    }

    const existingSub = await subs.findOne({ _id: userId }, { session });
    const nextExpiresAt = computeStackedExpiry(existingSub?.expires_at ?? null, months, nowMs);
    const nextTotalMonths =
      Math.max(0, Math.trunc(Number(existingSub?.total_months_purchased ?? 0) || 0)) + months;
    const nextTotalSpent =
      Math.max(0, Math.trunc(Number(existingSub?.total_spent_mooncoin ?? 0) || 0)) +
      (oldInfinite ? 0 : cost);

    const updatedSubDoc: SiloZoneSubscriptionDoc = {
      _id: userId,
      user_id: userId,
      guild_id: guildId,
      expires_at: nextExpiresAt,
      total_months_purchased: nextTotalMonths,
      total_spent_mooncoin: nextTotalSpent,
      last_purchased_at: nowDate,
      last_purchase_source: source,
      reminded_for_expires_at: existingSub?.reminded_for_expires_at ?? null,
      reminded_at: existingSub?.reminded_at ?? null,
      dm_reminder_failed: false,
      created_at: existingSub?.created_at ?? nowDate,
      updated_at: nowDate,
    };

    await subs.replaceOne({ _id: userId }, updatedSubDoc, { upsert: true, session });

    return {
      ok: true,
      months,
      cost: oldInfinite ? 0 : cost,
      wallet_after: newWallet,
      infinite_balance: oldInfinite,
      subscription: computeSiloSubscriptionView(updatedSubDoc, userId, nowMs),
    };
  }, params.db);
}
