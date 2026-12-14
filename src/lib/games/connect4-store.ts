import type { Collection, Db, Document } from "mongodb";
import {
  asNonNegInt,
  moonysDb,
  resolveActiveGuildId,
  snowflakeToLong,
} from "../moonys-db.ts";
import {
  applyConnect4Drop,
  C4_TURN_MS,
  chooseConnect4BotMove,
  createInitialConnect4State,
  forfeitConnect4,
  type Connect4Cell,
  type Connect4Disc,
  type Connect4EngineState,
} from "./connect4-engine.ts";
import {
  assertGameWagerEligible,
  BOT_OPPONENTS,
  ensureRoomTtlIndex,
  GAME_ROOM_TTL_MS,
  GameStoreError,
  generateGameRoomCode,
  lockEscrowForPlayers,
  normalizeDiscordChannelId,
  saveDocOptimistic,
  settleMatchEscrow,
  type BotDifficulty,
  type PlayerIdentity,
  type SharedPayoutSummary,
} from "./game-core.ts";

export type Connect4SeatSlot = {
  disc: Connect4Disc;
  occupied: boolean;
  type: "human" | "bot" | "empty";
  userId: string | null;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
  botDifficulty?: BotDifficulty;
};

export type Connect4RoomDoc = {
  _id: string;
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBot: boolean;
  isPrivate: boolean;
  discordChannelId?: string | null;
  status: "waiting" | "playing" | "finished" | "cancelled";
  version: number;
  redSeat: Connect4SeatSlot;
  goldSeat: Connect4SeatSlot;
  spectators: Array<{ userId: string; displayName: string; avatarUrl: string }>;
  engine: Connect4EngineState | null;
  turnDeadline: number;
  botNextMoveAt: number;
  escrowLocked: boolean;
  escrowPot: number;
  payoutSettled: boolean;
  payoutSummary: SharedPayoutSummary | null;
  createdAt: number;
  updatedAt: number;
  expiresAt: Date;
};

export type Connect4RoomSummary = {
  roomId: string;
  hostUserId: string;
  hostName: string;
  wager: number;
  botDifficulty: BotDifficulty;
  seatedCount: number;
  spectatorCount: number;
  discordChannelId: string | null;
  status: Connect4RoomDoc["status"];
  updatedAt: number;
};

export type Connect4RoomView = {
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBot: boolean;
  isPrivate: boolean;
  discordChannelId: string | null;
  status: Connect4RoomDoc["status"];
  version: number;
  viewerUserId: string;
  viewerDisc: Connect4Disc | null;
  isSpectator: boolean;
  redSeat: Connect4SeatSlot;
  goldSeat: Connect4SeatSlot;
  spectatorCount: number;
  turnDeadline: number;
  serverNow: number;
  escrowPot: number;
  payoutSummary: SharedPayoutSummary | null;
  game: {
    board: Connect4Cell[];
    turn: Connect4Disc;
    status: "playing" | "finished";
    winnerDisc: Connect4Disc | null;
    isDraw: boolean;
    endReason: Connect4EngineState["endReason"];
    winLine: number[] | null;
    lastMove: Connect4EngineState["lastMove"];
    movesCount: number;
  } | null;
};

export type Connect4ClientAction =
  | { type: "drop"; col: number }
  | { type: "resign" }
  | { type: "rematch" };

const BOT_DELAY_MS = 480;

async function connect4Collection(db: Db): Promise<Collection<Connect4RoomDoc>> {
  const col = db.collection<Connect4RoomDoc>("miniapp_connect4_rooms");
  await ensureRoomTtlIndex(col, "miniapp_connect4_rooms");
  return col;
}

function emptySeat(disc: Connect4Disc): Connect4SeatSlot {
  return {
    disc,
    occupied: false,
    type: "empty",
    userId: null,
    displayName: disc === 1 ? "Ghế Quân Đỏ" : "Ghế Quân Vàng",
    avatarUrl: `https://cdn.discordapp.com/embed/avatars/${disc === 1 ? 4 : 2}.png`,
  };
}

