import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { existingGuild, recordId, type RecordDocument } from "@/lib/moonys/config-store";
import { adjustAmount, asInteger, MAX_ADJUSTMENT } from "@/lib/moonys/economy";
import { checkOrigin, failure, isResponse, limitedJson, requireBotAdminSession } from "@/lib/moonys/http";
import { mongoClient, moonysDb } from "@/lib/moonys/mongodb";
import { jsonSafe, snowflakeToLong } from "@/lib/moonys/snowflake";
import { hydrateDiscordUsers, searchCachedGuildMembers } from "@/src/lib/discord-profiles";
import { isValidSnowflake } from "@/src/lib/moonys-db";
import { assertCanSetBalanceOnTarget } from "@/src/lib/rbac";

export const preferredRegion = "sin1";

const editSchema = z
  .object({
    guild: z.string(),
    userId: z.string(),
    field: z.enum(["wallet", "bank"]),
    action: z.enum(["set", "add", "remove"]),
    amount: z.number().int().min(0).max(MAX_ADJUSTMENT),
    reason: z.string().trim().min(3).max(200),
  })
  .strict();

export async function GET(request: NextRequest) {
  try {
    const guild = request.nextUrl.searchParams.get("guild") || "";
    const user = await requireBotAdminSession(guild);
    if (isResponse(user)) return user;

    const type = request.nextUrl.searchParams.get("type") || "wallet";
    if (!["wallet", "couple"].includes(type)) {
      return NextResponse.json({ error: "Danh mục không hợp lệ." }, { status: 400 });
    }
    const guildId = snowflakeToLong(guild);
    if (!(await existingGuild(guild))) {
      return NextResponse.json({ error: "Server không tồn tại." }, { status: 404 });
    }

    const db = await moonysDb();
    const search = (request.nextUrl.searchParams.get("search") || "").trim();
    let keyFilter: Record<string, unknown> = {};
    if (search && type === "wallet") {
      if (isValidSnowflake(search)) {
        keyFilter = { key: snowflakeToLong(search) };
      } else {
        const matched = await searchCachedGuildMembers({
          guildId: guild,
          query: search,
          limit: 20,
          db,
        });
        keyFilter = {
          key: { $in: matched.map((m) => snowflakeToLong(m.userId)) },
        };
      }
    }

    const raw = Number(request.nextUrl.searchParams.get("page") || 1);
    const page = Number.isSafeInteger(raw) ? Math.max(1, Math.min(raw, 10000)) : 1;
    const query = { guild: guildId, bucket: type, ...keyFilter };
    const collection = db.collection<RecordDocument>("records");

    const [rows, total] = await Promise.all([
      collection
        .find(query)
        .sort({ score: -1, key: 1 })
        .skip((page - 1) * 20)
        .limit(20)
        .toArray(),
      collection.countDocuments(query),
    ]);

    const levelIds = rows.map((row) =>
      recordId("user_level_data", guild, String(jsonSafe(row.key))),
    );
    const idsToHydrate = new Set<string>();
    for (const row of rows) {
      if (type === "wallet") {
        idsToHydrate.add(String(jsonSafe(row.key)));
      } else {
        const partners = Array.isArray(row.body?.partners) ? row.body.partners : [];
        for (const pid of partners) idsToHydrate.add(String(jsonSafe(pid)));
      }
    }

    const [levels, hydratedMap] = await Promise.all([
      type === "wallet" && levelIds.length
        ? collection.find({ _id: { $in: levelIds } }).toArray()
        : Promise.resolve([] as RecordDocument[]),
      hydrateDiscordUsers(guild, Array.from(idsToHydrate), { db }),
    ]);

    const byId = new Map(levels.map((row) => [String(jsonSafe(row.key)), row.body]));

    const formattedRows = rows.map((row) => {
      const uid = String(jsonSafe(row.key));
      if (type === "wallet") {
        const prof = hydratedMap.get(uid);
        return {
          ...row.body,
          id: row.key,
          display_name: prof?.displayName || `Thành viên #${uid.slice(-4)}`,
          username: prof?.username || `user_${uid.slice(-4)}`,
          avatar_url: prof?.avatarUrl || null,
          levelData: byId.get(uid) || null,
        };
      }
      const partners = Array.isArray(row.body?.partners)
        ? row.body.partners.map((p: unknown) => String(jsonSafe(p)))
        : [];
      const p1 = hydratedMap.get(partners[0] || "");
      const p2 = hydratedMap.get(partners[1] || "");
      return {
        ...row.body,
        id: row.key,
        partner_profiles: [
          p1
            ? { id: p1.userId, display_name: p1.displayName, avatar_url: p1.avatarUrl }
            : null,
          p2
            ? { id: p2.userId, display_name: p2.displayName, avatar_url: p2.avatarUrl }
            : null,
        ],
      };
    });

    return NextResponse.json(jsonSafe({ rows: formattedRows, total, page }));
  } catch {
    return NextResponse.json({ error: "Không thể tải dữ liệu thành viên." }, { status: 503 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!checkOrigin(request)) {
    return NextResponse.json({ error: "Yêu cầu không hợp lệ." }, { status: 403 });
  }
  try {
    const parsed = editSchema.safeParse(await limitedJson(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Thông tin điều chỉnh không hợp lệ." }, { status: 400 });
    }
    const { guild, userId, field, action, amount, reason } = parsed.data;
    const user = await requireBotAdminSession(guild);
    if (isResponse(user)) return user;

    await assertCanSetBalanceOnTarget({
      actorPerms: user.rbac,
      mode: action,
      targetUserId: userId,
      guildId: guild,
    });

    const guildId = snowflakeToLong(guild);
    const memberId = snowflakeToLong(userId);
    if (!(await existingGuild(guild))) {
      return NextResponse.json({ error: "Server không tồn tại." }, { status: 404 });
    }
    const db = await moonysDb();
    const client = await mongoClient();
    const records = db.collection<RecordDocument>("records");
    const session = client.startSession();
    try {
      await session.withTransaction(async () => {
        const key = recordId("wallet", guild, userId);
        const current = await records.findOne({ _id: key }, { session });
        const wallet = asInteger(current?.body?.balance ?? current?.body?.wallet);
        const bank = asInteger(current?.body?.bank);
        const before = field === "wallet" ? wallet : bank;
        const after = adjustAmount(before, action, amount);
        const newWallet = field === "wallet" ? after : wallet;
        const newBank = field === "bank" ? after : bank;
        await records.updateOne(
          { _id: key },
          {
            $set: {
              "body.balance": newWallet,
              "body.wallet": newWallet,
              "body.bank": newBank,
              score: newWallet,
            },
            $setOnInsert: {
              guild: guildId,
              key: memberId,
              bucket: "wallet",
              "body.guild_id": guildId,
              "body.id": memberId,
            },
          },
          { upsert: true, session },
        );
        await db.collection("dashboard_audit_logs").insertOne(
          {
            actor: user.displayName || user.username,
            action: `economy.${action}`,
            guild_id: guildId,
            target: userId,
            field,
            before,
            after,
            reason,
            created_at: new Date(),
          },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return failure(error, 503);
  }
}
