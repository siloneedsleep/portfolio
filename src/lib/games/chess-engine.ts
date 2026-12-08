import { Chess, type Color, type Move, type PieceSymbol, type Square } from "chess.js";

export type ChessColor = "w" | "b";
export type PromotionPiece = "q" | "r" | "b" | "n";
export type ChessTimeControlSec = 180 | 300 | 600;

export const CHESS_TIME_CONTROLS: readonly ChessTimeControlSec[] = [180, 300, 600] as const;
export const STARTING_CHESS_ELO = 1200;
export const CHESS_ELO_K = 32;
export const INITIAL_CHESS_FEN =
  "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

export type ChessEndReason =
  | "checkmate"
  | "timeout"
  | "resign"
  | "stalemate"
  | "threefold_repetition"
  | "fifty_move_rule"
  | "insufficient_material"
  | "draw_agreed";

export type ChessMoveRecord = {
  ply: number;
  san: string;
  from: string;
  to: string;
  color: ChessColor;
  promotion?: PromotionPiece;
  captured?: PieceSymbol;
  fenAfter: string;
  playedAt: number;
};

export type ChessLegalTarget = {
  to: string;
  capture: boolean;
  promotion: boolean;
  san: string;
};

export type ChessMaterialSummary = {
  capturedByWhite: PieceSymbol[];
  capturedByBlack: PieceSymbol[];
  whiteAdvantage: number;
};

export type ChessEngineState = {
  fen: string;
  pgn: string;
  turn: ChessColor;
  status: "playing" | "finished";
  winnerColor: ChessColor | null;
  isDraw: boolean;
  endReason: ChessEndReason | null;
  inCheck: boolean;
  checkedKingSquare: string | null;
  lastMove: { from: string; to: string; san: string } | null;
  moves: ChessMoveRecord[];
  whiteTimeMs: number;
  blackTimeMs: number;
  lastClockAt: number;
  drawOfferedBy: ChessColor | null;
};

const PIECE_PAWN_VALUE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_COUNTS: Record<Exclude<PieceSymbol, "k">, number> = {
  q: 1,
  r: 2,
  b: 2,
  n: 2,
  p: 8,
};

const ORDER_DISPLAY: ReadonlyArray<Exclude<PieceSymbol, "k">> = ["q", "r", "b", "n", "p"];

export function calculateEloChange(
  whiteElo: number,
  blackElo: number,
  scoreWhite: 1 | 0.5 | 0,
  kFactor = CHESS_ELO_K,
): {
  whiteBefore: number;
  blackBefore: number;
  whiteAfter: number;
  blackAfter: number;
  whiteDelta: number;
  blackDelta: number;
} {
  const w0 = Math.max(100, Math.round(whiteElo || STARTING_CHESS_ELO));
  const b0 = Math.max(100, Math.round(blackElo || STARTING_CHESS_ELO));
  const expectedW = 1 / (1 + Math.pow(10, (b0 - w0) / 400));
  const deltaW = Math.round(kFactor * (scoreWhite - expectedW));
  const deltaB = -deltaW;
  const whiteAfter = Math.max(100, w0 + deltaW);
  const blackAfter = Math.max(100, b0 + deltaB);
  return {
    whiteBefore: w0,
    blackBefore: b0,
    whiteAfter,
    blackAfter,
    whiteDelta: whiteAfter - w0,
    blackDelta: blackAfter - b0,
  };
}

export function findCheckedKingSquare(chess: Chess): string | null {
  if (!chess.inCheck()) return null;
  const turn: Color = chess.turn();
  const board = chess.board();
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const sq = board[r][c];
      if (sq && sq.type === "k" && sq.color === turn) {
        return sq.square;
      }
    }
  }
  return null;
}

