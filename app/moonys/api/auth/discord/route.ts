import { randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const OAUTH_STATE_COOKIE = "moonys_oauth_state";

export async function GET(request: NextRequest) {
  const clientId = (
    process.env.DISCORD_CLIENT_ID ||
    process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID ||
    ""
  ).trim();
  const redirectUri = (
    process.env.DISCORD_REDIRECT_URI ||
    "https://siloneedsleep.xyz/moonys/api/auth/discord/callback"
  ).trim();

  if (!clientId) {
    return NextResponse.redirect(
      new URL("/moonys/login?error=discord_unconfigured", request.url),
    );
  }

  const state = randomBytes(24).toString("base64url");
  const authorizeUrl = new URL("https://discord.com/oauth2/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "identify");
  authorizeUrl.searchParams.set("prompt", "none");
  authorizeUrl.searchParams.set("state", state);

  const isProd = process.env.NODE_ENV === "production";
  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: isProd ? "none" : "lax",
    secure: isProd,
    path: "/moonys",
    maxAge: 600,
  });
  return response;
}
