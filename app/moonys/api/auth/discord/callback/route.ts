import { NextRequest, NextResponse } from "next/server";
import { verifyOAuthStateToken } from "@/lib/moonys/auth";
import {
  getSessionSecret,
  loginWithDiscordIdentity,
  MOONYS_SESSION_COOKIE,
  MOONYS_SESSION_DURATION,
  sessionCookieOptions,
} from "@/lib/moonys/dashboard-auth";
import {
  exchangeDiscordCode,
  fetchDiscordIdentity,
  getDiscordOAuthConfig,
  OAUTH_STATE_COOKIE,
} from "@/lib/moonys/discord-oauth";

export async function GET(request: NextRequest) {
  const fail = (reason: string) => {
    const res = NextResponse.redirect(
      new URL(`/moonys/login?error=${encodeURIComponent(reason)}`, request.url),
    );
    res.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/moonys" });
    return res;
  };

  if (request.nextUrl.searchParams.get("error")) {
    return fail("discord_cancelled");
  }

  const code = request.nextUrl.searchParams.get("code");
  const queryState = request.nextUrl.searchParams.get("state");
  const cookieState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;

  const { clientId, clientSecret, redirectUri } = getDiscordOAuthConfig(
    request.nextUrl.origin,
  );
  if (!clientId || !clientSecret) {
    return fail("discord_unconfigured");
  }
  if (!code) {
    return fail("discord_code_missing");
  }

  try {
    const validState = await verifyOAuthStateToken(
      queryState,
      cookieState,
      getSessionSecret(),
    );
    if (!validState) {
      return fail("discord_state_mismatch");
    }

    const { accessToken } = await exchangeDiscordCode({
      code,
      clientId,
      clientSecret,
      redirectUri,
      isActivity: false,
    });

    const { user, guilds } = await fetchDiscordIdentity({ accessToken });
    const loginResult = await loginWithDiscordIdentity({
      discordId: user.id,
      username: user.username,
      globalName: user.global_name ?? null,
      avatar: user.avatar ?? null,
      guilds,
      authMode: "discord_web",
    });

    const response = NextResponse.redirect(new URL("/moonys", request.url));
    response.cookies.set(
      MOONYS_SESSION_COOKIE,
      loginResult.token,
      sessionCookieOptions(MOONYS_SESSION_DURATION),
    );
    response.cookies.delete({ name: OAUTH_STATE_COOKIE, path: "/moonys" });
    return response;
  } catch {
    return fail("discord_exchange_failed");
  }
}