export function computeMaterialSummary(fen: string): ChessMaterialSummary {
  const chess = new Chess(fen);
  const board = chess.board();
  const remaining = {
    w: { q: 0, r: 0, b: 0, n: 0, p: 0 },
    b: { q: 0, r: 0, b: 0, n: 0, p: 0 },
  };
  let whiteMat = 0;
  let blackMat = 0;

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const cell = board[r][c];
      if (!cell || cell.type === "k") continue;
      remaining[cell.color][cell.type] += 1;
      if (cell.color === "w") whiteMat += PIECE_PAWN_VALUE[cell.type];
      else blackMat += PIECE_PAWN_VALUE[cell.type];
    }
  }

  const capturedByWhite: PieceSymbol[] = [];
  const capturedByBlack: PieceSymbol[] = [];
  for (const sym of ORDER_DISPLAY) {
    const missingBlack = Math.max(0, STARTING_COUNTS[sym] - remaining.b[sym]);
    for (let i = 0; i < missingBlack; i += 1) capturedByWhite.push(sym);
    const missingWhite = Math.max(0, STARTING_COUNTS[sym] - remaining.w[sym]);
    for (let i = 0; i < missingWhite; i += 1) capturedByBlack.push(sym);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    whiteAdvantage: whiteMat - blackMat,
  };
}

