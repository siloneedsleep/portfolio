import type { BotDifficulty } from "./uno-engine.ts";

export const C4_COLS = 7;
export const C4_ROWS = 6;
export const C4_CELLS = C4_COLS * C4_ROWS;
export const C4_TURN_MS = 20_000;

export type Connect4Disc = 1 | 2; // 1 = Red (#F43F5E), 2 = Gold (#FACC15)
export type Connect4Cell = 0 | Connect4Disc;
export type Connect4EndReason = "four_in_row" | "board_full" | "timeout" | "resign";

export type Connect4EngineState = {
  board: Connect4Cell[];
  turn: Connect4Disc;
  status: "playing" | "finished";
  winnerDisc: Connect4Disc | null;
  isDraw: boolean;
  endReason: Connect4EndReason | null;
  winLine: number[] | null;
  lastMove: { row: number; col: number; index: number } | null;
  movesCount: number;
};

const CENTER_COL_ORDER = [3, 2, 4, 1, 5, 0, 6] as const;
const AXES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function c4Index(r: number, c: number): number {
  return r * C4_COLS + c;
}

export function c4InBounds(r: number, c: number): boolean {
  return r >= 0 && r < C4_ROWS && c >= 0 && c < C4_COLS;
}

export function createInitialConnect4State(): Connect4EngineState {
  return {
    board: new Array<Connect4Cell>(C4_CELLS).fill(0),
    turn: 1,
    status: "playing",
    winnerDisc: null,
    isDraw: false,
    endReason: null,
    winLine: null,
    lastMove: null,
    movesCount: 0,
  };
}

export function findDropRow(board: readonly Connect4Cell[], col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= C4_COLS) return -1;
  for (let r = C4_ROWS - 1; r >= 0; r -= 1) {
    if (board[c4Index(r, col)] === 0) return r;
  }
  return -1;
}

export function getLegalConnect4Cols(board: readonly Connect4Cell[]): number[] {
  const cols: number[] = [];
  for (const c of CENTER_COL_ORDER) {
    if (board[c4Index(0, c)] === 0) cols.push(c);
  }
  return cols;
}

export function checkConnect4WinAt(
  board: readonly Connect4Cell[],
  row: number,
  col: number,
  disc: Connect4Disc,
): number[] | null {
  if (board[c4Index(row, col)] !== disc) return null;

  for (const [dr, dc] of AXES) {
    const backward: number[] = [];
    let br = row - dr;
    let bc = col - dc;
    while (c4InBounds(br, bc) && board[c4Index(br, bc)] === disc) {
      backward.push(c4Index(br, bc));
      br -= dr;
      bc -= dc;
    }
    backward.reverse();

    const forward: number[] = [];
    let fr = row + dr;
    let fc = col + dc;
    while (c4InBounds(fr, fc) && board[c4Index(fr, fc)] === disc) {
      forward.push(c4Index(fr, fc));
      fr += dr;
      fc += dc;
    }

    const line = [...backward, c4Index(row, col), ...forward];
    if (line.length >= 4) {
      return line.slice(0, 4);
    }
  }
  return null;
}

export function applyConnect4Drop(
  prev: Connect4EngineState,
  actorDisc: Connect4Disc,
  col: number,
): Connect4EngineState {
  if (prev.status !== "playing") {
    throw new Error("Ván Nối 4 đã kết thúc.");
  }
  if (prev.turn !== actorDisc) {
    throw new Error("Chưa đến lượt thả quân của bạn.");
  }
  if (!Number.isInteger(col) || col < 0 || col >= C4_COLS) {
    throw new Error("Cột thả quân không hợp lệ.");
  }

  const row = findDropRow(prev.board, col);
  if (row === -1) {
    throw new Error("Cột này đã đầy, vui lòng chọn cột khác.");
  }

  const state = structuredClone(prev);
  const idx = c4Index(row, col);
  state.board[idx] = actorDisc;
  state.lastMove = { row, col, index: idx };
  state.movesCount += 1;

  const winLine = checkConnect4WinAt(state.board, row, col, actorDisc);
  if (winLine) {
    state.status = "finished";
    state.winnerDisc = actorDisc;
    state.isDraw = false;
    state.endReason = "four_in_row";
    state.winLine = winLine;
    return state;
  }

  if (state.movesCount >= C4_CELLS) {
    state.status = "finished";
    state.winnerDisc = null;
    state.isDraw = true;
    state.endReason = "board_full";
    return state;
  }

  state.turn = actorDisc === 1 ? 2 : 1;
  return state;
}

export function forfeitConnect4(
  prev: Connect4EngineState,
  loserDisc: Connect4Disc,
  reason: "timeout" | "resign",
): Connect4EngineState {
  if (prev.status !== "playing") return prev;
  const state = structuredClone(prev);
  state.status = "finished";
  state.winnerDisc = loserDisc === 1 ? 2 : 1;
  state.isDraw = false;
  state.endReason = reason;
  return state;
}

function scoreWindow(
  a: Connect4Cell,
  b: Connect4Cell,
  c: Connect4Cell,
  d: Connect4Cell,
  botDisc: Connect4Disc,
  oppDisc: Connect4Disc,
): number {
  let bot = 0;
  let opp = 0;
  let empty = 0;
  for (const v of [a, b, c, d]) {
    if (v === botDisc) bot += 1;
    else if (v === oppDisc) opp += 1;
    else empty += 1;
  }
  if (bot === 4) return 10_000;
  if (opp === 4) return -10_000;
  let score = 0;
  if (bot === 3 && empty === 1) score += 85;
  else if (bot === 2 && empty === 2) score += 12;
  if (opp === 3 && empty === 1) score -= 95;
  else if (opp === 2 && empty === 2) score -= 14;
  return score;
}