function botSeat(disc: Connect4Disc, difficulty: BotDifficulty): Connect4SeatSlot {
  const meta = BOT_OPPONENTS[difficulty];
  return {
    disc,
    occupied: true,
    type: "bot",
    userId: meta.id,
    displayName: meta.displayName,
    avatarUrl: meta.avatarUrl,
    botDifficulty: difficulty,
  };
}

function humanPlayersOf(room: Connect4RoomDoc): Array<{ userId: string; displayName: string; disc: Connect4Disc }> {
  const list: Array<{ userId: string; displayName: string; disc: Connect4Disc }> = [];
  if (room.redSeat.occupied && room.redSeat.type === "human" && room.redSeat.userId) {
    list.push({ userId: room.redSeat.userId, displayName: room.redSeat.displayName, disc: 1 });
  }
  if (room.goldSeat.occupied && room.goldSeat.type === "human" && room.goldSeat.userId) {
    list.push({ userId: room.goldSeat.userId, displayName: room.goldSeat.displayName, disc: 2 });
  }
  return list;
}

async function settleFinishedConnect4IfNeeded(
  db: Db,
  room: Connect4RoomDoc,
  nowMs: number,
): Promise<void> {
  if (room.payoutSettled || !room.engine || room.engine.status !== "finished") return;
  room.payoutSettled = true;
  const engine = room.engine;
  const humans = humanPlayersOf(room);
  const winSeat =
    engine.winnerDisc === 1 ? room.redSeat : engine.winnerDisc === 2 ? room.goldSeat : null;
  const winnerUserId = winSeat && winSeat.type === "human" ? winSeat.userId : null;

  room.payoutSummary = await settleMatchEscrow({
    db,
    guildId: room.guildId,
    roomId: room.roomId,
    gameTag: "connect4",
    wager: room.wager,
    escrowLocked: room.escrowLocked,
    escrowPot: room.escrowPot,
    soloDifficulty: room.botDifficulty,
    humanPlayers: humans,
    isDraw: engine.isDraw,
    winnerUserId,
    winnerDisplayName: winSeat?.displayName,
    nowMs,
  });

  const statsCol = db.collection<{ _id: string } & Document>("user_game_stats");
  const guildLong = snowflakeToLong(room.guildId);
  const hasBotOpponent =
    room.redSeat.type === "bot" || room.goldSeat.type === "bot";
  const isNormalOrHardBot =
    hasBotOpponent &&
    (room.botDifficulty === "normal" || room.botDifficulty === "hard");
  for (const h of humans) {
    if (!/^[1-9]\d{16,19}$/.test(h.userId)) continue;
    const statId = `${room.guildId}:${h.userId}`;
    const existing = await statsCol.findOne({ _id: statId });
    const won = !engine.isDraw && engine.winnerDisc === h.disc;
    const wonAiNormalOrHard = won && isNormalOrHardBot;
    await statsCol.replaceOne(
      { _id: statId },
      {
        ...(existing ?? {}),
        guild_id: guildLong,
        user_id: snowflakeToLong(h.userId),
        guildIdStr: room.guildId,
        userIdStr: h.userId,
        connect4_games: asNonNegInt(existing?.connect4_games, 0) + 1,
        connect4_wins: asNonNegInt(existing?.connect4_wins, 0) + (won ? 1 : 0),
        connect4_ai_nh_wins:
          asNonNegInt(existing?.connect4_ai_nh_wins, 0) +
          (wonAiNormalOrHard ? 1 : 0),
        updated_at: new Date(nowMs),
      },
      { upsert: true },
    );
  }
}

