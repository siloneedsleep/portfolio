import type { Collection, Db, Document } from "mongodb";
import {
  asNonNegInt,
  asSignedInt,
  moonysDb,
  resolveActiveGuildId,
  snowflakeToLong,
} from "../moonys-db.ts";
import { chooseChessBotMove } from "./chess-ai.ts";
import {
  applyChessMove,
  buildLegalMovesMap,
  calculateEloChange,
  computeMaterialSummary,
  createInitialChessState,
  endReasonLabelVi,
  offerChessDraw,
  resignChess,
  respondChessDraw,
  STARTING_CHESS_ELO,
  syncChessClocks,
  type ChessColor,
  type ChessEngineState,
  type ChessLegalTarget,
  type ChessMaterialSummary,
  type ChessTimeControlSec,
  type PromotionPiece,
} from "./chess-engine.ts";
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

export type ChessSeatSlot = {
  color: ChessColor;
  occupied: boolean;
  type: "human" | "bot" | "empty";
  userId: string | null;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
  botDifficulty?: BotDifficulty;
  elo: number;
};

export type ChessEloSummary = {
  rated: boolean;
  whiteBefore: number;
  whiteAfter: number;
  whiteDelta: number;
  blackBefore: number;
  blackAfter: number;
  blackDelta: number;
};

export type ChessRoomDoc = {
  _id: string;
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  timeControlSec: ChessTimeControlSec;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBot: boolean;
  isPrivate: boolean;
  discordChannelId?: string | null;
  status: "waiting" | "playing" | "finished" | "cancelled";
  version: number;
  whiteSeat: ChessSeatSlot;
  blackSeat: ChessSeatSlot;
  spectators: Array<{ userId: string; displayName: string; avatarUrl: string }>;
  engine: ChessEngineState | null;
  botNextMoveAt: number;
  escrowLocked: boolean;
  escrowPot: number;
  payoutSettled: boolean;
  payoutSummary: SharedPayoutSummary | null;
  eloSummary: ChessEloSummary | null;
  createdAt: number;
  updatedAt: number;
  expiresAt: Date;
};

export type ChessRoomSummary = {
  roomId: string;
  hostUserId: string;
  hostName: string;
  timeControlSec: ChessTimeControlSec;
  wager: number;
  botDifficulty: BotDifficulty;
  seatedCount: number;
  spectatorCount: number;
  discordChannelId: string | null;
  status: ChessRoomDoc["status"];
  updatedAt: number;
};

export type ChessRoomView = {
  roomId: string;
  guildId: string;
  hostUserId: string;
  hostName: string;
  timeControlSec: ChessTimeControlSec;
  wager: number;
  botDifficulty: BotDifficulty;
  autoFillBot: boolean;
  isPrivate: boolean;
  discordChannelId: string | null;
  status: ChessRoomDoc["status"];
  version: number;
  viewerUserId: string;
  viewerColor: ChessColor | null;
  isSpectator: boolean;
  whiteSeat: ChessSeatSlot;
  blackSeat: ChessSeatSlot;
  spectatorCount: number;
  serverNow: number;
  escrowPot: number;
  payoutSummary: SharedPayoutSummary | null;
  eloSummary: ChessEloSummary | null;
  game: {
    fen: string;
    turn: ChessColor;
    status: "playing" | "finished";
    winnerColor: ChessColor | null;
    isDraw: boolean;
    endReason: ChessEngineState["endReason"];
    endReasonVi: string;
    inCheck: boolean;
    checkedKingSquare: string | null;
    lastMove: ChessEngineState["lastMove"];
    moves: ChessEngineState["moves"];
    whiteTimeMs: number;
    blackTimeMs: number;
    drawOfferedBy: ChessColor | null;
    legalMoves: Record<string, ChessLegalTarget[]>;
    material: ChessMaterialSummary;
  } | null;
};

export type ChessClientAction =
  | { type: "move"; from: string; to: string; promotion?: PromotionPiece }
  | { type: "resign" }
  | { type: "offer_draw" }
  | { type: "respond_draw"; accept: boolean }
  | { type: "rematch" };

const BOT_DELAY_MS = 450;