function evaluateConnect4Heuristic(
  board: readonly Connect4Cell[],
  botDisc: Connect4Disc,
): number {
  const oppDisc: Connect4Disc = botDisc === 1 ? 2 : 1;
  let score = 0;

  // Center column control bonus
  for (let r = 0; r < C4_ROWS; r += 1) {
    const v = board[c4Index(r, 3)];
    if (v === botDisc) score += 6;
    else if (v === oppDisc) score -= 6;
  }

  // Horizontal windows
  for (let r = 0; r < C4_ROWS; r += 1) {
    for (let c = 0; c <= C4_COLS - 4; c += 1) {
      score += scoreWindow(
        board[c4Index(r, c)],
        board[c4Index(r, c + 1)],
        board[c4Index(r, c + 2)],
        board[c4Index(r, c + 3)],
        botDisc,
        oppDisc,
      );
    }
  }

  // Vertical windows
  for (let c = 0; c < C4_COLS; c += 1) {
    for (let r = 0; r <= C4_ROWS - 4; r += 1) {
      score += scoreWindow(
        board[c4Index(r, c)],
        board[c4Index(r + 1, c)],
        board[c4Index(r + 2, c)],
        board[c4Index(r + 3, c)],
        botDisc,
        oppDisc,
      );
    }
  }

  // Diagonal down-right
  for (let r = 0; r <= C4_ROWS - 4; r += 1) {
    for (let c = 0; c <= C4_COLS - 4; c += 1) {
      score += scoreWindow(
        board[c4Index(r, c)],
        board[c4Index(r + 1, c + 1)],
        board[c4Index(r + 2, c + 2)],
        board[c4Index(r + 3, c + 3)],
        botDisc,
        oppDisc,
      );
    }
  }

  // Diagonal up-right
  for (let r = 3; r < C4_ROWS; r += 1) {
    for (let c = 0; c <= C4_COLS - 4; c += 1) {
      score += scoreWindow(
        board[c4Index(r, c)],
        board[c4Index(r - 1, c + 1)],
        board[c4Index(r - 2, c + 2)],
        board[c4Index(r - 3, c + 3)],
        botDisc,
        oppDisc,
      );
    }
  }

  return score;
}

function alphaBetaConnect4(
  board: Connect4Cell[],
  depth: number,
  alpha: number,
  beta: number,
  maximizing: boolean,
  botDisc: Connect4Disc,
  oppDisc: Connect4Disc,
): number {
  const legalCols = getLegalConnect4Cols(board);
  if (depth === 0 || legalCols.length === 0) {
    return evaluateConnect4Heuristic(board, botDisc);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const col of legalCols) {
      const row = findDropRow(board, col);
      const idx = c4Index(row, col);
      board[idx] = botDisc;
      const val = checkConnect4WinAt(board, row, col, botDisc)
        ? 100_000 + depth * 100
        : alphaBetaConnect4(board, depth - 1, alpha, beta, false, botDisc, oppDisc);
      board[idx] = 0;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const col of legalCols) {
    const row = findDropRow(board, col);
    const idx = c4Index(row, col);
    board[idx] = oppDisc;
    const val = checkConnect4WinAt(board, row, col, oppDisc)
      ? -(100_000 + depth * 100)
      : alphaBetaConnect4(board, depth - 1, alpha, beta, true, botDisc, oppDisc);
    board[idx] = 0;
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha) break;
  }
  return best;
}

export function chooseConnect4BotMove(
  boardInput: readonly Connect4Cell[],
  botDisc: Connect4Disc,
  difficulty: BotDifficulty,
  rng: () => number = Math.random,
): number {
  const board = [...boardInput];
  const legalCols = getLegalConnect4Cols(board);
  if (legalCols.length === 0) return -1;
  if (legalCols.length === 1) return legalCols[0];

  const oppDisc: Connect4Disc = botDisc === 1 ? 2 : 1;

  // 1. Immediate winning drop
  for (const col of legalCols) {
    const row = findDropRow(board, col);
    const idx = c4Index(row, col);
    board[idx] = botDisc;
    const win = checkConnect4WinAt(board, row, col, botDisc);
    board[idx] = 0;
    if (win) return col;
  }

  // 2. Immediate opponent win block
  for (const col of legalCols) {
    const row = findDropRow(board, col);
    const idx = c4Index(row, col);
    board[idx] = oppDisc;
    const oppWin = checkConnect4WinAt(board, row, col, oppDisc);
    board[idx] = 0;
    if (oppWin) {
      if (difficulty === "easy" && rng() < 0.25) continue;
      return col;
    }
  }

  if (difficulty === "easy") {
    return legalCols[Math.floor(rng() * legalCols.length)];
  }

  const depth = difficulty === "hard" ? 5 : 3;
  let bestCol = legalCols[0];
  let bestScore = -Infinity;
  let alpha = -Infinity;
  const beta = Infinity;

  for (const col of legalCols) {
    const row = findDropRow(board, col);
    const idx = c4Index(row, col);
    board[idx] = botDisc;
    const score =
      alphaBetaConnect4(board, depth - 1, alpha, beta, false, botDisc, oppDisc) +
      (rng() - 0.5) * (difficulty === "normal" ? 6 : 1);
    board[idx] = 0;
    if (score > bestScore) {
      bestScore = score;
      bestCol = col;
    }
    if (score > alpha) alpha = score;
  }

  return bestCol;
}
