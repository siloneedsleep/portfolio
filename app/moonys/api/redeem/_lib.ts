import { createHash, randomInt } from "node:crypto";
import { Long, type Document } from "mongodb";
import type { Session } from "@/lib/moonys/auth";
import {
  asNonNegInt,
  getOwnerBotId,
  longToString,
  MOONYS_OFFICIAL_GUILD_ID,
  moonysDb,
  recordDocId,
  REDEEM_CODE_RE,
  resolveActiveGuildId,
  snowflakeToLong,
  type StoredRecordDoc,
} from "@/src/lib/moonys-db";

export type RewardPreviewItem = {
  id: string;
  label: string;
  amount: number;
  unit: "OwO" | "VND" | "MoonCoin" | "EXP" | "Snowflake";
  weightPercent: number | null;
  color: string;
  isJackpot: boolean;
};

export type WheelSegment = {
  id: string;
  label: string;
  shortLabel: string;
  amount: number;
  color: string;
  isJackpot: boolean;
  weightPercent: number;
};

export type GachaPoolEntry = {
  id: string;
  label: string;
  amount: number;
  weight: number;
  color: string;
  is_jackpot: boolean;
};

const CLAIM_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function normalizeCode(raw: string): string {
  return String(raw || "").trim().toUpperCase();
}

export function resolveSessionDiscordUserId(session: Session): string {
  if (session.discordId && /^\d{15,21}$/.test(session.discordId)) {
    return session.discordId;
  }
  if (session.uid.startsWith("discord:")) {
    const tail = session.uid.slice("discord:".length).trim();
    if (/^\d{15,21}$/.test(tail)) return tail;
  }
  return getOwnerBotId();
}

export function computeRedeemRecordKeyStr(normCode: string): string {
  const digest = createHash("sha256").update(normCode, "utf8").digest();
  const raw64 = digest.readBigUInt64BE(0) & 0x7fff_ffff_ffff_ffffn;
  return (raw64 === 0n ? 1n : raw64).toString();
}

export function generateClaimId(): string {
  let suffix = "";
  for (let i = 0; i < 8; i += 1) {
    suffix += CLAIM_ALPHABET[randomInt(0, CLAIM_ALPHABET.length)];
  }
  return `CLM-${suffix}`;
}

export function sanitizeRewardPool(
  rawPool: unknown,
  keyType: "owo" | "vnd",
): GachaPoolEntry[] {
  if (keyType === "vnd") {
    return [
      {
        id: "vnd_10k",
        label: "10,000 VND",
        amount: 10_000,
        weight: 100,
        color: "#F59E0B",
        is_jackpot: true,
      },
    ];
  }

  const parsed: GachaPoolEntry[] = [];
  if (Array.isArray(rawPool)) {
    for (const item of rawPool) {
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      const weight = Number(obj.weight ?? 0);
      const amount = Math.max(0, Math.trunc(Number(obj.amount ?? 0)));
      if (!Number.isFinite(weight) || weight <= 0 || amount <= 0) continue;
      parsed.push({
        id: String(obj.id || `owo_${amount}`),
        label: String(obj.label || `${amount.toLocaleString("vi-VN")} OwO`),
        amount,
        weight,
        color: String(obj.color || "#A855F7"),
        is_jackpot: Boolean(obj.is_jackpot),
      });
    }
  }

  if (parsed.length > 0) return parsed;
  return [
    {
      id: "owo_15k",
      label: "15,000 OwO",
      amount: 15_000,
      weight: 55,
      color: "#38BDF8",
      is_jackpot: false,
    },
    {
      id: "owo_30k",
      label: "30,000 OwO",
      amount: 30_000,
      weight: 30,
      color: "#A855F7",
      is_jackpot: false,
    },
    {
      id: "owo_60k",
      label: "60,000 OwO",
      amount: 60_000,
      weight: 15,
      color: "#F59E0B",
      is_jackpot: true,
    },
  ];
}

export function rollWeightedPoolEntry(pool: GachaPoolEntry[]): GachaPoolEntry {
  const SCALE = 10_000;
  const scaledWeights = pool.map((e) =>
    Math.max(1, Math.round(e.weight * SCALE)),
  );
  const totalScaled = scaledWeights.reduce((acc, w) => acc + w, 0);
  const roll = randomInt(0, totalScaled);
  let cursor = 0;
  for (let i = 0; i < pool.length; i += 1) {
    cursor += scaledWeights[i];
    if (roll < cursor) {
      return pool[i];
    }
  }
  return pool[pool.length - 1];
}

