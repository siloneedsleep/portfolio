import {
  OAUTH_STATE_COOKIE,
  SESSION_COOKIE,
  buildCookie,
  createSessionToken,
  getAllowedPermissions,
  getPublicOrigin,
  parseCookies,
} from "../_lib/auth.js";

function redirectWithCookies(location: string, cookies: string[]): Response {
  const headers = new Headers({
    Location: location,
    "Cache-Control": "no-store",
  });
  for (const c of cookies) headers.append("Set-Cookie", c);
  return new Response(null, { status: 302, headers });
}

export async function GET(request: Request): Promise<Response> {
  const origin = getPublicOrigin(request);
  const isHttps = origin.startsWith("https://");
  const clearState = buildCookie(OAUTH_STATE_COOKIE, "", 0, isHttps);

  const url = new URL(request.url);
  const code = url.searchParams.get("code") ?? "";
  const state = url.searchParams.get("state") ?? "";
  const cookies = parseCookies(request);
  const expectedState = cookies[OAUTH_STATE_COOKIE] ?? "";

  if (!code || !state || !expectedState || state !== expectedState) {
    return redirectWithCookies(`${origin}/?error=invalid_state`, [clearState]);
  }

  const clientId = (process.env.DISCORD_CLIENT_ID ?? "").trim();
  const clientSecret = (process.env.DISCORD_CLIENT_SECRET ?? "").trim();
  if (!clientId || !clientSecret) {
    return redirectWithCookies(`${origin}/?error=missing_oauth_config`, [clearState]);
  }

  try {
    const tokenRes = await fetch("https://discord.com/api/v10/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "authorization_code",
        code,
        redirect_uri: `${origin}/api/auth/callback`,
      }),
    });

    if (!tokenRes.ok) {
      return redirectWithCookies(`${origin}/?error=token_exchange_failed`, [clearState]);
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectWithCookies(`${origin}/?error=token_exchange_failed`, [clearState]);
    }

    const userRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userRes.ok) {
      return redirectWithCookies(`${origin}/?error=user_fetch_failed`, [clearState]);
    }

    const discordUser = (await userRes.json()) as {
      id: string;
      username: string;
      global_name?: string | null;
      avatar?: string | null;
    };

    const perms = getAllowedPermissions(discordUser.id);
    if (!perms) {
      return redirectWithCookies(`${origin}/?error=forbidden`, [
        clearState,
        buildCookie(SESSION_COOKIE, "", 0, isHttps),
      ]);
    }

    const avatarUrl = discordUser.avatar
      ? `https://cdn.discordapp.com/avatars/${discordUser.id}/${discordUser.avatar}.png?size=128`
      : `https://cdn.discordapp.com/embed/avatars/0.png`;

    const token = createSessionToken({
      id: discordUser.id,
      username: discordUser.username,
      globalName: discordUser.global_name || discordUser.username,
      avatarUrl,
      role: perms.role,
      allowedTargets: perms.allowedTargets,
    });

    return redirectWithCookies(`${origin}/`, [
      clearState,
      buildCookie(SESSION_COOKIE, token, 7 * 24 * 60 * 60, isHttps),
    ]);
  } catch {
    return redirectWithCookies(`${origin}/?error=oauth_error`, [clearState]);
  }
}