export function sanitizeConnect4Room(
  room: Connect4RoomDoc,
  viewerUserId: string,
  nowMs = Date.now(),
): Connect4RoomView {
  let viewerDisc: Connect4Disc | null = null;
  if (room.redSeat.type === "human" && room.redSeat.userId === viewerUserId) viewerDisc = 1;
  else if (room.goldSeat.type === "human" && room.goldSeat.userId === viewerUserId) viewerDisc = 2;

  return {
    roomId: room.roomId,
    guildId: room.guildId,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    wager: room.wager,
    botDifficulty: room.botDifficulty,
    autoFillBot: room.autoFillBot,
    isPrivate: room.isPrivate,
    discordChannelId: room.discordChannelId ?? null,
    status: room.status,
    version: room.version,
    viewerUserId,
    viewerDisc,
    isSpectator: viewerDisc === null,
    redSeat: room.redSeat,
    goldSeat: room.goldSeat,
    spectatorCount: room.spectators.length,
    turnDeadline: room.turnDeadline,
    serverNow: nowMs,
    escrowPot: room.escrowPot,
    payoutSummary: room.payoutSummary,
    game: room.engine
      ? {
          board: [...room.engine.board],
          turn: room.engine.turn,
          status: room.engine.status,
          winnerDisc: room.engine.winnerDisc,
          isDraw: room.engine.isDraw,
          endReason: room.engine.endReason,
          winLine: room.engine.winLine,
          lastMove: room.engine.lastMove,
          movesCount: room.engine.movesCount,
        }
      : null,
  };
}

export async function advanceConnect4TimeoutAndBot(params: {
  room: Connect4RoomDoc;
  db: Db;
  nowMs: number;
  rng: () => number;
}): Promise<Connect4RoomDoc> {
  const { db, nowMs, rng } = params;
  const col = await connect4Collection(db);
  const current = structuredClone(params.room);
  if (!current.engine || current.status !== "playing") return current;

  let dirty = false;
  const activeSeat = current.engine.turn === 1 ? current.redSeat : current.goldSeat;

  if (activeSeat.type === "bot") {
    if (nowMs >= current.botNextMoveAt) {
      const colChoice = chooseConnect4BotMove(
        current.engine.board,
        activeSeat.disc,
        activeSeat.botDifficulty ?? current.botDifficulty,
        rng,
      );
      if (colChoice >= 0) {
        current.engine = applyConnect4Drop(current.engine, activeSeat.disc, colChoice);
        current.status = current.engine.status;
        current.turnDeadline = nowMs + C4_TURN_MS;
        current.botNextMoveAt = 0;
        dirty = true;
      }
    }
  } else if (current.turnDeadline > 0 && nowMs >= current.turnDeadline) {
    current.engine = forfeitConnect4(current.engine, activeSeat.disc, "timeout");
    current.status = "finished";
    dirty = true;
  }

  if (dirty) {
    const prevVer = current.version;
    current.version += 1;
    current.updatedAt = nowMs;
    current.expiresAt = new Date(nowMs + GAME_ROOM_TTL_MS);
    const shouldSettle = current.engine.status === "finished" && !current.payoutSettled;
    if (shouldSettle) current.payoutSettled = true;
    const ok = await saveDocOptimistic(col, prevVer, current);
    if (!ok) {
      const latest = await col.findOne({ _id: current._id });
      if (latest) return latest;
      return current;
    }
    if (shouldSettle) {
      current.payoutSettled = false;
      await settleFinishedConnect4IfNeeded(db, current, nowMs);
      await saveDocOptimistic(col, current.version, current);
    }
  }
  return current;
}

export async function countActiveConnect4Rooms(dbArg?: Db): Promise<number> {
  const db = dbArg ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(null, db);
  const col = await connect4Collection(db);
  return col.countDocuments({
    guildId,
    status: { $in: ["waiting", "playing"] },
  });
}

