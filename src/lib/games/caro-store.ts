import type { Collection, Db, Document } from "mongodb";
import {
  asNonNegInt,
  moonysDb,
  resolveActiveGuildId,
  snowflakeToLong,
} from "../moonys-db.ts";
import {
  applyCaroMove,
  CARO_TURN_MS,
  chooseCaroBotMove,
  createInitialCaroState,
  forfeitCaro,
  type CaroCell,
  type CaroEngineState,
  type CaroMark,
} from "./caro-engine.ts";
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

export type CaroSeatSlot = {
  mark: CaroMark;
  occupied: boolean;
  type: "human" | "bot" | "empty";
  userId: string | null;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
  botDifficulty?: BotDifficulty;
};

export type CaroRoomDoc = {
  _id: string;
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  blockTwoEnds: boolean;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBot: boolean;
  isPrivate: boolean;
  discordChannelId?: string | null;
  status: "waiting" | "playing" | "finished" | "cancelled";
  version: number;
  xSeat: CaroSeatSlot;
  oSeat: CaroSeatSlot;
  spectators: Array<{ userId: string; displayName: string; avatarUrl: string }>;
  engine: CaroEngineState | null;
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

export type CaroRoomSummary = {
  roomId: string;
  hostUserId: string;
  hostName: string;
  blockTwoEnds: boolean;
  wager: number;
  botDifficulty: BotDifficulty;
  seatedCount: number;
  spectatorCount: number;
  discordChannelId: string | null;
  status: CaroRoomDoc["status"];
  updatedAt: number;
};

export type CaroRoomView = {
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  blockTwoEnds: boolean;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBot: boolean;
  isPrivate: boolean;
  discordChannelId: string | null;
  status: CaroRoomDoc["status"];
  version: number;
  viewerUserId: string;
  viewerMark: CaroMark | null;
  isSpectator: boolean;
  xSeat: CaroSeatSlot;
  oSeat: CaroSeatSlot;
  spectatorCount: number;
  turnDeadline: number;
  serverNow: number;
  escrowPot: number;
  payoutSummary: SharedPayoutSummary | null;
  game: {
    board: CaroCell[];
    blockTwoEnds: boolean;
    turn: CaroMark;
    status: "playing" | "finished";
    winnerMark: CaroMark | null;
    isDraw: boolean;
    endReason: CaroEngineState["endReason"];
    winLine: number[] | null;
    lastIndex: number | null;
    movesCount: number;
  } | null;
};

export type CaroClientAction =
  | { type: "place"; index: number }
  | { type: "resign" }
  | { type: "rematch" };

const BOT_DELAY_MS = 450;

async function caroCollection(db: Db): Promise<Collection<CaroRoomDoc>> {
  const col = db.collection<CaroRoomDoc>("miniapp_caro_rooms");
  await ensureRoomTtlIndex(col, "miniapp_caro_rooms");
  return col;
}

function emptySeat(mark: CaroMark): CaroSeatSlot {
  return {
    mark,
    occupied: false,
    type: "empty",
    userId: null,
    displayName: mark === 1 ? "Ghế Quân X" : "Ghế Quân O",
    avatarUrl: `https://cdn.discordapp.com/embed/avatars/${mark === 1 ? 1 : 4}.png`,
  };
}

function botSeat(mark: CaroMark, difficulty: BotDifficulty): CaroSeatSlot {
  const meta = BOT_OPPONENTS[difficulty];
  return {
    mark,
    occupied: true,
    type: "bot",
    userId: meta.id,
    displayName: meta.displayName,
    avatarUrl: meta.avatarUrl,
    botDifficulty: difficulty,
  };
}

function humanPlayersOf(room: CaroRoomDoc): Array<{ userId: string; displayName: string; mark: CaroMark }> {
  const list: Array<{ userId: string; displayName: string; mark: CaroMark }> = [];
  if (room.xSeat.occupied && room.xSeat.type === "human" && room.xSeat.userId) {
    list.push({ userId: room.xSeat.userId, displayName: room.xSeat.displayName, mark: 1 });
  }
  if (room.oSeat.occupied && room.oSeat.type === "human" && room.oSeat.userId) {
    list.push({ userId: room.oSeat.userId, displayName: room.oSeat.displayName, mark: 2 });
  }
  return list;
}

async function settleFinishedCaroIfNeeded(
  db: Db,
  room: CaroRoomDoc,
  nowMs: number,
): Promise<void> {
  if (room.payoutSettled || !room.engine || room.engine.status !== "finished") return;
  room.payoutSettled = true;
  const engine = room.engine;
  const humans = humanPlayersOf(room);
  const winSeat =
    engine.winnerMark === 1 ? room.xSeat : engine.winnerMark === 2 ? room.oSeat : null;
  const winnerUserId = winSeat && winSeat.type === "human" ? winSeat.userId : null;

  room.payoutSummary = await settleMatchEscrow({
    db,
    guildId: room.guildId,
    roomId: room.roomId,
    gameTag: "caro",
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
  for (const h of humans) {
    if (!/^[1-9]\d{16,19}$/.test(h.userId)) continue;
    const statId = `${room.guildId}:${h.userId}`;
    const existing = await statsCol.findOne({ _id: statId });
    const won = !engine.isDraw && engine.winnerMark === h.mark;
    await statsCol.replaceOne(
      { _id: statId },
      {
        ...(existing ?? {}),
        guild_id: guildLong,
        user_id: snowflakeToLong(h.userId),
        guildIdStr: room.guildId,
        userIdStr: h.userId,
        caro_games: asNonNegInt(existing?.caro_games, 0) + 1,
        caro_wins: asNonNegInt(existing?.caro_wins, 0) + (won ? 1 : 0),
        updated_at: new Date(nowMs),
      },
      { upsert: true },
    );
  }
}

export function sanitizeCaroRoom(
  room: CaroRoomDoc,
  viewerUserId: string,
  nowMs = Date.now(),
): CaroRoomView {
  let viewerMark: CaroMark | null = null;
  if (room.xSeat.type === "human" && room.xSeat.userId === viewerUserId) viewerMark = 1;
  else if (room.oSeat.type === "human" && room.oSeat.userId === viewerUserId) viewerMark = 2;

  return {
    roomId: room.roomId,
    guildId: room.guildId,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    blockTwoEnds: room.blockTwoEnds,
    wager: room.wager,
    botDifficulty: room.botDifficulty,
    autoFillBot: room.autoFillBot,
    isPrivate: room.isPrivate,
    discordChannelId: room.discordChannelId ?? null,
    status: room.status,
    version: room.version,
    viewerUserId,
    viewerMark,
    isSpectator: viewerMark === null,
    xSeat: room.xSeat,
    oSeat: room.oSeat,
    spectatorCount: room.spectators.length,
    turnDeadline: room.turnDeadline,
    serverNow: nowMs,
    escrowPot: room.escrowPot,
    payoutSummary: room.payoutSummary,
    game: room.engine
      ? {
          board: [...room.engine.board],
          blockTwoEnds: room.engine.blockTwoEnds,
          turn: room.engine.turn,
          status: room.engine.status,
          winnerMark: room.engine.winnerMark,
          isDraw: room.engine.isDraw,
          endReason: room.engine.endReason,
          winLine: room.engine.winLine,
          lastIndex: room.engine.lastIndex,
          movesCount: room.engine.movesCount,
        }
      : null,
  };
}

export async function advanceCaroTimeoutAndBot(params: {
  room: CaroRoomDoc;
  db: Db;
  nowMs: number;
  rng: () => number;
}): Promise<CaroRoomDoc> {
  const { db, nowMs, rng } = params;
  const col = await caroCollection(db);
  const current = structuredClone(params.room);
  if (!current.engine || current.status !== "playing") return current;

  let dirty = false;
  const activeSeat = current.engine.turn === 1 ? current.xSeat : current.oSeat;

  if (activeSeat.type === "bot") {
    if (nowMs >= current.botNextMoveAt) {
      const idx = chooseCaroBotMove(
        current.engine.board,
        activeSeat.mark,
        current.engine.blockTwoEnds,
        activeSeat.botDifficulty ?? current.botDifficulty,
        rng,
      );
      current.engine = applyCaroMove(current.engine, activeSeat.mark, idx);
      current.status = current.engine.status;
      current.turnDeadline = nowMs + CARO_TURN_MS;
      current.botNextMoveAt = 0;
      dirty = true;
    }
  } else if (current.turnDeadline > 0 && nowMs >= current.turnDeadline) {
    current.engine = forfeitCaro(current.engine, activeSeat.mark, "timeout");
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
      await settleFinishedCaroIfNeeded(db, current, nowMs);
      await saveDocOptimistic(col, current.version, current);
    }
  }
  return current;
}

export async function countActiveCaroRooms(dbArg?: Db): Promise<number> {
  const db = dbArg ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(null, db);
  const col = await caroCollection(db);
  return col.countDocuments({
    guildId,
    status: { $in: ["waiting", "playing"] },
  });
}

export async function listCaroRooms(params: {
  viewerUserId: string;
  guildId?: string | null;
  channelId?: string | null;
  db?: Db;
}): Promise<{
  openCount: number;
  myActiveRoomId: string | null;
  rooms: CaroRoomSummary[];
}> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const col = await caroCollection(db);
  const docs = await col.find({ guildId }).sort({ updatedAt: -1 }).limit(40).toArray();

  let myActiveRoomId: string | null = null;
  const rooms: CaroRoomSummary[] = [];
  const targetChannel = normalizeDiscordChannelId(params.channelId);

  for (const d of docs) {
    if (d.status === "cancelled") continue;
    const isMyRoom =
      (d.status === "waiting" || d.status === "playing") &&
      ((d.xSeat.type === "human" && d.xSeat.userId === params.viewerUserId) ||
        (d.oSeat.type === "human" && d.oSeat.userId === params.viewerUserId));
    if (isMyRoom && !myActiveRoomId) myActiveRoomId = d.roomId;
    const sameVoice = Boolean(targetChannel && d.discordChannelId === targetChannel);
    if (d.isPrivate && !isMyRoom && !(sameVoice && d.status === "waiting")) continue;
    if (d.status !== "waiting" && d.status !== "playing") continue;

    rooms.push({
      roomId: d.roomId,
      hostUserId: d.hostUserId,
      hostName: d.hostName,
      blockTwoEnds: d.blockTwoEnds,
      wager: d.wager,
      botDifficulty: d.botDifficulty,
      seatedCount: (d.xSeat.occupied ? 1 : 0) + (d.oSeat.occupied ? 1 : 0),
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

export async function createCaroRoom(params: {
  host: PlayerIdentity;
  blockTwoEnds: boolean;
  wager: number;
  botDifficulty: BotDifficulty;
  isPrivate: boolean;
  autoFillBot: boolean;
  quickSolo?: boolean;
  discordChannelId?: string | null;
  guildId?: string | null;
  nowMs?: number;
  db?: Db;
}): Promise<CaroRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const guildId = await resolveActiveGuildId(params.guildId, db);

  await assertGameWagerEligible({
    db,
    guildId,
    userId: params.host.userId,
    wager: params.wager,
    soloVsAi: Boolean(params.quickSolo),
    gameLabelVi: "Cờ Caro",
  });

  const col = await caroCollection(db);
  let roomId = generateGameRoomCode();
  for (let i = 0; i < 6; i += 1) {
    const clash = await col.findOne({ _id: roomId });
    if (!clash) break;
    roomId = generateGameRoomCode();
  }

  const doc: CaroRoomDoc = {
    _id: roomId,
    roomId,
    guildId,
    hostUserId: params.host.userId,
    hostName: params.host.displayName,
    blockTwoEnds: params.blockTwoEnds,
    wager: params.wager,
    botDifficulty: params.botDifficulty,
    autoFillBot: params.quickSolo ? true : params.autoFillBot,
    isPrivate: params.quickSolo ? true : params.isPrivate,
    discordChannelId: params.quickSolo ? null : normalizeDiscordChannelId(params.discordChannelId),
    status: "waiting",
    version: 1,
    xSeat: {
      mark: 1,
      occupied: true,
      type: "human",
      userId: params.host.userId,
      displayName: params.host.displayName,
      avatarUrl: params.host.avatarUrl,
      roleLabel: params.host.roleLabel,
      isRoyalGold: params.host.isRoyalGold,
    },
    oSeat: emptySeat(2),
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
    doc.oSeat = botSeat(2, doc.botDifficulty);
    const pot = await lockEscrowForPlayers({
      db,
      guildId,
      roomId,
      gameTag: "caro",
      humanPlayers: humanPlayersOf(doc),
      wager: doc.wager,
      nowMs,
    });
    doc.escrowLocked = doc.wager > 0;
    doc.escrowPot = pot;
    doc.engine = createInitialCaroState(doc.blockTwoEnds);
    doc.status = "playing";
    doc.turnDeadline = nowMs + CARO_TURN_MS;
  }

  const { _id, ...withoutId } = doc;
  await col.replaceOne({ _id }, withoutId as CaroRoomDoc, { upsert: true });
  return sanitizeCaroRoom(doc, params.host.userId, nowMs);
}

export async function getCaroRoomState(params: {
  roomId: string;
  viewerUserId: string;
  sinceVersion?: number;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<
  | { unchanged: true; version: number; serverNow: number }
  | { unchanged: false; room: CaroRoomView }
> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await caroCollection(db);
  const found = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!found || found.status === "cancelled") {
    throw new GameStoreError(404, "Không tìm thấy phòng Cờ Caro hoặc phòng đã đóng.");
  }

  const advanced = await advanceCaroTimeoutAndBot({ room: found, db, nowMs, rng });
  if (params.sinceVersion !== undefined && params.sinceVersion === advanced.version) {
    return { unchanged: true, version: advanced.version, serverNow: nowMs };
  }
  return {
    unchanged: false,
    room: sanitizeCaroRoom(advanced, params.viewerUserId, nowMs),
  };
}

export async function joinCaroRoom(params: {
  roomId: string;
  player: PlayerIdentity;
  preferredMark?: CaroMark;
  asSpectator?: boolean;
  nowMs?: number;
  db?: Db;
}): Promise<CaroRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const col = await caroCollection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") {
    throw new GameStoreError(404, "Mã phòng Cờ Caro không tồn tại hoặc đã đóng.");
  }

  const isX = room.xSeat.type === "human" && room.xSeat.userId === params.player.userId;
  const isO = room.oSeat.type === "human" && room.oSeat.userId === params.player.userId;

  if (room.status !== "waiting" || params.asSpectator) {
    if (!isX && !isO && !room.spectators.some((s) => s.userId === params.player.userId)) {
      room.spectators.push({
        userId: params.player.userId,
        displayName: params.player.displayName,
        avatarUrl: params.player.avatarUrl,
      });
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
    }
    return sanitizeCaroRoom(room, params.player.userId, nowMs);
  }

  if (isX || isO) {
    if (params.preferredMark === 2 && isX && !room.oSeat.occupied) {
      room.oSeat = { ...room.xSeat, mark: 2 };
      room.xSeat = emptySeat(1);
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
    } else if (params.preferredMark === 1 && isO && !room.xSeat.occupied) {
      room.xSeat = { ...room.oSeat, mark: 1 };
      room.oSeat = emptySeat(2);
      const prevVer = room.version;
      room.version += 1;
      await saveDocOptimistic(col, prevVer, room);
    }
    return sanitizeCaroRoom(room, params.player.userId, nowMs);
  }

  await assertGameWagerEligible({
    db,
    guildId: room.guildId,
    userId: params.player.userId,
    wager: room.wager,
    gameLabelVi: "Cờ Caro",
  });

  let target: CaroMark | null = null;
  if (params.preferredMark === 1 && !room.xSeat.occupied) target = 1;
  else if (params.preferredMark === 2 && !room.oSeat.occupied) target = 2;
  else if (!room.xSeat.occupied) target = 1;
  else if (!room.oSeat.occupied) target = 2;

  if (!target) {
    throw new GameStoreError(400, "Bàn Caro đã đủ 2 người chơi. Bạn có thể vào Xem trực tiếp.");
  }

  const slot: CaroSeatSlot = {
    mark: target,
    occupied: true,
    type: "human",
    userId: params.player.userId,
    displayName: params.player.displayName,
    avatarUrl: params.player.avatarUrl,
    roleLabel: params.player.roleLabel,
    isRoyalGold: params.player.isRoyalGold,
  };
  if (target === 1) room.xSeat = slot;
  else room.oSeat = slot;
  room.spectators = room.spectators.filter((s) => s.userId !== params.player.userId);

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Ghế vừa có người chọn, vui lòng thử lại.");
  return sanitizeCaroRoom(room, params.player.userId, nowMs);
}

export async function leaveCaroRoom(params: {
  roomId: string;
  userId: string;
  nowMs?: number;
  db?: Db;
}): Promise<{ closed: boolean }> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const col = await caroCollection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") return { closed: true };

  room.spectators = room.spectators.filter((s) => s.userId !== params.userId);
  if (room.status === "waiting") {
    if (room.xSeat.userId === params.userId) room.xSeat = emptySeat(1);
    if (room.oSeat.userId === params.userId) room.oSeat = emptySeat(2);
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
    const isX = room.xSeat.type === "human" && room.xSeat.userId === params.userId;
    const isO = room.oSeat.type === "human" && room.oSeat.userId === params.userId;
    if (isX || isO) {
      room.engine = forfeitCaro(room.engine, isX ? 1 : 2, "resign");
      room.status = "finished";
      const shouldSettle = !room.payoutSettled;
      if (shouldSettle) room.payoutSettled = true;
      const prevVer = room.version;
      room.version += 1;
      const saved = await saveDocOptimistic(col, prevVer, room);
      if (saved && shouldSettle) {
        room.payoutSettled = false;
        await settleFinishedCaroIfNeeded(db, room, nowMs);
        await saveDocOptimistic(col, room.version, room);
      }
    }
  }
  return { closed: false };
}

export async function startCaroMatch(params: {
  roomId: string;
  actorUserId: string;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<CaroRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await caroCollection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") {
    throw new GameStoreError(404, "Phòng Caro không tồn tại.");
  }
  if (room.hostUserId !== params.actorUserId) {
    throw new GameStoreError(403, "Chỉ chủ phòng mới được bắt đầu ván Caro.");
  }
  if (room.status !== "waiting") return sanitizeCaroRoom(room, params.actorUserId, nowMs);

  if (!room.xSeat.occupied && room.autoFillBot) room.xSeat = botSeat(1, room.botDifficulty);
  if (!room.oSeat.occupied && room.autoFillBot) room.oSeat = botSeat(2, room.botDifficulty);
  if (!room.xSeat.occupied || !room.oSeat.occupied) {
    throw new GameStoreError(400, "Cần đủ 2 người chơi (hoặc bật Tự điền Bot AI) để bắt đầu.");
  }

  const pot = await lockEscrowForPlayers({
    db,
    guildId: room.guildId,
    roomId: room.roomId,
    gameTag: "caro",
    humanPlayers: humanPlayersOf(room),
    wager: room.wager,
    nowMs,
  });
  room.escrowLocked = room.wager > 0;
  room.escrowPot = pot;
  room.payoutSettled = false;
  room.payoutSummary = null;
  room.engine = createInitialCaroState(room.blockTwoEnds);
  room.status = "playing";
  room.turnDeadline = nowMs + CARO_TURN_MS;

  if (room.xSeat.type === "bot") {
    const firstIdx = chooseCaroBotMove(
      room.engine.board,
      1,
      room.blockTwoEnds,
      room.botDifficulty,
      rng,
    );
    room.engine = applyCaroMove(room.engine, 1, firstIdx);
    room.turnDeadline = nowMs + CARO_TURN_MS;
  }

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Ván Caro vừa được bắt đầu.");
  return sanitizeCaroRoom(room, params.actorUserId, nowMs);
}

export async function dispatchCaroAction(params: {
  roomId: string;
  actorUserId: string;
  payload: CaroClientAction;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<CaroRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await caroCollection(db);
  const raw = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!raw || raw.status === "cancelled" || !raw.engine) {
    throw new GameStoreError(404, "Không tìm thấy ván Caro đang hoạt động.");
  }

  const room = structuredClone(raw);
  if (!room.engine) {
    throw new GameStoreError(404, "Không tìm thấy ván Caro đang hoạt động.");
  }
  let actorMark: CaroMark | null = null;
  if (room.xSeat.type === "human" && room.xSeat.userId === params.actorUserId) actorMark = 1;
  else if (room.oSeat.type === "human" && room.oSeat.userId === params.actorUserId) actorMark = 2;
  if (!actorMark) {
    throw new GameStoreError(403, "Bạn đang ở chế độ Khán giả nên không thể đánh cờ.");
  }

  if (params.payload.type === "rematch") {
    if (room.engine.status !== "finished") {
      throw new GameStoreError(400, "Ván Caro chưa kết thúc để chơi lại.");
    }
    const prevX = { ...room.xSeat, mark: 2 as CaroMark };
    const prevO = { ...room.oSeat, mark: 1 as CaroMark };
    room.xSeat = prevO;
    room.oSeat = prevX;

    const pot = await lockEscrowForPlayers({
      db,
      guildId: room.guildId,
      roomId: room.roomId,
      gameTag: "caro",
      humanPlayers: humanPlayersOf(room),
      wager: room.wager,
      nowMs,
    });
    room.escrowLocked = room.wager > 0;
    room.escrowPot = pot;
    room.payoutSettled = false;
    room.payoutSummary = null;
    room.engine = createInitialCaroState(room.blockTwoEnds);
    room.status = "playing";
    room.turnDeadline = nowMs + CARO_TURN_MS;
    room.botNextMoveAt = 0;

    if (room.xSeat.type === "bot") {
      const firstIdx = chooseCaroBotMove(
        room.engine.board,
        1,
        room.blockTwoEnds,
        room.botDifficulty,
        rng,
      );
      room.engine = applyCaroMove(room.engine, 1, firstIdx);
    }

    const prevVer = room.version;
    room.version += 1;
    room.updatedAt = nowMs;
    const ok = await saveDocOptimistic(col, prevVer, room);
    if (!ok) throw new GameStoreError(409, "Bàn Caro vừa được khởi động lại.");
    return sanitizeCaroRoom(room, params.actorUserId, nowMs);
  }

  if (params.payload.type === "place") {
    room.engine = applyCaroMove(room.engine, actorMark, params.payload.index);
    room.status = room.engine.status;
    room.turnDeadline = nowMs + CARO_TURN_MS;
    const nextSeat = room.engine.turn === 1 ? room.xSeat : room.oSeat;
    room.botNextMoveAt =
      room.engine.status === "playing" && nextSeat.type === "bot" ? nowMs + BOT_DELAY_MS : 0;
  } else if (params.payload.type === "resign") {
    room.engine = forfeitCaro(room.engine, actorMark, "resign");
    room.status = "finished";
  }

  const shouldSettle = room.engine.status === "finished" && !room.payoutSettled;
  if (shouldSettle) room.payoutSettled = true;

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  room.expiresAt = new Date(nowMs + GAME_ROOM_TTL_MS);
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Lượt đánh vừa thay đổi, đang đồng bộ lại...");

  if (shouldSettle) {
    room.payoutSettled = false;
    await settleFinishedCaroIfNeeded(db, room, nowMs);
    await saveDocOptimistic(col, room.version, room);
  }
  return sanitizeCaroRoom(room, params.actorUserId, nowMs);
}
