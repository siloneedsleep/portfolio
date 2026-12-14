import type { Db, Document } from "mongodb";
import { hydrateDiscordUsers } from "./discord-profiles.ts";
import {
  asNonNegInt,
  moonysDb,
  recordDocId,
  snowflakeToLong,
  type MoonysRole,
} from "./moonys-db.ts";

export type TetChefRow = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  chefPoints: number;
  banhChung: number;
  mamCo: number;
  raffleTickets: number;
};

export type TetXongDatWinnerRow = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  rank: number;
};

export type TetUnoTeamRow = {
  teamId: string;
  teamName: string;
  captainId: string;
  captainName: string;
  captainAvatar: string | null;
  partnerId: string;
  partnerName: string;
  partnerAvatar: string | null;
  registeredAt: number;
};

export type TetBlindBoxSummary = {
  boxId: string;
  label: string;
  ownerId: string;
  paidPrice: number;
  prizeType: string;
  prizeAmount: number;
  opened: boolean;
};

export type TetHubStatusResponse = {
  guildId: string;
  hasAccess: boolean;
  tetUnlocked: boolean;
  isOwnerPreview: boolean;
  tetUnlockAt: number | null;
  argActive: boolean;
  argWebClue: string | null;
  argNpcKeyword: string | null;
  argWinnersCount: number;
  xongdatActive: boolean;
  xongdatEndsAt: number | null;
  xongdatWinners: TetXongDatWinnerRow[];
  xongdatChecklist: {
    chatDone: boolean;
    dailyDone: boolean;
    miniappDone: boolean;
    best2048: number;
    connect4Wins: number;
  } | null;
  seduyenFreeRingActive: boolean;
  uno2v2Teams: TetUnoTeamRow[];
  topChefs: TetChefRow[];
};

export type AdminTetEventData = {
  guildId: string;
  tetEnabled: boolean;
  tetUnlockAt: number | null;
  argActive: boolean;
  argCode: string;
  argNpcKeyword: string;
  argNpcReplyClue: string;
  argWebClue: string;
  argWinners: string[];
  xongdatActive: boolean;
  xongdatWinners: string[];
  seduyenFreeRingActive: boolean;
  uno2v2Teams: Array<{
    teamId: string;
    teamName: string;
    captainId: string;
    partnerId: string;
  }>;
  blindBoxes: TetBlindBoxSummary[];
};

function vnTodayStr(nowSec: number): string {
  const vnMs = (nowSec + 7 * 3600) * 1000;
  return new Date(vnMs).toISOString().slice(0, 10);
}

async function readSpecialEventDoc(
  db: Db,
  guildId: string,
): Promise<Record<string, unknown>> {
  const guildLong = snowflakeToLong(guildId);
  const col = db.collection<Document>("tet_special_events");
  const doc = await col.findOne({
    guild_id: { $in: [guildLong, guildId, Number(guildId)] },
  });
  return (doc as Record<string, unknown> | null) ?? {};
}