export async function listConnect4Rooms(params: {
  viewerUserId: string;
  guildId?: string | null;
  channelId?: string | null;
  db?: Db;
}): Promise<{
  openCount: number;
  myActiveRoomId: string | null;
  rooms: Connect4RoomSummary[];
}> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const col = await connect4Collection(db);
  const docs = await col.find({ guildId }).sort({ updatedAt: -1 }).limit(40).toArray();

  let myActiveRoomId: string | null = null;
  const rooms: Connect4RoomSummary[] = [];
  const targetChannel = normalizeDiscordChannelId(params.channelId);

  for (const d of docs) {
    if (d.status === "cancelled") continue;
    const isMyRoom =
      (d.status === "waiting" || d.status === "playing") &&
      ((d.redSeat.type === "human" && d.redSeat.userId === params.viewerUserId) ||
        (d.goldSeat.type === "human" && d.goldSeat.userId === params.viewerUserId));
    if (isMyRoom && !myActiveRoomId) myActiveRoomId = d.roomId;
    const sameVoice = Boolean(targetChannel && d.discordChannelId === targetChannel);
    if (d.isPrivate && !isMyRoom && !(sameVoice && d.status === "waiting")) continue;
    if (d.status !== "waiting" && d.status !== "playing") continue;

    rooms.push({
      roomId: d.roomId,
      hostUserId: d.hostUserId,
      hostName: d.hostName,
      wager: d.wager,
      botDifficulty: d.botDifficulty,
      seatedCount: (d.redSeat.occupied ? 1 : 0) + (d.goldSeat.occupied ? 1 : 0),
      spectatorCount: d.spectators.length,
      discordChannelId: d.discordChannelId ?? null,
      status: d.status,
      updatedAt: d.updatedAt,
    });
  }

  if (targetChannel) {
    rooms.sort((a, b) => {
      const aMatch = a.discordChannelId === targetChannel ? 1 : 0;
      const bMatch = b.discordChannelId === targetChannel ? 1 : 0;
      return bMatch - aMatch || b.updatedAt - a.updatedAt;
    });
  }

  return { openCount: rooms.length, myActiveRoomId, rooms };
}

export async function createConnect4Room(params: {
  host: PlayerIdentity;
  wager: number;
  botDifficulty: BotDifficulty;
  isPrivate: boolean;
  autoFillBot: boolean;
  quickSolo?: boolean;
  discordChannelId?: string | null;
  guildId?: string | null;
  nowMs?: number;
  db?: Db;
}): Promise<Connect4RoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const guildId = await resolveActiveGuildId(params.guildId, db);

  await assertGameWagerEligible({
    db,
    guildId,
    userId: params.host.userId,
    wager: params.wager,
    soloVsAi: Boolean(params.quickSolo),
    gameLabelVi: "Nối 4",
  });

  const col = await connect4Collection(db);
  let roomId = generateGameRoomCode();
  for (let i = 0; i < 6; i += 1) {
    const clash = await col.findOne({ _id: roomId });
    if (!clash) break;
    roomId = generateGameRoomCode();
  }

  const doc: Connect4RoomDoc = {
    _id: roomId,
    roomId,
    guildId,
    hostUserId: params.host.userId,
    hostName: params.host.displayName,
    wager: params.wager,
    botDifficulty: params.botDifficulty,
    autoFillBot: params.quickSolo ? true : params.autoFillBot,
    isPrivate: params.quickSolo ? true : params.isPrivate,
    discordChannelId: params.quickSolo ? null : normalizeDiscordChannelId(params.discordChannelId),
    status: "waiting",
    version: 1,
    redSeat: {
      disc: 1,
      occupied: true,
      type: "human",
      userId: params.host.userId,
      displayName: params.host.displayName,
      avatarUrl: params.host.avatarUrl,
      roleLabel: params.host.roleLabel,
      isRoyalGold: params.host.isRoyalGold,
    },
    goldSeat: emptySeat(2),
    spectators: [],
    engine: null,
    turnDeadline: 0,
    botNextMoveAt: 0,
    escrowLocked: false,
    escrowPot: 0,
    payoutSettled: false,
    payoutSummary: null,
    createdAt: nowMs,
    updatedAt: nowMs,
    expiresAt: new Date(nowMs + GAME_ROOM_TTL_MS),
  };

  if (params.quickSolo) {
    doc.goldSeat = botSeat(2, doc.botDifficulty);
    const pot = await lockEscrowForPlayers({
      db,
      guildId,
      roomId,
      gameTag: "connect4",
      humanPlayers: humanPlayersOf(doc),
      wager: doc.wager,
      nowMs,
    });
    doc.escrowLocked = doc.wager > 0;
    doc.escrowPot = pot;
    doc.engine = createInitialConnect4State();
    doc.status = "playing";
    doc.turnDeadline = nowMs + C4_TURN_MS;
  }

  const { _id, ...withoutId } = doc;
  await col.replaceOne({ _id }, withoutId as Connect4RoomDoc, { upsert: true });
  return sanitizeConnect4Room(doc, params.host.userId, nowMs);
}

