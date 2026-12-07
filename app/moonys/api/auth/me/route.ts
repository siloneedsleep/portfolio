import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/moonys/dashboard-auth";
import {
  getLiveUserProfile,
  getOwnerBotId,
  isAdminRole,
  normalizeRoleTier,
  roleBadgeMeta,
} from "@/src/lib/moonys-db";

export async function GET(request: NextRequest) {
  try {
    const session = await currentUser();
    if (!session) {
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          profile: null,
          error: "Chưa đăng nhập.",
        },
        { status: 401 },
      );
    }

    const guildParam = request.nextUrl.searchParams.get("guild");
    const effectiveDiscordId =
      session.discordId ||
      (session.uid.startsWith("discord:")
        ? session.uid.slice("discord:".length)
        : getOwnerBotId());
    const tier = normalizeRoleTier(session.role);

    const profile = await getLiveUserProfile({
      userId: effectiveDiscordId,
      guildId: guildParam,
      sessionRole: tier,
      fallbackName: session.displayName || session.username,
    });

    return NextResponse.json({
      authenticated: true,
      user: {
        uid: session.uid,
        discordId: effectiveDiscordId,
        username: session.username,
        displayName: session.displayName || profile.displayName,
        avatarUrl: profile.avatarUrl,
        role: tier,
        roleBadge: roleBadgeMeta(tier),
        isAdmin: isAdminRole(session.role),
        authMode: session.authMode || "legacy_admin",
      },
      profile,
    });
  } catch {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        profile: null,
        error: "Không thể đồng bộ phiên đăng nhập.",
      },
      { status: 401 },
    );
  }
}
