import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  exchangeDiscordCode,
  fetchDiscordIdentity,
  getDiscordOAuthConfig,
} from "@/lib/moonys/discord-oauth";
import {
  loginWithDiscordIdentity,
  MOONYS_SESSION_COOKIE,
  MOONYS_SESSION_DURATION,
  sessionCookieOptions,
} from "@/lib/moonys/dashboard-auth";
import { checkOrigin, limitedJson } from "@/lib/moonys/http";
import { getLiveUserProfile } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const bodySchema = z.object({
  code: z.string().min(4).max(512),
});

export async function POST(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }
  const { clientId, clientSecret } = getDiscordOAuthConfig(request.nextUrl.origin);
  if (!clientId || !clientSecret) {
    return NextResponse.json(
      { error: "Chưa cấu hình DISCORD_CLIENT_ID / DISCORD_CLIENT_SECRET trên máy chủ." },
      { status: 503 },
    );
  }

  try {
    const parsed = bodySchema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Mã ủy quyền Activity không hợp lệ." }, { status: 400 });
    }

    const { accessToken } = await exchangeDiscordCode({
      code: parsed.data.code,
      clientId,
      clientSecret,
      isActivity: true,
    });

    const { user, guilds } = await fetchDiscordIdentity({ accessToken });
    const loginResult = await loginWithDiscordIdentity({
      discordId: user.id,
      username: user.username,
      globalName: user.global_name ?? null,
      avatar: user.avatar ?? null,
      guilds,
      authMode: "discord_activity",
    });

    const profile = await getLiveUserProfile({
      userId: user.id,
      sessionRole: loginResult.role,
      fallbackName: user.global_name || user.username,
      fallbackAvatarUrl: loginResult.avatarUrl,
    });

    const response = NextResponse.json({
      ok: true,
      access_token: accessToken,
      session_token: loginResult.token,
      role: loginResult.role,
      user: {
        id: user.id,
        username: user.username,
        displayName: user.global_name || user.username,
        avatarUrl: loginResult.avatarUrl,
      },
      profile,
    });
    response.cookies.set(
      MOONYS_SESSION_COOKIE,
      loginResult.token,
      sessionCookieOptions(MOONYS_SESSION_DURATION),
    );
    return response;
  } catch (err) {
    const detail =
      err instanceof Error && !/Mongo|BSON|secret/i.test(err.message)
        ? ` (${err.message.slice(0, 120)})`
        : "";
    return NextResponse.json(
      { error: `Không thể xác thực phiên Discord Activity${detail}. Vui lòng thử lại.` },
      { status: 401 },
    );
  }
}