export async function getConnect4RoomState(params: {
  roomId: string;
  viewerUserId: string;
  sinceVersion?: number;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<
  | { unchanged: true; version: number; serverNow: number }
  | { unchanged: false; room: Connect4RoomView }
> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await connect4Collection(db);
  const found = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!found || found.status === "cancelled") {
    throw new GameStoreError(404, "Không tìm thấy phòng Nối 4 hoặc phòng đã đóng.");
  }

  const advanced = await advanceConnect4TimeoutAndBot({ room: found, db, nowMs, rng });
  if (params.sinceVersion !== undefined && params.sinceVersion === advanced.version) {
    return { unchanged: true, version: advanced.version, serverNow: nowMs };
  }
  return {
    unchanged: false,
    room: sanitizeConnect4Room(advanced, params.viewerUserId, nowMs),
  };
}

export async function joinConnect4Room(params: {
  roomId: string;
  player: PlayerIdentity;
  preferredDisc?: Connect4Disc;
  asSpectator?: boolean;
  nowMs?: number;
  db?: Db;
}): Promise<Connect4RoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const col = await connect4Collection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") {
    throw new GameStoreError(404, "Mã phòng Nối 4 không tồn tại hoặc đã đóng.");
  }

  const isR = room.redSeat.type === "human" && room.redSeat.userId === params.player.userId;
  const isG = room.goldSeat.type === "human" && room.goldSeat.userId === params.player.userId;

  if (room.status !== "waiting" || params.asSpectator) {
    if (!isR && !isG && !room.spectators.some((s) => s.userId === params.player.userId)) {
      room.spectators.push({
        userId: params.player.userId,
        displayName: params.player.displayName,
        avatarUrl: params.player.avatarUrl,
      });
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
    }
    return sanitizeConnect4Room(room, params.player.userId, nowMs);
  }

  if (isR || isG) {
    if (params.preferredDisc === 2 && isR && !room.goldSeat.occupied) {
      room.goldSeat = { ...room.redSeat, disc: 2 };
      room.redSeat = emptySeat(1);
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
    } else if (params.preferredDisc === 1 && isG && !room.redSeat.occupied) {
      room.redSeat = { ...room.goldSeat, disc: 1 };
      room.goldSeat = emptySeat(2);
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
    }
    return sanitizeConnect4Room(room, params.player.userId, nowMs);
  }

  await assertGameWagerEligible({
    db,
    guildId: room.guildId,
    userId: params.player.userId,
    wager: room.wager,
    gameLabelVi: "Nối 4",
  });

  let target: Connect4Disc | null = null;
  if (params.preferredDisc === 1 && !room.redSeat.occupied) target = 1;
  else if (params.preferredDisc === 2 && !room.goldSeat.occupied) target = 2;
  else if (!room.redSeat.occupied) target = 1;
  else if (!room.goldSeat.occupied) target = 2;

  if (!target) {
    throw new GameStoreError(400, "Bàn Nối 4 đã đủ 2 người chơi. Bạn có thể vào Xem trực tiếp.");
  }

  const slot: Connect4SeatSlot = {
    disc: target,
    occupied: true,
    type: "human",
    userId: params.player.userId,
    displayName: params.player.displayName,
    avatarUrl: params.player.avatarUrl,
    roleLabel: params.player.roleLabel,
    isRoyalGold: params.player.isRoyalGold,
  };
  if (target === 1) room.redSeat = slot;
  else room.goldSeat = slot;
  room.spectators = room.spectators.filter((s) => s.userId !== params.player.userId);

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Ghế vừa có người chọn, vui lòng thử lại.");
  return sanitizeConnect4Room(room, params.player.userId, nowMs);
}

