import type { Db } from "mongodb";
import type { Session } from "@/lib/moonys/auth";
import { assertNotBotBanned, BotBanForbiddenError } from "@/src/lib/bot-ban";
import {
  asSignedInt,
  formatMoonCoin,
  getOwnerBotId,
  hasOverdueUserLoan,
  isValidSnowflake,
  moonysDb,
  normalizeRoleTier,
  recordDocId,
  resolveActiveGuildId,
  snowflakeToLong,
  type StoredRecordDoc,
} from "@/src/lib/moonys-db";

export class PrestigePurchaseError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "PrestigePurchaseError";
    this.status = status;
  }
}

export function resolveSessionUserId(session: Session): string {
  if (session.discordId && isValidSnowflake(session.discordId)) {
    return session.discordId;
  }
  if (session.uid.startsWith("discord:")) {
    const tail = session.uid.slice("discord:".length).trim();
    if (isValidSnowflake(tail)) return tail;
  }
  return getOwnerBotId();
}

export function sanitizeVietnameseUserText(
  raw: string,
  maxLen: number,
): { ok: true; text: string } | { ok: false; error: string } {
  const collapsed = String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/[<>]/g, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!collapsed) {
    return { ok: false, error: "Nội dung không được để trống." };
  }
  if (collapsed.length > maxLen) {
    return {
      ok: false,
      error: `Nội dung tối đa ${maxLen} ký tự (hiện tại ${collapsed.length} ký tự).`,
    };
  }

  // Block links, invite spam, XSS schemes, and severe profanity
  const blockedPatterns = [
    /javascript\s*:/i,
    /data\s*:\s*text\/html/i,
    /on(?:error|load|click|mouseover)\s*=/i,
    /https?:\/\/\S+/i,
    /discord(?:\.gg|app\.com\/invite)\/\S+/i,
    /\b(?:đụ|địt|lồn|cặc|đéo|đĩ|fuck|bitch|nigger|porn|sex)\b/i,
  ];
  for (const pattern of blockedPatterns) {
    if (pattern.test(collapsed)) {
      return {
        ok: false,
        error:
          "Nội dung chứa từ ngữ không phù hợp hoặc đường dẫn bị chặn trên máy chủ Moonys.",
      };
    }
  }

  return { ok: true, text: collapsed };
}

let prestigeLedgerSeq = 100;
function nextPrestigeLedgerKey(nowMs: number): number {
  const trimmed = BigInt(nowMs) & ((1n << 39n) - 1n);
  prestigeLedgerSeq = (prestigeLedgerSeq + 1) & 0xfff;
  return Number((trimmed << 12n) | BigInt(prestigeLedgerSeq));
}

export async function readUserWalletQuick(params: {
  userId: string;
  guildId?: string | null;
  db?: Db;
}): Promise<{
  db: Db;
  guildId: string;
  wallet: number;
  infiniteBalance: boolean;
  inDebt: boolean;
  formattedWallet: string;
}> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const records = db.collection<StoredRecordDoc>("records");
  const doc = await records.findOne({
    _id: recordDocId("wallet", guildId, params.userId),
  });
  const body = doc?.body ?? {};
  const wallet = asSignedInt(body.wallet ?? body.balance, 0);
  const infiniteBalance = Boolean(
    body.infinite_balance || doc?.infinite_balance,
  );
  const inDebt = !infiniteBalance && wallet < 0;
  return {
    db,
    guildId,
    wallet,
    infiniteBalance,
    inDebt,
    formattedWallet: formatMoonCoin(wallet, infiniteBalance),
  };
}

/**
 * Atomically verifies economy eligibility (blocks BotBan, wallet < 0 with 403, overdue loans with 403)
 * and deducts `cost` MoonCoin via single-document `findOneAndUpdate` on `records` (`wallet/{guild}/{user}`).
 * Skips deduction ONLY when `infinite_balance === true`.
 */
