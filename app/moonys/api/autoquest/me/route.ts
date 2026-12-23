import { NextRequest, NextResponse } from "next/server";
import { checkOrigin, isResponse, limitedJson, requireAuthSession } from "@/lib/moonys/http";
import {
  getAutoQuestUserStatus,
  resetAutoQuestUserDevice,
} from "@/src/lib/autoquest-access";
import { getOwnerBotId } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const NO_STORE_HEADERS = { "Cache-Control": "no-store, max-age=0" };

function withNoStore(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", NO_STORE_HEADERS["Cache-Control"]);
  return response;
}

function resolveSessionUserId(session: {
  uid: string;
  discordId?: string;
}): string {
  return (
    session.discordId ||
    (session.uid.startsWith("discord:")
      ? session.uid.slice("discord:".length)
      : getOwnerBotId())
  );
}

export async function GET() {
  const session = await requireAuthSession();
  if (isResponse(session)) return withNoStore(session);

  try {
    const userId = resolveSessionUserId(session);
    const status = await getAutoQuestUserStatus(userId);
    return NextResponse.json(
      { ok: true, userId, ...status },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể tải trạng thái AutoQuest lúc này." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}

export async function POST(request: NextRequest) {
  const session = await requireAuthSession();
  if (isResponse(session)) return withNoStore(session);

  if (!checkOrigin(request)) {
    return NextResponse.json(
      { ok: false, error: "Nguồn yêu cầu không hợp lệ." },
      { status: 403, headers: NO_STORE_HEADERS },
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await limitedJson(request);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("invalid");
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Dữ liệu gửi lên không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  if (body.action !== "reset_device") {
    return NextResponse.json(
      { ok: false, error: "Hành động không hợp lệ." },
      { status: 400, headers: NO_STORE_HEADERS },
    );
  }

  try {
    const userId = resolveSessionUserId(session);
    const res = await resetAutoQuestUserDevice(userId);
    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: res.code,
          error: res.error,
          resetCooldownRemainingMs: res.resetCooldownRemainingMs ?? 0,
          resetCooldownEndsAt: res.resetCooldownEndsAt ?? null,
        },
        { status: res.httpStatus, headers: NO_STORE_HEADERS },
      );
    }

    return NextResponse.json(
      { ok: true, message: res.message, ...res.status },
      { status: 200, headers: NO_STORE_HEADERS },
    );
  } catch {
    return NextResponse.json(
      { ok: false, error: "Không thể gỡ thiết bị lúc này. Vui lòng thử lại sau." },
      { status: 503, headers: NO_STORE_HEADERS },
    );
  }
}
