import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireOwnerSession,
} from "@/lib/moonys/http";
import {
  hydrateDiscordUsers,
  hydrateGuildRoles,
  searchCachedGuildMembers,
} from "@/src/lib/discord-profiles";
import {
  getOwnerBotId,
  isValidSnowflake,
  moonysDb,
  resolveActiveGuildId,
  snowflakeToLong,
} from "@/src/lib/moonys-db";
import { getGuildRbacConfigSnapshot, mutateRbacAssignment } from "@/src/lib/rbac";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const mutationSchema = z.object({
  guild: z.string().optional(),
  action: z.enum(["add", "remove"]),
  group: z.enum(["bot_admin", "event_manager_user", "event_manager_role"]),
  targetId: z.string().trim(),
});

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireOwnerSession(guildParam);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(guildParam, db);
    const searchQuery = (request.nextUrl.searchParams.get("q") || "").trim();

    if (searchQuery) {
      const members = await searchCachedGuildMembers({
        guildId,
        query: searchQuery,
        limit: 12,
        db,
      });
      return NextResponse.json({ guildId, members });
    }

    const guildLong = snowflakeToLong(guildId);
    const [snapshot, guildOwnerDoc, roles, recentMembers] = await Promise.all([
      getGuildRbacConfigSnapshot(guildId, db),
      db
        .collection("discord_users_cache")
        .findOne(
          { guild_id: { $in: [guildLong, guildId] }, is_guild_owner: true },
          { projection: { user_id: 1 } },
        )
        .catch(() => null),
      hydrateGuildRoles(guildId, db),
      searchCachedGuildMembers({ guildId, query: "", limit: 10, db }),
    ]);

    const ownerBotId = getOwnerBotId();
    const ownerServerId = guildOwnerDoc?.user_id ? String(guildOwnerDoc.user_id) : null;

    const allUserIds = new Set<string>([
      ownerBotId,
      ...(ownerServerId && isValidSnowflake(ownerServerId) ? [ownerServerId] : []),
      ...snapshot.botAdminIds,
      ...snapshot.eventManagerUserIds,
    ]);

    const hydratedUsers = await hydrateDiscordUsers(guildId, Array.from(allUserIds), { db });
    const roleById = new Map(roles.map((r) => [r.roleId, r]));

    const formatUser = (uid: string) => {
      const h = hydratedUsers.get(uid);
      return {
        userId: uid,
        username: h?.username || `user_${uid.slice(-4)}`,
        displayName: h?.displayName || `Thành viên #${uid.slice(-4)}`,
        avatarUrl: h?.avatarUrl || "/moonys/moonys-avatar.jpg",
      };
    };

    const formatRole = (rid: string) => {
      const r = roleById.get(rid);
      return {
        roleId: rid,
        name: r?.name || `Role #${rid.slice(-4)}`,
        colorHex: r?.colorHex || "#C8B6FF",
        position: r?.position ?? 0,
      };
    };

    return NextResponse.json(
      {
        guildId,
        ownerBot: formatUser(ownerBotId),
        ownerServer:
          ownerServerId && isValidSnowflake(ownerServerId) ? formatUser(ownerServerId) : null,
        botAdmins: Array.from(snapshot.botAdminIds).map(formatUser),
        staffRoles: Array.from(snapshot.staffRoleIds).map(formatRole),
        eventManagerUsers: Array.from(snapshot.eventManagerUserIds).map(formatUser),
        eventManagerRoles: Array.from(snapshot.eventManagerRoleIds).map(formatRole),
        availableRoles: roles,
        recentMembers,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Không thể tải danh sách phân quyền RBAC." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  try {
    const parsed = mutationSchema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin cập nhật phân quyền không hợp lệ." },
        { status: 400 },
      );
    }

    const session = await requireOwnerSession(parsed.data.guild);
    if (isResponse(session)) return session;

    const updated = await mutateRbacAssignment({
      guildId: parsed.data.guild,
      action: parsed.data.action,
      group: parsed.data.group,
      targetId: parsed.data.targetId,
      actorName: session.displayName || session.username,
    });

    return NextResponse.json(updated);
  } catch (error) {
    return failure(error, 400);
  }
}