function compactSliceLabel(amount: number, keyType: "owo" | "vnd"): string {
  if (keyType === "vnd") {
    return `${Math.round(amount / 1000)}K VND`;
  }
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(amount % 1_000_000 === 0 ? 0 : 1)}M OwO`;
  }
  if (amount >= 1_000) {
    return `${Math.round(amount / 1000)}K OwO`;
  }
  return `${amount} OwO`;
}

export function buildWheelAndWinningSlice(
  pool: GachaPoolEntry[],
  wonEntry: GachaPoolEntry,
  keyType: "owo" | "vnd",
): {
  segments: WheelSegment[];
  winningIndex: number;
  stopAngleOffset: number;
} {
  const totalWeight = Math.max(
    0.0001,
    pool.reduce((acc, item) => acc + item.weight, 0),
  );

  let orderedEntries: GachaPoolEntry[];
  if (keyType === "vnd") {
    const goldPalette = [
      "#F59E0B",
      "#10B981",
      "#EAB308",
      "#059669",
      "#D97706",
      "#14B8A6",
      "#FBBF24",
      "#10B981",
    ];
    orderedEntries = goldPalette.map((color, idx) => ({
      id: `vnd_10k_${idx}`,
      label: wonEntry.label,
      amount: wonEntry.amount,
      weight: 100 / goldPalette.length,
      color,
      is_jackpot: true,
    }));
  } else if (pool.length === 4) {
    // 8 balanced visual slices with single gold jackpot slice for high-tension near-misses
    orderedEntries = [
      pool[0],
      pool[1],
      pool[2],
      pool[0],
      pool[3],
      pool[1],
      pool[0],
      pool[2],
    ];
  } else if (pool.length === 6) {
    orderedEntries = [
      pool[0],
      pool[2],
      pool[1],
      pool[4],
      pool[0],
      pool[3],
      pool[1],
      pool[5],
    ];
  } else {
    orderedEntries = [...pool];
  }

  const segments: WheelSegment[] = orderedEntries.map((entry) => ({
    id: entry.id,
    label: entry.label,
    shortLabel: compactSliceLabel(entry.amount, keyType),
    amount: entry.amount,
    color: entry.color,
    isJackpot: Boolean(entry.is_jackpot),
    weightPercent: Number(((entry.weight / totalWeight) * 100).toFixed(2)),
  }));

  const candidateIndices: number[] = [];
  for (let idx = 0; idx < segments.length; idx += 1) {
    if (
      keyType === "vnd" ||
      segments[idx].id === wonEntry.id ||
      segments[idx].amount === wonEntry.amount
    ) {
      candidateIndices.push(idx);
    }
  }
  const winningIndex =
    candidateIndices.length > 0
      ? candidateIndices[randomInt(0, candidateIndices.length)]
      : 0;

  // Inner 60% of the winning slice: ±30% of slice angle from slice center
  const sliceDeg = 360 / segments.length;
  const maxHalfOffsetMilliDeg = Math.max(
    500,
    Math.floor(sliceDeg * 0.3 * 1000),
  );
  const offsetMilli = randomInt(
    -maxHalfOffsetMilliDeg,
    maxHalfOffsetMilliDeg + 1,
  );
  const stopAngleOffset = Number((offsetMilli / 1000).toFixed(3));

  return { segments, winningIndex, stopAngleOffset };
}

export async function inspectRegularGiftcode(params: {
  normCode: string;
  userId: string;
}): Promise<
  | {
      ok: true;
      code: string;
      note: string | null;
      rewardPreviewList: RewardPreviewItem[];
      remainingUses: number | null;
      maxUses: number;
    }
  | { ok: false; status: number; error: string }
> {
  const { normCode, userId } = params;
  if (!REDEEM_CODE_RE.test(normCode)) {
    return {
      ok: false,
      status: 404,
      error: `Mã "${normCode}" không tồn tại hoặc không đúng định dạng.`,
    };
  }

  const db = await moonysDb();
  const guildId = await resolveActiveGuildId(null, db);
  const keyStr = computeRedeemRecordKeyStr(normCode);
  const records = db.collection<StoredRecordDoc>("records");
  const codeDoc = await records.findOne({
    _id: recordDocId("redeem_code", guildId, keyStr),
  });

  let body: Document | null = codeDoc?.body ?? null;
  if (
    !body ||
    normalizeCode(String(body.code || "")) !== normCode ||
    !body.active
  ) {
    const legacyDoc = await db
      .collection("redeem_codes")
      .findOne({ code: normCode, active: { $ne: false } })
      .catch(() => null);
    body = legacyDoc ?? null;
  }

  if (!body) {
    return {
      ok: false,
      status: 404,
      error: `Mã "${normCode}" không tồn tại hoặc đã bị vô hiệu hóa.`,
    };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt =
    typeof body.expires_at === "number" && body.expires_at > 0
      ? body.expires_at
      : null;
  if (expiresAt !== null && nowSec >= expiresAt) {
    return {
      ok: false,
      status: 410,
      error: `Mã Giftcode "${normCode}" đã hết thời hạn sử dụng.`,
    };
  }

  const claimedByRaw: unknown[] = Array.isArray(body.claimed_by)
    ? body.claimed_by
    : [];
  const claimedSet = new Set(claimedByRaw.map(longToString));
  if (claimedSet.has(userId)) {
    return {
      ok: false,
      status: 409,
      error: `Bạn đã nhập mã Giftcode "${normCode}" trước đó rồi.`,
    };
  }

  const rawMax = body.max_uses;
  const maxUses =
    rawMax === null || rawMax === undefined ? 0 : asNonNegInt(rawMax, 1);
  const usedCount = asNonNegInt(body.used_count, 0);
  if (maxUses > 0 && usedCount >= maxUses) {
    return {
      ok: false,
      status: 409,
      error: `Mã Giftcode "${normCode}" đã hết lượt sử dụng trên toàn máy chủ.`,
    };
  }

  const mooncoin = asNonNegInt(body.mooncoin, 0);
  const xp = asNonNegInt(body.xp, 0);
  const snowflakes = asNonNegInt(body.snowflakes, 0);
  const rewardPreviewList: RewardPreviewItem[] = [];

  if (mooncoin > 0) {
    rewardPreviewList.push({
      id: "mc",
      label: `+${mooncoin.toLocaleString("vi-VN")} MoonCoin`,
      amount: mooncoin,
      unit: "MoonCoin",
      weightPercent: null,
      color: "#34D399",
      isJackpot: mooncoin >= 100_000,
    });
  }
  if (xp > 0) {
    rewardPreviewList.push({
      id: "xp",
      label: `+${xp.toLocaleString("vi-VN")} EXP`,
      amount: xp,
      unit: "EXP",
      weightPercent: null,
      color: "#A855F7",
      isJackpot: false,
    });
  }
  if (snowflakes > 0) {
    rewardPreviewList.push({
      id: "snow",
      label: `+${snowflakes.toLocaleString("vi-VN")} Bông tuyết`,
      amount: snowflakes,
      unit: "Snowflake",
      weightPercent: null,
      color: "#38BDF8",
      isJackpot: false,
    });
  }

  return {
    ok: true,
    code: normCode,
    note: typeof body.note === "string" ? body.note : null,
    rewardPreviewList,
    remainingUses: maxUses === 0 ? null : Math.max(0, maxUses - usedCount),
    maxUses,
  };
}

export async function fireOptionalGachaWebhook(payload: {
  claimId: string;
  userId: string;
  username: string;
  displayName: string;
  code: string;
  keyType: "owo" | "vnd";
  sourceTier: number;
  tierLabel: string;
  prizeLabel: string;
  isTestMode: boolean;
}): Promise<void> {
  if (payload.isTestMode) return;
  const webhookUrl = (process.env.DISCORD_GACHA_WEBHOOK_URL || "").trim();
  if (!webhookUrl.startsWith("https://discord.com/api/webhooks/")) return;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2800);
  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        content: `🔔 <@${getOwnerBotId()}> — Thành viên <@${payload.userId}> (**${payload.displayName}**) vừa quay trúng **${payload.prizeLabel}** từ Key \`${payload.code}\` (Bậc ${payload.sourceTier} — ${payload.tierLabel} • Claim \`${payload.claimId}\`)!`,
        allowed_mentions: { users: [getOwnerBotId()] },
      }),
    });
  } catch {
    // Best-effort optional webhook; primary notification is guaranteed via gacha_payout_claims watcher in moonys-bot.
  } finally {
    clearTimeout(timer);
  }
}

export function coerceGuildLong(rawGuildId: unknown): Long {
  const asStr = longToString(rawGuildId);
  if (/^\d{15,21}$/.test(asStr)) {
    return snowflakeToLong(asStr);
  }
  return snowflakeToLong(MOONYS_OFFICIAL_GUILD_ID);
}