export async function deductMoonCoinAtomic(params: {
  session: Session;
  cost: number;
  reason: string;
  db?: Db;
}): Promise<{
  db: Db;
  guildId: string;
  userId: string;
  deducted: number;
  walletAfter: number;
  infiniteBalance: boolean;
  formattedWalletAfter: string;
}> {
  const cost = Math.max(0, Math.trunc(params.cost));
  const userId = resolveSessionUserId(params.session);
  const roleTier = normalizeRoleTier(params.session.role);

  try {
    await assertNotBotBanned({
      userId,
      roleTier,
      action: "economy",
    });
  } catch (err) {
    if (err instanceof BotBanForbiddenError) {
      throw new PrestigePurchaseError(403, err.message);
    }
    throw err;
  }

  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(null, db);
  const records = db.collection<StoredRecordDoc>("records");
  const walletId = recordDocId("wallet", guildId, userId);

  const [existing, overdueLoan] = await Promise.all([
    records.findOne({ _id: walletId }),
    hasOverdueUserLoan({ db, guildId, userId }),
  ]);

  const body = existing?.body ?? {};
  const currentWallet = asSignedInt(body.wallet ?? body.balance, 0);
  const infiniteBalance = Boolean(
    body.infinite_balance || existing?.infinite_balance,
  );

  if (!infiniteBalance && currentWallet < 0) {
    throw new PrestigePurchaseError(
      403,
      `Tài khoản đang âm số dư (${formatMoonCoin(currentWallet, false)}) — không thể thực hiện giao dịch MoonCoin cho đến khi trả hết nợ!`,
    );
  }

  if (!infiniteBalance && overdueLoan) {
    throw new PrestigePurchaseError(
      403,
      "Tài khoản đang có khoản vay quá hạn (/voan) — vui lòng tất toán nợ trước khi mở khóa tính năng danh vọng!",
    );
  }

  if (infiniteBalance || cost === 0) {
    return {
      db,
      guildId,
      userId,
      deducted: 0,
      walletAfter: currentWallet,
      infiniteBalance,
      formattedWalletAfter: formatMoonCoin(currentWallet, infiniteBalance),
    };
  }

  if (currentWallet < cost) {
    throw new PrestigePurchaseError(
      400,
      `Số dư ví không đủ! Cần ${cost.toLocaleString("vi-VN")} MoonCoin (hiện có ${formatMoonCoin(currentWallet, false)}).`,
    );
  }

  const updated = await records.findOneAndUpdate(
    {
      _id: walletId,
      infinite_balance: { $ne: true },
      "body.infinite_balance": { $ne: true },
      "body.wallet": { $gte: cost },
    },
    {
      $inc: {
        "body.wallet": -cost,
        "body.balance": -cost,
        score: -cost,
      },
    },
    { returnDocument: "after" },
  );

  if (!updated) {
    const recheck = await records.findOne({ _id: walletId });
    const reWallet = asSignedInt(
      recheck?.body?.wallet ?? recheck?.body?.balance,
      0,
    );
    if (reWallet < 0) {
      throw new PrestigePurchaseError(
        403,
        "Tài khoản đang âm số dư (Nợ MoonCoin) — giao dịch bị từ chối.",
      );
    }
    throw new PrestigePurchaseError(
      400,
      `Số dư ví không đủ ${cost.toLocaleString("vi-VN")} MoonCoin cho giao dịch này.`,
    );
  }

  const walletAfter = asSignedInt(
    updated.body?.wallet ?? updated.body?.balance,
    0,
  );

  // Best-effort economy ledger audit entry
  const nowMs = Date.now();
  const guildLong = snowflakeToLong(guildId);
  const userLong = snowflakeToLong(userId);
  const ledgerKey = nextPrestigeLedgerKey(nowMs);
  const stampSec = Math.max(1, Math.floor(nowMs / 1000));
  await records
    .replaceOne(
      { _id: recordDocId("economy_ledger", guildId, ledgerKey) },
      {
        guild: guildLong,
        bucket: "economy_ledger",
        key: ledgerKey,
        score: stampSec,
        body: {
          guild_id: guildLong,
          id: ledgerKey,
          user_id: userLong,
          delta: -cost,
          account: "wallet",
          reason: params.reason.slice(0, 120),
          created_at: stampSec,
        },
      },
      { upsert: true },
    )
    .catch(() => undefined);

  return {
    db,
    guildId,
    userId,
    deducted: cost,
    walletAfter,
    infiniteBalance: false,
    formattedWalletAfter: formatMoonCoin(walletAfter, false),
  };
}

/**
 * Refunds an atomic deduction if an optimistic concurrency write (e.g. Monument tile version)
 * lost a race milliseconds later, or credits 20% takeover cashback to a displaced finite owner.
 */
export async function creditFiniteWalletAtomic(params: {
  db: Db;
  guildId: string;
  userId: string;
  amount: number;
  reason: string;
}): Promise<void> {
  const amount = Math.max(0, Math.trunc(params.amount));
  if (amount <= 0 || !isValidSnowflake(params.userId)) return;

  const records = params.db.collection<StoredRecordDoc>("records");
  const walletId = recordDocId("wallet", params.guildId, params.userId);
  const updated = await records.findOneAndUpdate(
    {
      _id: walletId,
      infinite_balance: { $ne: true },
      "body.infinite_balance": { $ne: true },
    },
    {
      $inc: {
        "body.wallet": amount,
        "body.balance": amount,
        score: amount,
      },
    },
    { returnDocument: "after" },
  );

  if (updated) {
    const nowMs = Date.now();
    const guildLong = snowflakeToLong(params.guildId);
    const userLong = snowflakeToLong(params.userId);
    const ledgerKey = nextPrestigeLedgerKey(nowMs);
    const stampSec = Math.max(1, Math.floor(nowMs / 1000));
    await records
      .replaceOne(
        { _id: recordDocId("economy_ledger", params.guildId, ledgerKey) },
        {
          guild: guildLong,
          bucket: "economy_ledger",
          key: ledgerKey,
          score: stampSec,
          body: {
            guild_id: guildLong,
            id: ledgerKey,
            user_id: userLong,
            delta: amount,
            account: "wallet",
            reason: params.reason.slice(0, 120),
            created_at: stampSec,
          },
        },
        { upsert: true },
      )
      .catch(() => undefined);
  }
}