async function chessCollection(db: Db): Promise<Collection<ChessRoomDoc>> {
  const col = db.collection<ChessRoomDoc>("miniapp_chess_rooms");
  await ensureRoomTtlIndex(col, "miniapp_chess_rooms");
  return col;
}

function emptySeat(color: ChessColor): ChessSeatSlot {
  return {
    color,
    occupied: false,
    type: "empty",
    userId: null,
    displayName: color === "w" ? "Ghế Quân Trắng" : "Ghế Quân Đen",
    avatarUrl: `https://cdn.discordapp.com/embed/avatars/${color === "w" ? 0 : 3}.png`,
    elo: STARTING_CHESS_ELO,
  };
}

function botSeat(color: ChessColor, difficulty: BotDifficulty): ChessSeatSlot {
  const meta = BOT_OPPONENTS[difficulty];
  const botElo = difficulty === "hard" ? 1550 : difficulty === "normal" ? 1250 : 950;
  return {
    color,
    occupied: true,
    type: "bot",
    userId: meta.id,
    displayName: meta.displayName,
    avatarUrl: meta.avatarUrl,
    botDifficulty: difficulty,
    elo: botElo,
  };
}

async function readUserChessElo(db: Db, guildId: string, userId: string): Promise<number> {
  const doc = await db
    .collection<{ _id: string } & Document>("user_game_stats")
    .findOne({ _id: `${guildId}:${userId}` });
  const raw = asSignedInt(doc?.chess_elo, 0);
  return raw > 0 ? raw : STARTING_CHESS_ELO;
}

function humanPlayersOf(room: ChessRoomDoc): Array<{ userId: string; displayName: string; color: ChessColor }> {
  const list: Array<{ userId: string; displayName: string; color: ChessColor }> = [];
  if (room.whiteSeat.occupied && room.whiteSeat.type === "human" && room.whiteSeat.userId) {
    list.push({ userId: room.whiteSeat.userId, displayName: room.whiteSeat.displayName, color: "w" });
  }
  if (room.blackSeat.occupied && room.blackSeat.type === "human" && room.blackSeat.userId) {
    list.push({ userId: room.blackSeat.userId, displayName: room.blackSeat.displayName, color: "b" });
  }
  return list;
}

