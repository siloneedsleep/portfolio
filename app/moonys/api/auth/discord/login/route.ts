import { NextRequest, NextResponse } from "next/server";
import { createOAuthStateToken } from "@/lib/moonys/auth";
import { getSessionSecret } from "@/lib/moonys/dashboard-auth";
import {
  buildDiscordAuthorizeUrl,
  getDiscordOAuthConfig,
  OAUTH_STATE_COOKIE,
} from "@/lib/moonys/discord-oauth";

export async function GET(request: NextRequest) {
  const { clientId, redirectUri } = getDiscordOAuthConfig(request.nextUrl.origin);
  if (!clientId) {
    const fallback = new URL("/moonys/login?error=discord_unconfigured", request.url);
    return NextResponse.redirect(fallback);
  }

  try {
    const state = await createOAuthStateToken(getSessionSecret());
    const authorizeUrl = buildDiscordAuthorizeUrl({
      clientId,
      redirectUri,
      state,
      scopes: ["identify", "guilds"],
    });

    const isProd = process.env.NODE_ENV === "production";
    const response = NextResponse.redirect(authorizeUrl);
    response.cookies.set(OAUTH_STATE_COOKIE, state, {
      httpOnly: true,
      secure: isProd,
      sameSite: "lax",
      path: "/moonys",
      maxAge: 600,
    });
    return response;
  } catch {
    const fallback = new URL("/moonys/login?error=discord_state", request.url);
    return NextResponse.redirect(fallback);
  }
}
