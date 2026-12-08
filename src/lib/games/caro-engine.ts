import type { BotDifficulty } from "./uno-engine.ts";

export const CARO_SIZE = 15;
export const CARO_CELLS = CARO_SIZE * CARO_SIZE;
export const CARO_TURN_MS = 20_000;

export type CaroMark = 1 | 2; // 1 = X (goes first), 2 = O
export type CaroCell = 0 | CaroMark;

export type CaroEndReason = "five_in_row" | "board_full" | "timeout" | "resign";

export type CaroEngineState = {
  board: CaroCell[];
  blockTwoEnds: boolean;
  turn: CaroMark;
  status: "playing" | "finished";
  winnerMark: CaroMark | null;
  isDraw: boolean;
  endReason: CaroEndReason | null;
  winLine: number[] | null;
  lastIndex: number | null;
  movesCount: number;
};

const AXES: ReadonlyArray<readonly [number, number]> = [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
];

export function inCaroBounds(r: number, c: number): boolean {
  return r >= 0 && r < CARO_SIZE && c >= 0 && c < CARO_SIZE;
}

export function caroIndex(r: number, c: number): number {
  return r * CARO_SIZE + c;
}

export function caroCoord(index: number): { r: number; c: number } {
  return {
    r: Math.floor(index / CARO_SIZE),
    c: index % CARO_SIZE,
  };
}

export function createInitialCaroState(blockTwoEnds = true): CaroEngineState {
  return {
    board: new Array<CaroCell>(CARO_CELLS).fill(0),
    blockTwoEnds,
    turn: 1,
    status: "playing",
    winnerMark: null,
    isDraw: false,
    endReason: null,
    winLine: null,
    lastIndex: null,
    movesCount: 0,
  };
}

export function checkCaroWinAt(
  board: readonly CaroCell[],
  index: number,
  mark: CaroMark,
  blockTwoEnds: boolean,
): number[] | null {
  if (board[index] !== mark) return null;
  const { r: r0, c: c0 } = caroCoord(index);
  const opp: CaroMark = mark === 1 ? 2 : 1;

  for (const [dr, dc] of AXES) {
    const backward: number[] = [];
    let br = r0 - dr;
    let bc = c0 - dc;
    while (inCaroBounds(br, bc) && board[caroIndex(br, bc)] === mark) {
      backward.push(caroIndex(br, bc));
      br -= dr;
      bc -= dc;
    }
    backward.reverse();

    const forward: number[] = [];
    let fr = r0 + dr;
    let fc = c0 + dc;
    while (inCaroBounds(fr, fc) && board[caroIndex(fr, fc)] === mark) {
      forward.push(caroIndex(fr, fc));
      fr += dr;
      fc += dc;
    }

    const line = [...backward, index, ...forward];
    if (line.length >= 5) {
      const blockedBefore = inCaroBounds(br, bc) && board[caroIndex(br, bc)] === opp;
      const blockedAfter = inCaroBounds(fr, fc) && board[caroIndex(fr, fc)] === opp;
      if (blockTwoEnds && blockedBefore && blockedAfter) {
        continue;
      }
      return line.slice(0, 5);
    }
  }
  return null;
}

export function applyCaroMove(
  prev: CaroEngineState,
  actorMark: CaroMark,
  index: number,
): CaroEngineState {
  if (prev.status !== "playing") {
    throw new Error("Ván Caro đã kết thúc.");
  }
  if (prev.turn !== actorMark) {
    throw new Error("Chưa đến lượt đánh của bạn.");
  }
  if (!Number.isInteger(index) || index < 0 || index >= CARO_CELLS) {
    throw new Error("Tọa độ ô cờ không hợp lệ.");
  }
  if (prev.board[index] !== 0) {
    throw new Error("Ô cờ này đã có quân.");
  }

  const state = structuredClone(prev);
  state.board[index] = actorMark;
  state.lastIndex = index;
  state.movesCount += 1;

  const winLine = checkCaroWinAt(state.board, index, actorMark, state.blockTwoEnds);
  if (winLine) {
    state.status = "finished";
    state.winnerMark = actorMark;
    state.isDraw = false;
    state.endReason = "five_in_row";
    state.winLine = winLine;
    return state;
  }

  if (state.movesCount >= CARO_CELLS) {
    state.status = "finished";
    state.winnerMark = null;
    state.isDraw = true;
    state.endReason = "board_full";
    return state;
  }

  state.turn = actorMark === 1 ? 2 : 1;
  return state;
}

export function forfeitCaro(
  prev: CaroEngineState,
  loserMark: CaroMark,
  reason: "timeout" | "resign",
): CaroEngineState {
  if (prev.status !== "playing") return prev;
  const state = structuredClone(prev);
  state.status = "finished";
  state.winnerMark = loserMark === 1 ? 2 : 1;
  state.isDraw = false;
  state.endReason = reason;
  return state;
}

