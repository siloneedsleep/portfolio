import { NextRequest, NextResponse } from "next/server";
import { currentUser } from "@/lib/moonys/dashboard-auth";
import {
  getLiveUserProfile,
  getOwnerBotId,
  isAdminRole,
  normalizeRoleTier,
  pingDatabase,
  resolveActiveGuildId,
  resolveMongoDbName,
  roleBadgeMeta,
} from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

export async function GET(request: NextRequest) {
  try {
    const session = await currentUser();
    if (!session) {
      const [ping, guildId] = await Promise.all([pingDatabase(), resolveActiveGuildId()]);
      return NextResponse.json(
        {
          authenticated: false,
          user: null,
          profile: null,
          botBan: null,
          database: resolveMongoDbName(),
          guildId,
          dbConnected: ping.ok,
        },
        { headers: { "Cache-Control": "no-store" } },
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

    return NextResponse.json(
      {
        authenticated: true,
        database: resolveMongoDbName(),
        user: {
          uid: session.uid,
          discordId: effectiveDiscordId,
          username: session.username,
          displayName: session.displayName || profile.displayName,
          avatarUrl: profile.avatarUrl,
          role: profile.role,
          roleLabel: profile.roleLabel,
          roleBadge: profile.roleBadge ?? roleBadgeMeta(profile.role),
          isTester: profile.isTester,
          hasTesterRole: profile.hasTesterRole,
          canAccessBetaFeatures: profile.canAccessBetaFeatures,
          isAdmin: isAdminRole(profile.role),
          authMode: session.authMode || "legacy_admin",
        },
        botBan: profile.botBan,
        profile,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      {
        authenticated: false,
        user: null,
        profile: null,
        error: "Không thể kết nối cơ sở dữ liệu Moonys.",
      },
      { status: 503 },
    );
  }
}
