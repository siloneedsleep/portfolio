import { NextRequest, NextResponse } from "next/server";
import { InMemoryRateLimiter } from "@/lib/rate-limit";
import { verifyAutoQuestLicense } from "@/src/lib/autoquest-access";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const MAX_BODY_BYTES = 16 * 1024;
const VERIFY_RATE_LIMIT_MAX = 30;
const VERIFY_RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000;

const verifyRateLimiter = new InMemoryRateLimiter();

function getAllowedExtensionIds(): string[] {
  return (process.env.AUTOQUEST_ALLOWED_EXTENSION_IDS || "")
    .split(/[\s,]+/)
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

function buildVerifyHeaders(request: NextRequest): {
  headers: Headers;
  extensionBlocked: boolean;
} {
  const headers = new Headers({
    "Cache-Control": "no-store, max-age=0",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  });

  const allowlist = getAllowedExtensionIds();
  const origin = request.headers.get("origin")?.trim() || "";
  let extensionBlocked = false;

  if (origin.startsWith("chrome-extension://")) {
    const extId = origin
      .slice("chrome-extension://".length)
      .split("/")[0]
      .trim()
      .toLowerCase();
    const isValidExtId = /^[a-z0-9_-]{16,64}$/.test(extId);
    const isAllowed = isValidExtId && (allowlist.length === 0 || allowlist.includes(extId));
    if (isAllowed) {
      headers.set("Access-Control-Allow-Origin", origin);
    } else {
      extensionBlocked = true;
    }
  } else if (
    /^https:\/\/(www\.)?siloneedsleep\.xyz$/i.test(origin) ||
    (process.env.NODE_ENV !== "production" && /^http:\/\/localhost:\d+$/.test(origin))
  ) {
    headers.set("Access-Control-Allow-Origin", origin);
  } else if (!origin && allowlist.length === 0) {
    headers.set("Access-Control-Allow-Origin", "*");
  }

  return { headers, extensionBlocked };
}

function getClientIp(request: NextRequest): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp.slice(0, 64);
  return "unknown";
}

export async function OPTIONS(request: NextRequest) {
  const { headers } = buildVerifyHeaders(request);
  return new NextResponse(null, { status: 204, headers });
}

export async function POST(request: NextRequest) {
  const { headers, extensionBlocked } = buildVerifyHeaders(request);

  if (extensionBlocked) {
    return NextResponse.json(
      {
        allowed: false,
        reasonCode: "forbidden_origin",
        expiresAt: null,
        remainingDays: 0,
        message: "Tiện ích mở rộng này không nằm trong danh sách được cấp phép.",
      },
      { status: 403, headers },
    );
  }

  let payload: Record<string, unknown> | null = null;
  try {
    const raw = await request.text();
    if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          allowed: false,
          reasonCode: "invalid_payload",
          expiresAt: null,
          remainingDays: 0,
          message: "Dữ liệu yêu cầu quá lớn.",
        },
        { status: 413, headers },
      );
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("invalid");
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      {
        allowed: false,
        reasonCode: "invalid_payload",
        expiresAt: null,
        remainingDays: 0,
        message: "Dữ liệu xác minh không hợp lệ.",
      },
      { status: 400, headers },
    );
  }

  const userId = typeof payload.userId === "string" ? payload.userId.trim() : "";
  const licenseKey =
    typeof payload.licenseKey === "string" ? payload.licenseKey : undefined;
  const deviceId = typeof payload.deviceId === "string" ? payload.deviceId : undefined;
  const edition = typeof payload.edition === "string" ? payload.edition : undefined;
  const product = typeof payload.product === "string" ? payload.product : undefined;
  const version = typeof payload.version === "string" ? payload.version : undefined;

  const clientIp = getClientIp(request);
  const rateLimitKey = `${clientIp}:${/^\d{17,20}$/.test(userId) ? userId : "invalid"}`;
  const rl = verifyRateLimiter.check(
    rateLimitKey,
    VERIFY_RATE_LIMIT_MAX,
    VERIFY_RATE_LIMIT_WINDOW_MS,
  );

  if (!rl.allowed) {
    headers.set("Retry-After", String(rl.retryAfterSeconds));
    return NextResponse.json(
      {
        allowed: false,
        reasonCode: "rate_limited",
        expiresAt: null,
        remainingDays: 0,
        message: "Bạn gửi yêu cầu xác minh quá nhanh. Vui lòng thử lại sau ít phút!",
      },
      { status: 429, headers },
    );
  }

  try {
    const result = await verifyAutoQuestLicense({
      userId,
      licenseKey,
      deviceId,
      edition,
      product,
      version,
    });
    return NextResponse.json(result.body, { status: result.httpStatus, headers });
  } catch {
    return NextResponse.json(
      {
        allowed: false,
        reasonCode: "NETWORK_ERROR",
        expiresAt: null,
        remainingDays: 0,
        message: "Máy chủ xác thực Moonys đang bận. Vui lòng bấm [Kiểm tra lại] sau giây lát.",
      },
      { status: 503, headers },
    );
  }
}