function getCandidateCells(board: readonly CaroCell[]): number[] {
  const occupied: number[] = [];
  for (let i = 0; i < CARO_CELLS; i += 1) {
    if (board[i] !== 0) occupied.push(i);
  }
  if (occupied.length === 0) {
    return [caroIndex(7, 7)];
  }

  const set = new Set<number>();
  for (const idx of occupied) {
    const { r, c } = caroCoord(idx);
    for (let dr = -2; dr <= 2; dr += 1) {
      for (let dc = -2; dc <= 2; dc += 1) {
        const nr = r + dr;
        const nc = c + dc;
        if (inCaroBounds(nr, nc)) {
          const nIdx = caroIndex(nr, nc);
          if (board[nIdx] === 0) set.add(nIdx);
        }
      }
    }
  }
  return Array.from(set);
}

function scoreLineForMark(
  board: CaroCell[],
  idx: number,
  mark: CaroMark,
  blockTwoEnds: boolean,
): number {
  const { r: r0, c: c0 } = caroCoord(idx);
  const opp: CaroMark = mark === 1 ? 2 : 1;
  let total = 0;

  for (const [dr, dc] of AXES) {
    let count = 1;
    let openEnds = 0;
    let oppEnds = 0;
    let gapCountBonus = 0;

    // Backward scan
    let br = r0 - dr;
    let bc = c0 - dc;
    while (inCaroBounds(br, bc) && board[caroIndex(br, bc)] === mark) {
      count += 1;
      br -= dr;
      bc -= dc;
    }
    if (inCaroBounds(br, bc)) {
      const bVal = board[caroIndex(br, bc)];
      if (bVal === 0) {
        openEnds += 1;
        const br2 = br - dr;
        const bc2 = bc - dc;
        if (inCaroBounds(br2, bc2) && board[caroIndex(br2, bc2)] === mark) {
          gapCountBonus += 1;
        }
      } else if (bVal === opp) {
        oppEnds += 1;
      }
    }

    // Forward scan
    let fr = r0 + dr;
    let fc = c0 + dc;
    while (inCaroBounds(fr, fc) && board[caroIndex(fr, fc)] === mark) {
      count += 1;
      fr += dr;
      fc += dc;
    }
    if (inCaroBounds(fr, fc)) {
      const fVal = board[caroIndex(fr, fc)];
      if (fVal === 0) {
        openEnds += 1;
        const fr2 = fr + dr;
        const fc2 = fc + dc;
        if (inCaroBounds(fr2, fc2) && board[caroIndex(fr2, fc2)] === mark) {
          gapCountBonus += 1;
        }
      } else if (fVal === opp) {
        oppEnds += 1;
      }
    }

    if (count >= 5) {
      if (!(blockTwoEnds && oppEnds === 2)) {
        total += 500_000;
      }
      continue;
    }

    if (openEnds === 0 && gapCountBonus === 0) continue;

    if (count === 4) {
      if (openEnds === 2) total += 60_000;
      else if (openEnds === 1 && !(blockTwoEnds && oppEnds === 1 && count === 4 && false)) {
        total += 11_000;
      }
    } else if (count === 3) {
      if (openEnds === 2) total += gapCountBonus > 0 ? 10_000 : 4_200;
      else if (openEnds === 1) total += gapCountBonus > 0 ? 3_500 : 600;
    } else if (count === 2) {
      if (openEnds === 2) total += gapCountBonus > 0 ? 1_800 : 220;
      else if (openEnds === 1) total += 45;
    } else if (count === 1 && gapCountBonus >= 2) {
      total += 1_500;
    }
  }

  return total;
}

export function chooseCaroBotMove(
  boardInput: readonly CaroCell[],
  botMark: CaroMark,
  blockTwoEnds: boolean,
  difficulty: BotDifficulty,
  rng: () => number = Math.random,
): number {
  const board = [...boardInput];
  const candidates = getCandidateCells(board);
  if (candidates.length === 0) return 0;
  if (candidates.length === 1) return candidates[0];

  const oppMark: CaroMark = botMark === 1 ? 2 : 1;

  // 1. Check immediate 5-in-a-row win for Bot
  for (const idx of candidates) {
    board[idx] = botMark;
    const win = checkCaroWinAt(board, idx, botMark, blockTwoEnds);
    board[idx] = 0;
    if (win) return idx;
  }

  // 2. Check immediate 5-in-a-row threat by Opponent (must block!)
  for (const idx of candidates) {
    board[idx] = oppMark;
    const oppWin = checkCaroWinAt(board, idx, oppMark, blockTwoEnds);
    board[idx] = 0;
    if (oppWin) {
      if (difficulty === "easy" && rng() < 0.25) continue;
      return idx;
    }
  }

  const defenseWeight = difficulty === "hard" ? 1.12 : difficulty === "normal" ? 0.95 : 0.55;
  const noiseAmp = difficulty === "easy" ? 900 : difficulty === "normal" ? 110 : 12;

  let bestIdx = candidates[0];
  let bestScore = -Infinity;

  for (const idx of candidates) {
    board[idx] = botMark;
    const attack = scoreLineForMark(board, idx, botMark, blockTwoEnds);
    board[idx] = oppMark;
    const defense = scoreLineForMark(board, idx, oppMark, blockTwoEnds);
    board[idx] = 0;

    const { r, c } = caroCoord(idx);
    const centerBias = 18 - (Math.abs(r - 7) + Math.abs(c - 7));
    const score = attack + defense * defenseWeight + centerBias + (rng() - 0.5) * noiseAmp;

    if (score > bestScore) {
      bestScore = score;
      bestIdx = idx;
    }
  }

  return bestIdx;
}
