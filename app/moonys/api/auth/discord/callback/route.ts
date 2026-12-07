import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { loginWithDiscord } from "@/lib/moonys/dashboard-auth";

const OAUTH_STATE_COOKIE = "moonys_oauth_state";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

export async function GET(request: NextRequest) {
  const loginRedirect = (reason: string) => {
    const res = NextResponse.redirect(
      new URL(`/moonys/login?error=${encodeURIComponent(reason)}`, request.url),
    );
    res.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/moonys",
      maxAge: 0,
    });
    return res;
  };

  const clientId = (
    process.env.DISCORD_CLIENT_ID ||
    process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID ||
    ""
  ).trim();
  const clientSecret = (process.env.DISCORD_CLIENT_SECRET || "").trim();
  const redirectUri = (
    process.env.DISCORD_REDIRECT_URI ||
    "https://siloneedsleep.xyz/moonys/api/auth/discord/callback"
  ).trim();

  if (!clientId || !clientSecret) {
    return loginRedirect("discord_unconfigured");
  }

  const code = request.nextUrl.searchParams.get("code") || "";
  const state = request.nextUrl.searchParams.get("state") || "";
  const expectedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value || "";

  if (!code || !state || !expectedState || !safeEqual(state, expectedState)) {
    return loginRedirect("oauth_state");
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
        redirect_uri: redirectUri,
      }),
      cache: "no-store",
    });
    if (!tokenRes.ok) {
      return loginRedirect("oauth_exchange");
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return loginRedirect("oauth_exchange");
    }

    const meRes = await fetch("https://discord.com/api/v10/users/@me", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      cache: "no-store",
    });
    if (!meRes.ok) {
      return loginRedirect("oauth_profile");
    }
    const profile = (await meRes.json()) as {
      id?: string;
      username?: string;
      global_name?: string | null;
    };
    if (!profile.id || !/^\d{15,22}$/.test(profile.id)) {
      return loginRedirect("oauth_profile");
    }

    const status = await loginWithDiscord(
      profile.id,
      profile.global_name || profile.username || `discord_${profile.id}`,
    );
    if (status !== "ok") {
      return loginRedirect("forbidden");
    }

    const okRes = NextResponse.redirect(new URL("/moonys", request.url));
    okRes.cookies.set(OAUTH_STATE_COOKIE, "", {
      httpOnly: true,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/moonys",
      maxAge: 0,
    });
    return okRes;
  } catch {
    return loginRedirect("oauth_failed");
  }
}
