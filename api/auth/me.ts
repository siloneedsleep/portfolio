import { getSessionFromRequest, jsonResponse } from "../_lib/auth.js";

export async function GET(request: Request): Promise<Response> {
  const user = getSessionFromRequest(request);
  const discordConfigured = Boolean(
    (process.env.DISCORD_CLIENT_ID ?? "").trim() &&
      (process.env.DISCORD_CLIENT_SECRET ?? "").trim(),
  );
  const githubConfigured = Boolean((process.env.GITHUB_TOKEN ?? "").trim());

  if (!user) {
    return jsonResponse({
      authenticated: false,
      user: null,
      configStatus: { discordConfigured, githubConfigured },
    });
  }

  return jsonResponse({
    authenticated: true,
    user: {
      id: user.id,
      username: user.username,
      globalName: user.globalName,
      avatarUrl: user.avatarUrl,
      role: user.role,
      allowedTargets: user.allowedTargets,
    },
    configStatus: { discordConfigured, githubConfigured },
  });
}