async function settleFinishedChessIfNeeded(
  db: Db,
  room: ChessRoomDoc,
  nowMs: number,
): Promise<void> {
  if (room.payoutSettled || !room.engine || room.engine.status !== "finished") return;
  room.payoutSettled = true;
  const engine = room.engine;
  const humans = humanPlayersOf(room);
  const isPvp = humans.length === 2;
  const winnerSeat =
    engine.winnerColor === "w"
      ? room.whiteSeat
      : engine.winnerColor === "b"
        ? room.blackSeat
        : null;
  const winnerUserId =
    winnerSeat && winnerSeat.type === "human" ? winnerSeat.userId : null;

  room.payoutSummary = await settleMatchEscrow({
    db,
    guildId: room.guildId,
    roomId: room.roomId,
    gameTag: "chess",
    wager: room.wager,
    escrowLocked: room.escrowLocked,
    escrowPot: room.escrowPot,
    soloDifficulty: room.botDifficulty,
    humanPlayers: humans,
    isDraw: engine.isDraw,
    winnerUserId,
    winnerDisplayName: winnerSeat?.displayName,
    nowMs,
  });

  const statsCol = db.collection<{ _id: string } & Document>("user_game_stats");
  const guildLong = snowflakeToLong(room.guildId);

  const whiteEloBefore =
    room.whiteSeat.type === "human" && room.whiteSeat.userId
      ? await readUserChessElo(db, room.guildId, room.whiteSeat.userId)
      : room.whiteSeat.elo;
  const blackEloBefore =
    room.blackSeat.type === "human" && room.blackSeat.userId
      ? await readUserChessElo(db, room.guildId, room.blackSeat.userId)
      : room.blackSeat.elo;

  const scoreWhite: 1 | 0.5 | 0 = engine.isDraw
    ? 0.5
    : engine.winnerColor === "w"
      ? 1
      : 0;

  if (isPvp) {
    const eloCalc = calculateEloChange(whiteEloBefore, blackEloBefore, scoreWhite);
    room.eloSummary = {
      rated: true,
      ...eloCalc,
    };
    room.whiteSeat.elo = eloCalc.whiteAfter;
    room.blackSeat.elo = eloCalc.blackAfter;
  } else {
    room.eloSummary = {
      rated: false,
      whiteBefore: whiteEloBefore,
      blackBefore: blackEloBefore,
      whiteAfter: whiteEloBefore,
      blackAfter: blackEloBefore,
      whiteDelta: 0,
      blackDelta: 0,
    };
  }

  for (const h of humans) {
    if (!/^[1-9]\d{16,19}$/.test(h.userId)) continue;
    const statId = `${room.guildId}:${h.userId}`;
    const existing = await statsCol.findOne({ _id: statId });
    const prevElo = asSignedInt(existing?.chess_elo, 0) || STARTING_CHESS_ELO;
    const nextElo = isPvp
      ? h.color === "w"
        ? room.eloSummary.whiteAfter
        : room.eloSummary.blackAfter
      : prevElo;
    const won = !engine.isDraw && engine.winnerColor === h.color;
    const lost = !engine.isDraw && engine.winnerColor !== null && engine.winnerColor !== h.color;
    const drew = engine.isDraw;

    await statsCol.replaceOne(
      { _id: statId },
      {
        ...(existing ?? {}),
        guild_id: guildLong,
        user_id: snowflakeToLong(h.userId),
        guildIdStr: room.guildId,
        userIdStr: h.userId,
        chess_elo: nextElo,
        chess_games: asNonNegInt(existing?.chess_games, 0) + 1,
        chess_wins: asNonNegInt(existing?.chess_wins, 0) + (won ? 1 : 0),
        chess_losses: asNonNegInt(existing?.chess_losses, 0) + (lost ? 1 : 0),
        chess_draws: asNonNegInt(existing?.chess_draws, 0) + (drew ? 1 : 0),
        updated_at: new Date(nowMs),
      },
      { upsert: true },
    );
  }
}

export function sanitizeChessRoom(
  room: ChessRoomDoc,
  viewerUserId: string,
  nowMs = Date.now(),
): ChessRoomView {
  let viewerColor: ChessColor | null = null;
  if (room.whiteSeat.type === "human" && room.whiteSeat.userId === viewerUserId) {
    viewerColor = "w";
  } else if (room.blackSeat.type === "human" && room.blackSeat.userId === viewerUserId) {
    viewerColor = "b";
  }
  const isSpectator = viewerColor === null;

  if (!room.engine) {
    return {
      roomId: room.roomId,
      guildId: room.guildId,
      hostUserId: room.hostUserId,
      hostName: room.hostName,
      timeControlSec: room.timeControlSec,
      wager: room.wager,
      botDifficulty: room.botDifficulty,
      autoFillBot: room.autoFillBot,
      isPrivate: room.isPrivate,
      discordChannelId: room.discordChannelId ?? null,
      status: room.status,
      version: room.version,
      viewerUserId,
      viewerColor,
      isSpectator,
      whiteSeat: room.whiteSeat,
      blackSeat: room.blackSeat,
      spectatorCount: room.spectators.length,
      serverNow: nowMs,
      escrowPot: room.escrowPot,
      payoutSummary: room.payoutSummary,
      eloSummary: room.eloSummary,
      game: null,
    };
  }

  const preview = syncChessClocks(room.engine, nowMs);
  const canMove =
    preview.status === "playing" && viewerColor !== null && preview.turn === viewerColor;

  return {
    roomId: room.roomId,
    guildId: room.guildId,
    hostUserId: room.hostUserId,
    hostName: room.hostName,
    timeControlSec: room.timeControlSec,
    wager: room.wager,
    botDifficulty: room.botDifficulty,
    autoFillBot: room.autoFillBot,
    isPrivate: room.isPrivate,
    discordChannelId: room.discordChannelId ?? null,
    status: preview.status === "finished" ? "finished" : room.status,
    version: room.version,
    viewerUserId,
    viewerColor,
    isSpectator,
    whiteSeat: room.whiteSeat,
    blackSeat: room.blackSeat,
    spectatorCount: room.spectators.length,
    serverNow: nowMs,
    escrowPot: room.escrowPot,
    payoutSummary: room.payoutSummary,
    eloSummary: room.eloSummary,
    game: {
      fen: preview.fen,
      turn: preview.turn,
      status: preview.status,
      winnerColor: preview.winnerColor,
      isDraw: preview.isDraw,
      endReason: preview.endReason,
      endReasonVi: endReasonLabelVi(preview.endReason),
      inCheck: preview.inCheck,
      checkedKingSquare: preview.checkedKingSquare,
      lastMove: preview.lastMove,
      moves: preview.moves,
      whiteTimeMs: preview.whiteTimeMs,
      blackTimeMs: preview.blackTimeMs,
      drawOfferedBy: preview.drawOfferedBy,
      legalMoves: canMove ? buildLegalMovesMap(preview.fen) : {},
      material: computeMaterialSummary(preview.fen),
    },
  };
}

