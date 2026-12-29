import type { Db } from "mongodb";
import { mongoClient, resolveMongoDbName } from "@/lib/moonys/mongodb";
import {
  extractDonationCode,
  parseTransferAmount,
  type SepayWebhookPayload,
  verifySepayApiKey,
} from "@/lib/moonys/sepay-utils";

export {
  extractDonationCode,
  parseTransferAmount,
  type SepayWebhookPayload,
  verifySepayApiKey,
};

export const SEPAY_DONATIONS_COLLECTION = "sepay_donations";
export const SEPAY_ORPHANS_COLLECTION = "sepay_orphan_transactions";

export interface SepayWebhookResult {
  ok: boolean;
  status: number;
  matched: boolean;
  duplicate?: boolean;
  ignored?: boolean;
  code?: string | null;
  message: string;
}

let sepayIndexesPromise: Promise<void> | null = null;

export function ensureSepayIndexes(db: Db): Promise<void> {
  if (!sepayIndexesPromise) {
    sepayIndexesPromise = Promise.allSettled([
      db
        .collection(SEPAY_DONATIONS_COLLECTION)
        .createIndexes([
          { key: { code: 1 }, unique: true },
          { key: { sepay_tx_id: 1 }, unique: true, sparse: true },
          { key: { status: 1, fulfilled: 1 } },
          { key: { guild_id: 1, user_id: 1, status: 1 } },
        ]),
      db
        .collection(SEPAY_ORPHANS_COLLECTION)
        .createIndex({ sepay_tx_id: 1 }, { unique: true, sparse: true }),
    ]).then(() => undefined);
  }
  return sepayIndexesPromise;
}

export async function processSepayWebhook(
  payload: SepayWebhookPayload,
  dbOverride?: Db
): Promise<SepayWebhookResult> {
  const transferType = String(payload.transferType || "").trim().toLowerCase();
  if (transferType !== "in") {
    return {
      ok: true,
      status: 200,
      matched: false,
      ignored: true,
      message: "Ignored non-incoming transaction",
    };
  }

  const paidAmount = parseTransferAmount(payload.transferAmount);
  if (paidAmount <= 0) {
    return {
      ok: true,
      status: 200,
      matched: false,
      ignored: true,
      message: "Ignored zero-amount transaction",
    };
  }

  const sepayTxId =
    payload.id !== undefined && payload.id !== null && String(payload.id).trim() !== ""
      ? String(payload.id).trim()
      : null;

  const db =
    dbOverride ?? (await mongoClient()).db(resolveMongoDbName());
  await ensureSepayIndexes(db);

  const donations = db.collection(SEPAY_DONATIONS_COLLECTION);
  const orphans = db.collection(SEPAY_ORPHANS_COLLECTION);

  // Idempotency guard: if this exact SePay transaction ID was already processed, return 200 immediately
  if (sepayTxId) {
    const existing = await donations.findOne({ sepay_tx_id: sepayTxId });
    if (existing) {
      return {
        ok: true,
        status: 200,
        matched: true,
        duplicate: true,
        code: String(existing.code || ""),
        message: "Duplicate transaction already processed",
      };
    }
  }

  const code = extractDonationCode(payload);
  const now = new Date();
  const gateway = String(payload.gateway || "Bank").trim();
  const referenceCode = payload.referenceCode ? String(payload.referenceCode).trim() : null;
  const rawContent = String(payload.content || payload.description || "").trim();

  if (code) {
    const updated = await donations.findOneAndUpdate(
      { code, status: { $in: ["pending", "expired"] } },
      {
        $set: {
          status: "paid",
          paid_amount: paidAmount,
          gateway,
          reference_code: referenceCode,
          sepay_tx_id: sepayTxId,
          raw_content: rawContent,
          paid_at: now,
          fulfilled: false,
          fulfilling: false,
        },
      },
      { returnDocument: "after" }
    );

    if (updated) {
      return {
        ok: true,
        status: 200,
        matched: true,
        code,
        message: `Matched donation ${code} for ${paidAmount} VND`,
      };
    }
  }

  // Record unmatched incoming transaction for auditing without failing the webhook
  try {
    await orphans.insertOne({
      sepay_tx_id: sepayTxId,
      extracted_code: code,
      paid_amount: paidAmount,
      gateway,
      account_number: payload.accountNumber ? String(payload.accountNumber) : null,
      reference_code: referenceCode,
      raw_content: rawContent,
      transaction_date: payload.transactionDate || null,
      received_at: now,
    });
  } catch {
    // Ignore duplicate orphan tx_id inserts
  }

  return {
    ok: true,
    status: 200,
    matched: false,
    code,
    message: "No pending donation matched; logged for audit",
  };
}
