import {
  OAUTH_STATE_COOKIE,
  buildCookie,
  getPublicOrigin,
  jsonResponse,
  randomState,
} from "../_lib/auth.js";

export async function GET(request: Request): Promise<Response> {
  const clientId = (process.env.DISCORD_CLIENT_ID ?? "").trim();
  if (!clientId) {
    return jsonResponse(
      { error: "Thiếu DISCORD_CLIENT_ID trong Vercel Environment Variables." },
      500,
    );
  }

  const origin = getPublicOrigin(request);
  const redirectUri = `${origin}/api/auth/callback`;
  const state = randomState();
  const isHttps = origin.startsWith("https://");

  const authorizeUrl = new URL("https://discord.com/oauth2/authorize");
  authorizeUrl.searchParams.set("client_id", clientId);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("redirect_uri", redirectUri);
  authorizeUrl.searchParams.set("scope", "identify");
  authorizeUrl.searchParams.set("state", state);

  return new Response(null, {
    status: 302,
    headers: {
      Location: authorizeUrl.toString(),
      "Set-Cookie": buildCookie(OAUTH_STATE_COOKIE, state, 600, isHttps),
      "Cache-Control": "no-store",
    },
  });
}
