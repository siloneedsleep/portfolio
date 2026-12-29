import crypto from "crypto";

const CODE_REGEX = /\b(MDNT[A-Z0-9]{6})\b/i;

export interface SepayWebhookPayload {
  id?: number | string;
  gateway?: string;
  transactionDate?: string;
  accountNumber?: string;
  subAccount?: string | null;
  code?: string | null;
  content?: string;
  transferType?: string;
  description?: string;
  transferAmount?: number | string;
  referenceCode?: string | null;
  accumulated?: number | string;
}

/**
 * Verifies SePay's `Authorization: Apikey <KEY>` header using constant-time comparison.
 */
export function verifySepayApiKey(
  authHeader: string | null | undefined,
  expectedKey: string | undefined
): boolean {
  const secret = (expectedKey || "").trim();
  if (!secret || !authHeader) return false;
  const trimmed = authHeader.trim();
  const match = /^Apikey\s+(.+)$/i.exec(trimmed);
  if (!match) return false;
  const provided = match[1].trim();
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

/**
 * Extracts our `MDNTXXXXXX` payment code from SePay webhook fields.
 */
export function extractDonationCode(payload: SepayWebhookPayload): string | null {
  const candidates = [payload.code, payload.content, payload.description];
  for (const raw of candidates) {
    if (typeof raw !== "string" || !raw.trim()) continue;
    const direct = CODE_REGEX.exec(raw);
    if (direct) return direct[1].toUpperCase();
    const compact = raw.replace(/[^A-Za-z0-9]/g, "");
    const fallback = /(MDNT[A-Z0-9]{6})/i.exec(compact);
    if (fallback) return fallback[1].toUpperCase();
  }
  return null;
}

export function parseTransferAmount(raw: number | string | undefined): number {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : 0;
  }
  if (typeof raw === "string") {
    const num = Number(raw.replace(/[^\d.]/g, ""));
    return Number.isFinite(num) && num > 0 ? Math.round(num) : 0;
  }
  return 0;
}