export async function leaveConnect4Room(params: {
  roomId: string;
  userId: string;
  nowMs?: number;
  db?: Db;
}): Promise<{ closed: boolean }> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const col = await connect4Collection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") return { closed: true };

  room.spectators = room.spectators.filter((s) => s.userId !== params.userId);
  if (room.status === "waiting") {
    if (room.redSeat.userId === params.userId) room.redSeat = emptySeat(1);
    if (room.goldSeat.userId === params.userId) room.goldSeat = emptySeat(2);
    const humans = humanPlayersOf(room);
    if (humans.length === 0) {
      room.status = "cancelled";
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
      return { closed: true };
    }
    if (room.hostUserId === params.userId) {
      room.hostUserId = humans[0].userId;
      room.hostName = humans[0].displayName;
    }
    const prevVer = room.version;
    room.version += 1;
    await saveDocOptimistic(col, prevVer, room);
    return { closed: false };
  }

  if (room.status === "playing" && room.engine) {
    const isR = room.redSeat.type === "human" && room.redSeat.userId === params.userId;
    const isG = room.goldSeat.type === "human" && room.goldSeat.userId === params.userId;
    if (isR || isG) {
      room.engine = forfeitConnect4(room.engine, isR ? 1 : 2, "resign");
      room.status = "finished";
      const shouldSettle = !room.payoutSettled;
      if (shouldSettle) room.payoutSettled = true;
      const prevVer = room.version;
      room.version += 1;
      const saved = await saveDocOptimistic(col, prevVer, room);
      if (saved && shouldSettle) {
        room.payoutSettled = false;
        await settleFinishedConnect4IfNeeded(db, room, nowMs);
        await saveDocOptimistic(col, room.version, room);
      }
    }
  }
  return { closed: false };
}

export async function startConnect4Match(params: {
  roomId: string;
  actorUserId: string;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<Connect4RoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await connect4Collection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") {
    throw new GameStoreError(404, "Phòng Nối 4 không tồn tại.");
  }
  if (room.hostUserId !== params.actorUserId) {
    throw new GameStoreError(403, "Chỉ chủ phòng mới được bắt đầu ván Nối 4.");
  }
  if (room.status !== "waiting") return sanitizeConnect4Room(room, params.actorUserId, nowMs);

  if (!room.redSeat.occupied && room.autoFillBot) room.redSeat = botSeat(1, room.botDifficulty);
  if (!room.goldSeat.occupied && room.autoFillBot) room.goldSeat = botSeat(2, room.botDifficulty);
  if (!room.redSeat.occupied || !room.goldSeat.occupied) {
    throw new GameStoreError(400, "Cần đủ 2 người chơi (hoặc bật Tự điền Bot AI) để bắt đầu.");
  }

  const pot = await lockEscrowForPlayers({
    db,
    guildId: room.guildId,
    roomId: room.roomId,
    gameTag: "connect4",
    humanPlayers: humanPlayersOf(room),
    wager: room.wager,
    nowMs,
  });
  room.escrowLocked = room.wager > 0;
  room.escrowPot = pot;
  room.payoutSettled = false;
  room.payoutSummary = null;
  room.engine = createInitialConnect4State();
  room.status = "playing";
  room.turnDeadline = nowMs + C4_TURN_MS;

  if (room.redSeat.type === "bot") {
    const firstCol = chooseConnect4BotMove(room.engine.board, 1, room.botDifficulty, rng);
    if (firstCol >= 0) {
      room.engine = applyConnect4Drop(room.engine, 1, firstCol);
    }
  }

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Ván Nối 4 vừa được bắt đầu.");
  return sanitizeConnect4Room(room, params.actorUserId, nowMs);
}