export async function advanceChessClockAndBot(params: {
  room: ChessRoomDoc;
  db: Db;
  nowMs: number;
  rng: () => number;
}): Promise<ChessRoomDoc> {
  const { db, nowMs, rng } = params;
  const col = await chessCollection(db);
  const current = structuredClone(params.room);
  if (!current.engine || current.status !== "playing") return current;

  let dirty = false;
  const synced = syncChessClocks(current.engine, nowMs);
  if (synced.status === "finished" && current.engine.status !== "finished") {
    current.engine = synced;
    current.status = "finished";
    dirty = true;
  }

  if (current.engine.status === "playing") {
    const activeSeat = current.engine.turn === "w" ? current.whiteSeat : current.blackSeat;
    if (activeSeat.type === "bot" && nowMs >= current.botNextMoveAt) {
      const botChoice = chooseChessBotMove(
        current.engine.fen,
        activeSeat.botDifficulty ?? current.botDifficulty,
        rng,
      );
      if (botChoice) {
        current.engine = applyChessMove(current.engine, activeSeat.color, botChoice, nowMs);
        current.status = current.engine.status;
        current.botNextMoveAt = 0;
        dirty = true;
      }
    }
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
      await settleFinishedChessIfNeeded(db, current, nowMs);
      await saveDocOptimistic(col, current.version, current);
    }
  }
  return current;
}

export async function countActiveChessRooms(dbArg?: Db): Promise<number> {
  const db = dbArg ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(null, db);
  const col = await chessCollection(db);
  return col.countDocuments({
    guildId,
    status: { $in: ["waiting", "playing"] },
  });
}

