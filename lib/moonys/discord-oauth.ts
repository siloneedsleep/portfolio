import {
  isValidSnowflake,
  type DiscordGuildSummary,
} from "../../src/lib/moonys-db.ts";

export const OAUTH_STATE_COOKIE = "moonys_discord_oauth_state";

export type DiscordUserPayload = {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
};

export function getDiscordOAuthConfig(requestOrigin?: string): {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
} {
  const clientId = (
    process.env.DISCORD_CLIENT_ID ||
    process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID ||
    ""
  ).trim();
  const clientSecret = (process.env.DISCORD_CLIENT_SECRET || "").trim();
  const baseOrigin = (
    process.env.DASHBOARD_PUBLIC_ORIGIN ||
    requestOrigin ||
    "https://siloneedsleep.xyz"
  )
    .trim()
    .replace(/\/+$/, "");
  const redirectUri = (
    process.env.DISCORD_REDIRECT_URI ||
    `${baseOrigin}/moonys/api/auth/discord/callback`
  ).trim();

  return { clientId, clientSecret, redirectUri };
}

export function buildDiscordAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
  scopes?: string[];
}): string {
  const scopes = params.scopes ?? ["identify", "guilds"];
  const url = new URL("https://discord.com/oauth2/authorize");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", scopes.join(" "));
  url.searchParams.set("state", params.state);
  url.searchParams.set("prompt", "none");
  return url.toString();
}

export async function exchangeDiscordCode(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri?: string;
  isActivity?: boolean;
  fetchImpl?: typeof fetch;
}): Promise<{ accessToken: string }> {
  const fetchFn = params.fetchImpl ?? fetch;
  const form = new URLSearchParams({
    client_id: params.clientId,
    client_secret: params.clientSecret,
    grant_type: "authorization_code",
    code: params.code,
  });
  if (!params.isActivity && params.redirectUri) {
    form.set("redirect_uri", params.redirectUri);
  }

  const res = await fetchFn("https://discord.com/api/v10/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: form.toString(),
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`DISCORD_TOKEN_EXCHANGE_${res.status}`);
  }
  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token || typeof data.access_token !== "string") {
    throw new Error("DISCORD_TOKEN_MISSING");
  }
  return { accessToken: data.access_token };
}

export async function fetchDiscordIdentity(params: {
  accessToken: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  user: DiscordUserPayload;
  guilds: DiscordGuildSummary[];
}> {
  const fetchFn = params.fetchImpl ?? fetch;
  const authHeader = { Authorization: `Bearer ${params.accessToken}` };

  const [userRes, guildsRes] = await Promise.all([
    fetchFn("https://discord.com/api/v10/users/@me", {
      headers: authHeader,
      cache: "no-store",
    }),
    fetchFn("https://discord.com/api/v10/users/@me/guilds", {
      headers: authHeader,
      cache: "no-store",
    }).catch(() => null),
  ]);

  if (!userRes.ok) {
    throw new Error(`DISCORD_USER_FETCH_${userRes.status}`);
  }
  const user = (await userRes.json()) as DiscordUserPayload;
  if (!user?.id || !isValidSnowflake(user.id)) {
    throw new Error("DISCORD_INVALID_USER_ID");
  }

  let guilds: DiscordGuildSummary[] = [];
  if (guildsRes && guildsRes.ok) {
    const rawGuilds = (await guildsRes.json()) as unknown;
    if (Array.isArray(rawGuilds)) {
      guilds = rawGuilds
        .filter(
          (g): g is Record<string, unknown> =>
            Boolean(g) && typeof g === "object" && typeof (g as { id?: unknown }).id === "string",
        )
        .map((g) => ({
          id: String(g.id),
          name: typeof g.name === "string" ? g.name : undefined,
          owner: g.owner === true,
          permissions: typeof g.permissions === "string" ? g.permissions : undefined,
        }));
    }
  }

  return { user, guilds };
}