export function buildLegalMovesMap(fen: string): Record<string, ChessLegalTarget[]> {
  const chess = new Chess(fen);
  const verboseMoves = chess.moves({ verbose: true });
  const map: Record<string, ChessLegalTarget[]> = {};
  const seen = new Set<string>();

  for (const mv of verboseMoves) {
    const dedupeKey = `${mv.from}->${mv.to}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);
    const list = map[mv.from] ?? [];
    list.push({
      to: mv.to,
      capture: mv.isCapture() || mv.isEnPassant(),
      promotion: mv.isPromotion(),
      san: mv.san,
    });
    map[mv.from] = list;
  }
  return map;
}

export function createInitialChessState(
  timeControlSec: ChessTimeControlSec,
  nowMs = Date.now(),
  startingFen = INITIAL_CHESS_FEN,
): ChessEngineState {
  const chess = new Chess(startingFen);
  const initialMs = timeControlSec * 1000;
  return {
    fen: chess.fen(),
    pgn: "",
    turn: chess.turn(),
    status: "playing",
    winnerColor: null,
    isDraw: false,
    endReason: null,
    inCheck: chess.inCheck(),
    checkedKingSquare: findCheckedKingSquare(chess),
    lastMove: null,
    moves: [],
    whiteTimeMs: initialMs,
    blackTimeMs: initialMs,
    lastClockAt: nowMs,
    drawOfferedBy: null,
  };
}

export function syncChessClocks(
  prev: ChessEngineState,
  nowMs = Date.now(),
): ChessEngineState {
  if (prev.status !== "playing") return prev;
  const elapsed = Math.max(0, nowMs - prev.lastClockAt);
  if (elapsed === 0) return prev;

  const state = structuredClone(prev);
  if (state.turn === "w") {
    state.whiteTimeMs = Math.max(0, state.whiteTimeMs - elapsed);
    if (state.whiteTimeMs === 0) {
      state.status = "finished";
      state.winnerColor = "b";
      state.isDraw = false;
      state.endReason = "timeout";
    }
  } else {
    state.blackTimeMs = Math.max(0, state.blackTimeMs - elapsed);
    if (state.blackTimeMs === 0) {
      state.status = "finished";
      state.winnerColor = "w";
      state.isDraw = false;
      state.endReason = "timeout";
    }
  }
  state.lastClockAt = nowMs;
  return state;
}

function evaluateTerminalState(
  chess: Chess,
  moverColor: ChessColor,
): {
  finished: boolean;
  winnerColor: ChessColor | null;
  isDraw: boolean;
  endReason: ChessEndReason | null;
} {
  if (chess.isCheckmate()) {
    return {
      finished: true,
      winnerColor: moverColor,
      isDraw: false,
      endReason: "checkmate",
    };
  }
  if (chess.isStalemate()) {
    return { finished: true, winnerColor: null, isDraw: true, endReason: "stalemate" };
  }
  if (chess.isThreefoldRepetition()) {
    return {
      finished: true,
      winnerColor: null,
      isDraw: true,
      endReason: "threefold_repetition",
    };
  }
  if (chess.isInsufficientMaterial()) {
    return {
      finished: true,
      winnerColor: null,
      isDraw: true,
      endReason: "insufficient_material",
    };
  }
  if (chess.isDrawByFiftyMoves() || chess.isDraw()) {
    return {
      finished: true,
      winnerColor: null,
      isDraw: true,
      endReason: "fifty_move_rule",
    };
  }
  return { finished: false, winnerColor: null, isDraw: false, endReason: null };
}

export function applyChessMove(
  prev: ChessEngineState,
  actorColor: ChessColor,
  input: { from: string; to: string; promotion?: PromotionPiece },
  nowMs = Date.now(),
): ChessEngineState {
  const clocked = syncChessClocks(prev, nowMs);
  if (clocked.status !== "playing") {
    return clocked;
  }
  if (clocked.turn !== actorColor) {
    throw new Error("Chưa đến lượt đi của bạn.");
  }

  const chess = new Chess();
  if (clocked.pgn) {
    chess.loadPgn(clocked.pgn);
  } else {
    chess.load(clocked.fen);
  }

  let executed: Move;
  try {
    executed = chess.move({
      from: input.from as Square,
      to: input.to as Square,
      promotion: input.promotion,
    });
  } catch {
    throw new Error("Nước đi không hợp lệ theo luật Cờ Vua FIDE.");
  }

  const state = structuredClone(clocked);
  state.fen = chess.fen();
  state.pgn = chess.pgn();
  state.turn = chess.turn();
  state.inCheck = chess.inCheck();
  state.checkedKingSquare = findCheckedKingSquare(chess);
  state.lastMove = {
    from: executed.from,
    to: executed.to,
    san: executed.san,
  };
  state.drawOfferedBy = null;
  state.moves.push({
    ply: state.moves.length + 1,
    san: executed.san,
    from: executed.from,
    to: executed.to,
    color: actorColor,
    promotion: executed.promotion as PromotionPiece | undefined,
    captured: executed.captured,
    fenAfter: state.fen,
    playedAt: nowMs,
  });

  const terminal = evaluateTerminalState(chess, actorColor);
  if (terminal.finished) {
    state.status = "finished";
    state.winnerColor = terminal.winnerColor;
    state.isDraw = terminal.isDraw;
    state.endReason = terminal.endReason;
  }
  return state;
}

export function resignChess(
  prev: ChessEngineState,
  actorColor: ChessColor,
  nowMs = Date.now(),
): ChessEngineState {
  const clocked = syncChessClocks(prev, nowMs);
  if (clocked.status !== "playing") return clocked;
  const state = structuredClone(clocked);
  state.status = "finished";
  state.winnerColor = actorColor === "w" ? "b" : "w";
  state.isDraw = false;
  state.endReason = "resign";
  state.drawOfferedBy = null;
  return state;
}

export function offerChessDraw(
  prev: ChessEngineState,
  actorColor: ChessColor,
  nowMs = Date.now(),
): ChessEngineState {
  const clocked = syncChessClocks(prev, nowMs);
  if (clocked.status !== "playing") return clocked;
  const state = structuredClone(clocked);
  state.drawOfferedBy = actorColor;
  return state;
}

export function respondChessDraw(
  prev: ChessEngineState,
  actorColor: ChessColor,
  accept: boolean,
  nowMs = Date.now(),
): ChessEngineState {
  const clocked = syncChessClocks(prev, nowMs);
  if (clocked.status !== "playing") return clocked;
  if (!clocked.drawOfferedBy || clocked.drawOfferedBy === actorColor) {
    throw new Error("Hiện không có lời cầu hòa nào chờ bạn phản hồi.");
  }
  const state = structuredClone(clocked);
  state.drawOfferedBy = null;
  if (accept) {
    state.status = "finished";
    state.winnerColor = null;
    state.isDraw = true;
    state.endReason = "draw_agreed";
  }
  return state;
}

export function endReasonLabelVi(reason: ChessEndReason | null): string {
  switch (reason) {
    case "checkmate":
      return "Chiếu bí (Checkmate)";
    case "timeout":
      return "Hết giờ (Timeout)";
    case "resign":
      return "Đầu hàng";
    case "stalemate":
      return "Hòa cờ — Hết nước đi hợp lệ (Stalemate)";
    case "threefold_repetition":
      return "Hòa cờ — Lặp lại thế cờ 3 lần";
    case "fifty_move_rule":
      return "Hòa cờ — Luật 50 nước đi";
    case "insufficient_material":
      return "Hòa cờ — Không đủ lực lượng chiếu bí";
    case "draw_agreed":
      return "Hòa cờ theo thỏa thuận";
    default:
      return "Đang thi đấu";
  }
}