export async function dispatchConnect4Action(params: {
  roomId: string;
  actorUserId: string;
  payload: Connect4ClientAction;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<Connect4RoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await connect4Collection(db);
  const raw = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!raw || raw.status === "cancelled" || !raw.engine) {
    throw new GameStoreError(404, "Không tìm thấy ván Nối 4 đang hoạt động.");
  }

  const room = structuredClone(raw);
  if (!room.engine) {
    throw new GameStoreError(404, "Không tìm thấy ván Nối 4 đang hoạt động.");
  }
  let actorDisc: Connect4Disc | null = null;
  if (room.redSeat.type === "human" && room.redSeat.userId === params.actorUserId) actorDisc = 1;
  else if (room.goldSeat.type === "human" && room.goldSeat.userId === params.actorUserId) {
    actorDisc = 2;
  }
  if (!actorDisc) {
    throw new GameStoreError(403, "Bạn đang ở chế độ Khán giả nên không thể thả quân.");
  }

  if (params.payload.type === "rematch") {
    if (room.engine.status !== "finished") {
      throw new GameStoreError(400, "Ván Nối 4 chưa kết thúc để chơi lại.");
    }
    const prevRed = { ...room.redSeat, disc: 2 as Connect4Disc };
    const prevGold = { ...room.goldSeat, disc: 1 as Connect4Disc };
    room.redSeat = prevGold;
    room.goldSeat = prevRed;

    const pot = await lockEscrowForPlayers({
      db,
      guildId: room.guildId,
      roomId: room.roomId,
      gameTag: "connect4",
      humanPlayers: humanPlayersOf(room),
      wager: room.wager,
      nowMs,
    });
    room.escrowLocked = room.wager > 0;
    room.escrowPot = pot;
    room.payoutSettled = false;
    room.payoutSummary = null;
    room.engine = createInitialConnect4State();
    room.status = "playing";
    room.turnDeadline = nowMs + C4_TURN_MS;
    room.botNextMoveAt = 0;

    if (room.redSeat.type === "bot") {
      const firstCol = chooseConnect4BotMove(room.engine.board, 1, room.botDifficulty, rng);
      if (firstCol >= 0) {
        room.engine = applyConnect4Drop(room.engine, 1, firstCol);
      }
    }

    const prevVer = room.version;
    room.version += 1;
    room.updatedAt = nowMs;
    const ok = await saveDocOptimistic(col, prevVer, room);
    if (!ok) throw new GameStoreError(409, "Bàn Nối 4 vừa được khởi động lại.");
    return sanitizeConnect4Room(room, params.actorUserId, nowMs);
  }

  if (params.payload.type === "drop") {
    room.engine = applyConnect4Drop(room.engine, actorDisc, params.payload.col);
    room.status = room.engine.status;
    room.turnDeadline = nowMs + C4_TURN_MS;
    const nextSeat = room.engine.turn === 1 ? room.redSeat : room.goldSeat;
    room.botNextMoveAt =
      room.engine.status === "playing" && nextSeat.type === "bot" ? nowMs + BOT_DELAY_MS : 0;
  } else if (params.payload.type === "resign") {
    room.engine = forfeitConnect4(room.engine, actorDisc, "resign");
    room.status = "finished";
  }

  const shouldSettle = room.engine.status === "finished" && !room.payoutSettled;
  if (shouldSettle) room.payoutSettled = true;

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  room.expiresAt = new Date(nowMs + GAME_ROOM_TTL_MS);
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Lượt thả quân vừa thay đổi, đang đồng bộ lại...");

  if (shouldSettle) {
    room.payoutSettled = false;
    await settleFinishedConnect4IfNeeded(db, room, nowMs);
    await saveDocOptimistic(col, room.version, room);
  }
  return sanitizeConnect4Room(room, params.actorUserId, nowMs);
}