export async function listChessRooms(params: {
  viewerUserId: string;
  guildId?: string | null;
  channelId?: string | null;
  db?: Db;
}): Promise<{
  openCount: number;
  myActiveRoomId: string | null;
  rooms: ChessRoomSummary[];
}> {
  const db = params.db ?? (await moonysDb());
  const guildId = await resolveActiveGuildId(params.guildId, db);
  const col = await chessCollection(db);
  const docs = await col.find({ guildId }).sort({ updatedAt: -1 }).limit(40).toArray();

  let myActiveRoomId: string | null = null;
  const rooms: ChessRoomSummary[] = [];
  const targetChannel = normalizeDiscordChannelId(params.channelId);

  for (const d of docs) {
    if (d.status === "cancelled") continue;
    const isMyRoom =
      (d.status === "waiting" || d.status === "playing") &&
      ((d.whiteSeat.type === "human" && d.whiteSeat.userId === params.viewerUserId) ||
        (d.blackSeat.type === "human" && d.blackSeat.userId === params.viewerUserId));
    if (isMyRoom && !myActiveRoomId) myActiveRoomId = d.roomId;

    const sameVoice = Boolean(targetChannel && d.discordChannelId === targetChannel);
    if (d.isPrivate && !isMyRoom && !(sameVoice && d.status === "waiting")) continue;
    if (d.status !== "waiting" && d.status !== "playing") continue;

    const seatedCount = (d.whiteSeat.occupied ? 1 : 0) + (d.blackSeat.occupied ? 1 : 0);
    rooms.push({
      roomId: d.roomId,
      hostUserId: d.hostUserId,
      hostName: d.hostName,
      timeControlSec: d.timeControlSec,
      wager: d.wager,
      botDifficulty: d.botDifficulty,
      seatedCount,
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

export async function createChessRoom(params: {
  host: PlayerIdentity;
  timeControlSec: ChessTimeControlSec;
  wager: number;
  botDifficulty: BotDifficulty;
  isPrivate: boolean;
  autoFillBot: boolean;
  quickSolo?: boolean;
  preferredColor?: "w" | "b" | "random";
  discordChannelId?: string | null;
  guildId?: string | null;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<ChessRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const guildId = await resolveActiveGuildId(params.guildId, db);

  await assertGameWagerEligible({
    db,
    guildId,
    userId: params.host.userId,
    wager: params.wager,
    soloVsAi: Boolean(params.quickSolo),
    gameLabelVi: "Cờ Vua",
  });

  const col = await chessCollection(db);
  let roomId = generateGameRoomCode();
  for (let i = 0; i < 6; i += 1) {
    const clash = await col.findOne({ _id: roomId });
    if (!clash) break;
    roomId = generateGameRoomCode();
  }

  const hostElo = await readUserChessElo(db, guildId, params.host.userId);
  const hostColor: ChessColor =
    params.preferredColor === "b"
      ? "b"
      : params.preferredColor === "random" && rng() >= 0.5
        ? "b"
        : "w";

  const hostSlot: ChessSeatSlot = {
    color: hostColor,
    occupied: true,
    type: "human",
    userId: params.host.userId,
    displayName: params.host.displayName,
    avatarUrl: params.host.avatarUrl,
    roleLabel: params.host.roleLabel,
    isRoyalGold: params.host.isRoyalGold,
    elo: hostElo,
  };

  const doc: ChessRoomDoc = {
    _id: roomId,
    roomId,
    guildId,
    hostUserId: params.host.userId,
    hostName: params.host.displayName,
    timeControlSec: params.timeControlSec,
    wager: params.wager,
    botDifficulty: params.botDifficulty,
    autoFillBot: params.quickSolo ? true : params.autoFillBot,
    isPrivate: params.quickSolo ? true : params.isPrivate,
    discordChannelId: params.quickSolo ? null : normalizeDiscordChannelId(params.discordChannelId),
    status: "waiting",
    version: 1,
    whiteSeat: hostColor === "w" ? hostSlot : emptySeat("w"),
    blackSeat: hostColor === "b" ? hostSlot : emptySeat("b"),
    spectators: [],
    engine: null,
    botNextMoveAt: 0,
    escrowLocked: false,
    escrowPot: 0,
    payoutSettled: false,
    payoutSummary: null,
    eloSummary: null,
    createdAt: nowMs,
    updatedAt: nowMs,
    expiresAt: new Date(nowMs + GAME_ROOM_TTL_MS),
  };

  if (params.quickSolo) {
    if (!doc.whiteSeat.occupied) doc.whiteSeat = botSeat("w", doc.botDifficulty);
    if (!doc.blackSeat.occupied) doc.blackSeat = botSeat("b", doc.botDifficulty);
    const pot = await lockEscrowForPlayers({
      db,
      guildId,
      roomId,
      gameTag: "chess",
      humanPlayers: humanPlayersOf(doc),
      wager: doc.wager,
      nowMs,
    });
    doc.escrowLocked = doc.wager > 0;
    doc.escrowPot = pot;
    doc.engine = createInitialChessState(doc.timeControlSec, nowMs);
    doc.status = "playing";
    if (doc.whiteSeat.type === "bot") {
      const opening = chooseChessBotMove(doc.engine.fen, doc.botDifficulty, rng);
      if (opening) {
        doc.engine = applyChessMove(doc.engine, "w", opening, nowMs);
      }
    }
  }

  const { _id, ...withoutId } = doc;
  await col.replaceOne({ _id }, withoutId as ChessRoomDoc, { upsert: true });
  return sanitizeChessRoom(doc, params.host.userId, nowMs);
}

export async function getChessRoomState(params: {
  roomId: string;
  viewerUserId: string;
  sinceVersion?: number;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<
  | { unchanged: true; version: number; serverNow: number }
  | { unchanged: false; room: ChessRoomView }
> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await chessCollection(db);
  const found = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!found || found.status === "cancelled") {
    throw new GameStoreError(404, "Không tìm thấy phòng Cờ Vua hoặc phòng đã đóng.");
  }

  const advanced = await advanceChessClockAndBot({ room: found, db, nowMs, rng });
  if (params.sinceVersion !== undefined && params.sinceVersion === advanced.version) {
    return { unchanged: true, version: advanced.version, serverNow: nowMs };
  }
  return {
    unchanged: false,
    room: sanitizeChessRoom(advanced, params.viewerUserId, nowMs),
  };
}

export async function joinChessRoom(params: {
  roomId: string;
  player: PlayerIdentity;
  preferredColor?: ChessColor;
  asSpectator?: boolean;
  nowMs?: number;
  db?: Db;
}): Promise<ChessRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const col = await chessCollection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") {
    throw new GameStoreError(404, "Mã phòng Cờ Vua không tồn tại hoặc đã đóng.");
  }

  const alreadyWhite = room.whiteSeat.type === "human" && room.whiteSeat.userId === params.player.userId;
  const alreadyBlack = room.blackSeat.type === "human" && room.blackSeat.userId === params.player.userId;

  if (room.status !== "waiting" || params.asSpectator) {
    if (!alreadyWhite && !alreadyBlack) {
      if (!room.spectators.some((s) => s.userId === params.player.userId)) {
        room.spectators.push({
          userId: params.player.userId,
          displayName: params.player.displayName,
          avatarUrl: params.player.avatarUrl,
        });
        const prevVer = room.version;
        room.version += 1;
        room.updatedAt = nowMs;
        await saveDocOptimistic(col, prevVer, room);
      }
    }
    return sanitizeChessRoom(room, params.player.userId, nowMs);
  }

  // Seat swap inside waiting room
  if (alreadyWhite || alreadyBlack) {
    if (params.preferredColor === "b" && alreadyWhite && !room.blackSeat.occupied) {
      room.blackSeat = { ...room.whiteSeat, color: "b" };
      room.whiteSeat = emptySeat("w");
      const prevVer = room.version;
      room.version += 1;
      room.updatedAt = nowMs;
      await saveDocOptimistic(col, prevVer, room);
    } else if (params.preferredColor === "w" && alreadyBlack && !room.whiteSeat.occupied) {
      room.whiteSeat = { ...room.blackSeat, color: "w" };
      room.blackSeat = emptySeat("b");
      const prevVer = room.version;
      room.version += 1;
      room.updatedAt = nowMs;
      await saveDocOptimistic(col, prevVer, room);
    }
    return sanitizeChessRoom(room, params.player.userId, nowMs);
  }

  await assertGameWagerEligible({
    db,
    guildId: room.guildId,
    userId: params.player.userId,
    wager: room.wager,
    gameLabelVi: "Cờ Vua",
  });

  let targetColor: ChessColor | null = null;
  if (params.preferredColor === "w" && !room.whiteSeat.occupied) targetColor = "w";
  else if (params.preferredColor === "b" && !room.blackSeat.occupied) targetColor = "b";
  else if (!room.whiteSeat.occupied) targetColor = "w";
  else if (!room.blackSeat.occupied) targetColor = "b";

  if (!targetColor) {
    throw new GameStoreError(400, "Bàn Cờ Vua đã đủ 2 kỳ thủ. Bạn có thể vào Xem trực tiếp.");
  }

  const elo = await readUserChessElo(db, room.guildId, params.player.userId);
  const slot: ChessSeatSlot = {
    color: targetColor,
    occupied: true,
    type: "human",
    userId: params.player.userId,
    displayName: params.player.displayName,
    avatarUrl: params.player.avatarUrl,
    roleLabel: params.player.roleLabel,
    isRoyalGold: params.player.isRoyalGold,
    elo,
  };
  if (targetColor === "w") room.whiteSeat = slot;
  else room.blackSeat = slot;
  room.spectators = room.spectators.filter((s) => s.userId !== params.player.userId);

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  room.expiresAt = new Date(nowMs + GAME_ROOM_TTL_MS);
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Ghế vừa có kỳ thủ khác chọn, vui lòng thử lại.");

  return sanitizeChessRoom(room, params.player.userId, nowMs);
}

export async function leaveChessRoom(params: {
  roomId: string;
  userId: string;
  nowMs?: number;
  db?: Db;
}): Promise<{ closed: boolean }> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const col = await chessCollection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") return { closed: true };

  room.spectators = room.spectators.filter((s) => s.userId !== params.userId);
  if (room.status === "waiting") {
    if (room.whiteSeat.userId === params.userId) room.whiteSeat = emptySeat("w");
    if (room.blackSeat.userId === params.userId) room.blackSeat = emptySeat("b");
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
    const isW = room.whiteSeat.type === "human" && room.whiteSeat.userId === params.userId;
    const isB = room.blackSeat.type === "human" && room.blackSeat.userId === params.userId;
    if (isW || isB) {
      room.engine = resignChess(room.engine, isW ? "w" : "b", nowMs);
      room.status = "finished";
      const shouldSettle = !room.payoutSettled;
      if (shouldSettle) room.payoutSettled = true;
      const prevVer = room.version;
      room.version += 1;
      const saved = await saveDocOptimistic(col, prevVer, room);
      if (saved && shouldSettle) {
        room.payoutSettled = false;
        await settleFinishedChessIfNeeded(db, room, nowMs);
        await saveDocOptimistic(col, room.version, room);
      }
    }
  }
  return { closed: false };
}

export async function startChessMatch(params: {
  roomId: string;
  actorUserId: string;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<ChessRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await chessCollection(db);
  const room = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!room || room.status === "cancelled") {
    throw new GameStoreError(404, "Phòng Cờ Vua không tồn tại.");
  }
  if (room.hostUserId !== params.actorUserId) {
    throw new GameStoreError(403, "Chỉ chủ phòng mới được bắt đầu ván cờ.");
  }
  if (room.status !== "waiting") {
    return sanitizeChessRoom(room, params.actorUserId, nowMs);
  }

  if (!room.whiteSeat.occupied && room.autoFillBot) {
    room.whiteSeat = botSeat("w", room.botDifficulty);
  }
  if (!room.blackSeat.occupied && room.autoFillBot) {
    room.blackSeat = botSeat("b", room.botDifficulty);
  }
  if (!room.whiteSeat.occupied || !room.blackSeat.occupied) {
    throw new GameStoreError(400, "Cần đủ 2 kỳ thủ (hoặc bật Tự điền Bot AI) để bắt đầu.");
  }

  const pot = await lockEscrowForPlayers({
    db,
    guildId: room.guildId,
    roomId: room.roomId,
    gameTag: "chess",
    humanPlayers: humanPlayersOf(room),
    wager: room.wager,
    nowMs,
  });
  room.escrowLocked = room.wager > 0;
  room.escrowPot = pot;
  room.payoutSettled = false;
  room.payoutSummary = null;
  room.eloSummary = null;
  room.engine = createInitialChessState(room.timeControlSec, nowMs);
  room.status = "playing";
  if (room.whiteSeat.type === "bot") {
    const opening = chooseChessBotMove(room.engine.fen, room.botDifficulty, rng);
    if (opening) {
      room.engine = applyChessMove(room.engine, "w", opening, nowMs);
    }
  }

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) throw new GameStoreError(409, "Ván cờ vừa được bắt đầu.");

  return sanitizeChessRoom(room, params.actorUserId, nowMs);
}

export async function dispatchChessAction(params: {
  roomId: string;
  actorUserId: string;
  payload: ChessClientAction;
  nowMs?: number;
  rng?: () => number;
  db?: Db;
}): Promise<ChessRoomView> {
  const db = params.db ?? (await moonysDb());
  const nowMs = params.nowMs ?? Date.now();
  const rng = params.rng ?? Math.random;
  const col = await chessCollection(db);
  const rawRoom = await col.findOne({ _id: params.roomId.trim().toUpperCase() });
  if (!rawRoom || rawRoom.status === "cancelled" || !rawRoom.engine) {
    throw new GameStoreError(404, "Không tìm thấy ván Cờ Vua đang hoạt động.");
  }

  const room = structuredClone(rawRoom);
  if (!room.engine) {
    throw new GameStoreError(404, "Không tìm thấy ván Cờ Vua đang hoạt động.");
  }
  let actorColor: ChessColor | null = null;
  if (room.whiteSeat.type === "human" && room.whiteSeat.userId === params.actorUserId) {
    actorColor = "w";
  } else if (room.blackSeat.type === "human" && room.blackSeat.userId === params.actorUserId) {
    actorColor = "b";
  }
  if (!actorColor) {
    throw new GameStoreError(403, "Bạn đang ở chế độ Khán giả nên không thể đi cờ.");
  }

  if (params.payload.type === "rematch") {
    if (room.engine.status !== "finished") {
      throw new GameStoreError(400, "Ván cờ chưa kết thúc để tái đấu.");
    }
    // Swap colors on rematch for fairness!
    const prevWhite = { ...room.whiteSeat, color: "b" as ChessColor };
    const prevBlack = { ...room.blackSeat, color: "w" as ChessColor };
    room.whiteSeat = prevBlack;
    room.blackSeat = prevWhite;

    const pot = await lockEscrowForPlayers({
      db,
      guildId: room.guildId,
      roomId: room.roomId,
      gameTag: "chess",
      humanPlayers: humanPlayersOf(room),
      wager: room.wager,
      nowMs,
    });
    room.escrowLocked = room.wager > 0;
    room.escrowPot = pot;
    room.payoutSettled = false;
    room.payoutSummary = null;
    room.eloSummary = null;
    room.engine = createInitialChessState(room.timeControlSec, nowMs);
    room.status = "playing";
    room.botNextMoveAt = 0;
    if (room.whiteSeat.type === "bot") {
      const opening = chooseChessBotMove(room.engine.fen, room.botDifficulty, rng);
      if (opening) {
        room.engine = applyChessMove(room.engine, "w", opening, nowMs);
      }
    }
    const prevVer = room.version;
    room.version += 1;
    room.updatedAt = nowMs;
    const ok = await saveDocOptimistic(col, prevVer, room);
    if (!ok) throw new GameStoreError(409, "Bàn cờ vừa được khởi động lại.");
    return sanitizeChessRoom(room, params.actorUserId, nowMs);
  }

  if (params.payload.type === "move") {
    room.engine = applyChessMove(room.engine, actorColor, params.payload, nowMs);
    room.status = room.engine.status;
    const nextSeat = room.engine.turn === "w" ? room.whiteSeat : room.blackSeat;
    room.botNextMoveAt =
      room.engine.status === "playing" && nextSeat.type === "bot" ? nowMs + BOT_DELAY_MS : 0;
  } else if (params.payload.type === "resign") {
    room.engine = resignChess(room.engine, actorColor, nowMs);
    room.status = room.engine.status;
  } else if (params.payload.type === "offer_draw") {
    const oppSeat = actorColor === "w" ? room.blackSeat : room.whiteSeat;
    if (oppSeat.type === "bot") {
      throw new GameStoreError(400, "Bot AI luôn chiến đấu tới cùng, không nhận cầu hòa!");
    }
    room.engine = offerChessDraw(room.engine, actorColor, nowMs);
  } else if (params.payload.type === "respond_draw") {
    room.engine = respondChessDraw(room.engine, actorColor, params.payload.accept, nowMs);
    room.status = room.engine.status;
  }

  const shouldSettle = room.engine.status === "finished" && !room.payoutSettled;
  if (shouldSettle) room.payoutSettled = true;

  const prevVer = room.version;
  room.version += 1;
  room.updatedAt = nowMs;
  room.expiresAt = new Date(nowMs + GAME_ROOM_TTL_MS);
  const ok = await saveDocOptimistic(col, prevVer, room);
  if (!ok) {
    throw new GameStoreError(409, "Trạng thái bàn cờ vừa thay đổi, đang đồng bộ lại...");
  }

  if (shouldSettle) {
    room.payoutSettled = false;
    await settleFinishedChessIfNeeded(db, room, nowMs);
    await saveDocOptimistic(col, room.version, room);
  }

  return sanitizeChessRoom(room, params.actorUserId, nowMs);
}
