import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkOrigin,
  failure,
  isResponse,
  limitedJson,
  requireBotAdminSession,
} from "@/lib/moonys/http";
import {
  BotBanValidationError,
  listActiveBotBansHydrated,
  upsertBotBanAsAdmin,
} from "@/src/lib/bot-ban";
import { searchCachedGuildMembers } from "@/src/lib/discord-profiles";
import { getOwnerBotId, moonysDb, resolveActiveGuildId } from "@/src/lib/moonys-db";

export const dynamic = "force-dynamic";
export const preferredRegion = "sin1";

const createBanSchema = z.object({
  guild: z.string().optional(),
  userId: z.string().trim().min(15).max(24),
  scope: z.enum(["economy", "full"]).default("full"),
  duration: z.string().trim().min(1).max(32).default("24h"),
  reason: z.string().trim().max(300).optional(),
});

export async function GET(request: NextRequest) {
  const guildParam = request.nextUrl.searchParams.get("guild");
  const session = await requireBotAdminSession(guildParam);
  if (isResponse(session)) return session;

  try {
    const db = await moonysDb();
    const guildId = await resolveActiveGuildId(guildParam, db);
    const searchQuery = (request.nextUrl.searchParams.get("q") || "").trim();

    if (searchQuery) {
      const members = await searchCachedGuildMembers({
        guildId,
        query: searchQuery,
        limit: 10,
        db,
      });
      return NextResponse.json(
        { guildId, members },
        { headers: { "Cache-Control": "no-store" } },
      );
    }

    const [{ bans }, recentMembers] = await Promise.all([
      listActiveBotBansHydrated({ guildId, db }),
      searchCachedGuildMembers({ guildId, query: "", limit: 8, db }),
    ]);

    return NextResponse.json(
      { guildId, bans, recentMembers },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { error: "Không thể tải danh sách tài khoản bị cấm bot." },
      { status: 503 },
    );
  }
}

export async function POST(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Nguồn yêu cầu không hợp lệ." }, { status: 403 });
  }

  try {
    const parsed = createBanSchema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Thông tin lệnh cấm bot không hợp lệ." },
        { status: 400 },
      );
    }

    const session = await requireBotAdminSession(parsed.data.guild);
    if (isResponse(session)) return session;

    const actorDiscordId =
      session.discordId ||
      (session.uid.startsWith("discord:")
        ? session.uid.slice("discord:".length)
        : getOwnerBotId());

    const created = await upsertBotBanAsAdmin({
      actorPerms: session.rbac,
      actorDiscordId,
      actorName: session.displayName || session.username,
      targetUserId: parsed.data.userId,
      scope: parsed.data.scope,
      duration: parsed.data.duration,
      reason: parsed.data.reason,
      guildId: parsed.data.guild,
    });

    return NextResponse.json(
      { ok: true, ...created },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof BotBanValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return failure(error, 400);
  }
}