export async function getTetHubStatus(params: {
  guildId: string;
  viewerId: string | null;
  viewerRole: MoonysRole;
  db?: Db;
}): Promise<TetHubStatusResponse> {
  const db = params.db ?? (await moonysDb());
  const records = db.collection<{ _id: string } & Document>("records");
  const statsCol = db.collection<{ _id: string } & Document>("user_game_stats");
  const guildLong = snowflakeToLong(params.guildId);
  const nowSec = Math.floor(Date.now() / 1000);

  const [tetCfgDoc, eventDoc, chefDocs, viewerWalletDoc, viewerStatsDoc] =
    await Promise.all([
      records.findOne({ _id: recordDocId("tet_config", params.guildId, "0") }),
      readSpecialEventDoc(db, params.guildId),
      records
        .find({
          bucket: "tet_inventory",
          guild: { $in: [guildLong, Number(params.guildId)] },
        })
        .sort({ chef_points: -1 })
        .limit(10)
        .toArray(),
      params.viewerId
        ? records.findOne({
            _id: recordDocId("wallet", params.guildId, params.viewerId),
          })
        : Promise.resolve(null),
      params.viewerId
        ? statsCol.findOne({ _id: `${params.guildId}:${params.viewerId}` })
        : Promise.resolve(null),
    ]);

  const tetEnabled = Boolean(tetCfgDoc?.enabled);
  const rawUnlock = Number(tetCfgDoc?.tet_unlock_at ?? 0);
  const tetUnlockAt = Number.isFinite(rawUnlock) && rawUnlock > 0 ? rawUnlock : null;
  const tetUnlocked =
    tetEnabled && (tetUnlockAt === null || nowSec >= tetUnlockAt);
  const isOwner =
    params.viewerRole === "OWNER_BOT" || params.viewerRole === "OWNER_SERVER";
  const isOwnerPreview = !tetUnlocked && isOwner;
  const hasAccess = tetUnlocked || isOwnerPreview;

  if (!hasAccess) {
    return {
      guildId: params.guildId,
      hasAccess: false,
      tetUnlocked: false,
      isOwnerPreview: false,
      tetUnlockAt,
      argActive: false,
      argWebClue: null,
      argNpcKeyword: null,
      argWinnersCount: 0,
      xongdatActive: false,
      xongdatEndsAt: null,
      xongdatWinners: [],
      xongdatChecklist: null,
      seduyenFreeRingActive: false,
      uno2v2Teams: [],
      topChefs: [],
    };
  }

  const argActive = Boolean(eventDoc.arg_active);
  const argWebClue = argActive ? String(eventDoc.arg_web_clue ?? "").trim() || null : null;
  const argNpcKeyword = argActive ? String(eventDoc.arg_npc_keyword ?? "").trim() || null : null;
  const argWinnersRaw = Array.isArray(eventDoc.arg_winners) ? eventDoc.arg_winners : [];

  const xongdatActive = Boolean(eventDoc.xongdat_active);
  const xongdatEndsRaw = Number(eventDoc.xongdat_ends_at ?? 0);
  const xongdatEndsAt =
    Number.isFinite(xongdatEndsRaw) && xongdatEndsRaw > 0 ? xongdatEndsRaw : null;
  const xongdatWinnersRaw = Array.isArray(eventDoc.xongdat_winners)
    ? eventDoc.xongdat_winners.map((id) => String(id))
    : [];
  const xongdatChatRaw = Array.isArray(eventDoc.xongdat_chat_completed)
    ? eventDoc.xongdat_chat_completed.map((id) => String(id))
    : [];

  const seduyenFreeRingActive = Boolean(eventDoc.seduyen_free_ring_active);
  const rawTeams = Array.isArray(eventDoc.uno_2v2_teams)
    ? (eventDoc.uno_2v2_teams as Array<Record<string, unknown>>)
    : [];

  const userIdsToHydrate = new Set<string>();
  for (const uid of xongdatWinnersRaw) userIdsToHydrate.add(uid);
  for (const t of rawTeams) {
    if (t.captain_id) userIdsToHydrate.add(String(t.captain_id));
    if (t.partner_id) userIdsToHydrate.add(String(t.partner_id));
  }
  for (const c of chefDocs) {
    if (c.user !== undefined) userIdsToHydrate.add(String(c.user));
  }

  const profiles = await hydrateDiscordUsers(
    params.guildId,
    Array.from(userIdsToHydrate),
    { db },
  );

  const xongdatWinners: TetXongDatWinnerRow[] = xongdatWinnersRaw
    .slice(0, 3)
    .map((uid, idx) => {
      const p = profiles.get(uid);
      return {
        userId: uid,
        displayName: p?.displayName || `User ${uid.slice(-4)}`,
        avatarUrl: p?.avatarUrl ?? null,
        rank: idx + 1,
      };
    });

  const uno2v2Teams: TetUnoTeamRow[] = rawTeams.map((t) => {
    const capId = String(t.captain_id ?? "");
    const partId = String(t.partner_id ?? "");
    const capP = profiles.get(capId);
    const partP = profiles.get(partId);
    return {
      teamId: String(t.team_id ?? ""),
      teamName: String(t.team_name ?? "Đội Se Duyên"),
      captainId: capId,
      captainName: capP?.displayName || `User ${capId.slice(-4)}`,
      captainAvatar: capP?.avatarUrl ?? null,
      partnerId: partId,
      partnerName: partP?.displayName || `User ${partId.slice(-4)}`,
      partnerAvatar: partP?.avatarUrl ?? null,
      registeredAt: Number(t.registered_at ?? 0),
    };
  });

  const topChefs: TetChefRow[] = chefDocs.map((c) => {
    const uid = String(c.user ?? "");
    const p = profiles.get(uid);
    return {
      userId: uid,
      displayName: p?.displayName || `User ${uid.slice(-4)}`,
      avatarUrl: p?.avatarUrl ?? null,
      chefPoints: asNonNegInt(c.chef_points, 0),
      banhChung: asNonNegInt(c.banh_chung, 0),
      mamCo: asNonNegInt(c.mam_co, 0),
      raffleTickets: asNonNegInt(c.raffle_tickets, 0),
    };
  });

  let xongdatChecklist: TetHubStatusResponse["xongdatChecklist"] = null;
  if (params.viewerId) {
    const chatDone = xongdatChatRaw.includes(params.viewerId);
    const dailyDone =
      String(viewerWalletDoc?.daily_day_vn ?? "") === vnTodayStr(nowSec);
    const best2048 = asNonNegInt(viewerStatsDoc?.best_2048, 0);
    const connect4AiNhWins = asNonNegInt(viewerStatsDoc?.connect4_ai_nh_wins, 0);
    xongdatChecklist = {
      chatDone,
      dailyDone,
      miniappDone: best2048 >= 512 || connect4AiNhWins >= 1,
      best2048,
      connect4Wins: connect4AiNhWins,
    };
  }

  return {
    guildId: params.guildId,
    hasAccess: true,
    tetUnlocked,
    isOwnerPreview,
    tetUnlockAt,
    argActive,
    argWebClue,
    argNpcKeyword,
    argWinnersCount: argWinnersRaw.length,
    xongdatActive,
    xongdatEndsAt,
    xongdatWinners,
    xongdatChecklist,
    seduyenFreeRingActive,
    uno2v2Teams,
    topChefs,
  };
}

export async function getAdminTetEventData(params: {
  guildId: string;
  db?: Db;
}): Promise<AdminTetEventData> {
  const db = params.db ?? (await moonysDb());
  const records = db.collection<{ _id: string } & Document>("records");
  const [tetCfgDoc, eventDoc] = await Promise.all([
    records.findOne({ _id: recordDocId("tet_config", params.guildId, "0") }),
    readSpecialEventDoc(db, params.guildId),
  ]);

  const rawUnlock = Number(tetCfgDoc?.tet_unlock_at ?? 0);
  const rawTeams = Array.isArray(eventDoc.uno_2v2_teams)
    ? (eventDoc.uno_2v2_teams as Array<Record<string, unknown>>)
    : [];
  const rawBoxes = Array.isArray(eventDoc.blind_boxes)
    ? (eventDoc.blind_boxes as Array<Record<string, unknown>>)
    : [];

  return {
    guildId: params.guildId,
    tetEnabled: Boolean(tetCfgDoc?.enabled),
    tetUnlockAt: Number.isFinite(rawUnlock) && rawUnlock > 0 ? rawUnlock : null,
    argActive: Boolean(eventDoc.arg_active),
    argCode: String(eventDoc.arg_code ?? ""),
    argNpcKeyword: String(eventDoc.arg_npc_keyword ?? ""),
    argNpcReplyClue: String(eventDoc.arg_npc_reply_clue ?? ""),
    argWebClue: String(eventDoc.arg_web_clue ?? ""),
    argWinners: Array.isArray(eventDoc.arg_winners)
      ? eventDoc.arg_winners.map((x) => String(x))
      : [],
    xongdatActive: Boolean(eventDoc.xongdat_active),
    xongdatWinners: Array.isArray(eventDoc.xongdat_winners)
      ? eventDoc.xongdat_winners.map((x) => String(x))
      : [],
    seduyenFreeRingActive: Boolean(eventDoc.seduyen_free_ring_active),
    uno2v2Teams: rawTeams.map((t) => ({
      teamId: String(t.team_id ?? ""),
      teamName: String(t.team_name ?? ""),
      captainId: String(t.captain_id ?? ""),
      partnerId: String(t.partner_id ?? ""),
    })),
    blindBoxes: rawBoxes.map((b) => ({
      boxId: String(b.box_id ?? ""),
      label: String(b.label ?? ""),
      ownerId: String(b.owner_id ?? ""),
      paidPrice: asNonNegInt(b.paid_price, 0),
      prizeType: String(b.prize_type ?? "mooncoin"),
      prizeAmount: asNonNegInt(b.prize_amount, 0),
      opened: Boolean(b.opened),
    })),
  };
}

export async function updateAdminTetEvent(params: {
  guildId: string;
  patch: {
    argActive?: boolean;
    argWebClue?: string;
    argNpcKeyword?: string;
    argNpcReplyClue?: string;
    seduyenFreeRingActive?: boolean;
  };
  db?: Db;
}): Promise<AdminTetEventData> {
  const db = params.db ?? (await moonysDb());
  const guildLong = snowflakeToLong(params.guildId);
  const col = db.collection<Document>("tet_special_events");
  const updateFields: Record<string, unknown> = { guild_id: guildLong };

  if (typeof params.patch.argActive === "boolean") {
    updateFields.arg_active = params.patch.argActive;
  }
  if (typeof params.patch.argWebClue === "string") {
    updateFields.arg_web_clue = params.patch.argWebClue.trim();
  }
  if (typeof params.patch.argNpcKeyword === "string") {
    updateFields.arg_npc_keyword = params.patch.argNpcKeyword.trim();
  }
  if (typeof params.patch.argNpcReplyClue === "string") {
    updateFields.arg_npc_reply_clue = params.patch.argNpcReplyClue.trim();
  }
  if (typeof params.patch.seduyenFreeRingActive === "boolean") {
    updateFields.seduyen_free_ring_active = params.patch.seduyenFreeRingActive;
  }

  await col.updateOne(
    { guild_id: { $in: [guildLong, params.guildId, Number(params.guildId)] } },
    { $set: updateFields },
    { upsert: true },
  );

  return getAdminTetEventData({ guildId: params.guildId, db });
}
