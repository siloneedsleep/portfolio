import { Chess, type Move, type PieceSymbol } from "chess.js";
import type { BotDifficulty } from "./uno-engine.ts";
import type { PromotionPiece } from "./chess-engine.ts";

const MATERIAL: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20_000,
};

// Standard 8x8 Piece-Square Tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 20, 20, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 10, 10, 5, 0, -10],
  [-10, 5, 5, 10, 10, 5, 5, -10],
  [-10, 0, 10, 10, 10, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 5, 0, 0, 0, 0, 5, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [5, 10, 10, 10, 10, 10, 10, 5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 5, 5, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function pstBonus(type: PieceSymbol, row: number, col: number, isWhite: boolean): number {
  const r = isWhite ? row : 7 - row;
  switch (type) {
    case "p":
      return PAWN_PST[r][col];
    case "n":
      return KNIGHT_PST[r][col];
    case "b":
      return BISHOP_PST[r][col];
    case "r":
      return ROOK_PST[r][col];
    case "q":
      return QUEEN_PST[r][col];
    case "k":
      return KING_MID_PST[r][col];
  }
}

export function evaluateChessBoard(chess: Chess): number {
  if (chess.isCheckmate()) {
    return chess.turn() === "w" ? -100_000 : 100_000;
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isInsufficientMaterial()) {
    return 0;
  }

  let score = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const piece = board[r][c];
      if (!piece) continue;
      const val = MATERIAL[piece.type] + pstBonus(piece.type, r, c, piece.color === "w");
      score += piece.color === "w" ? val : -val;
    }
  }
  return score;
}

function movePriority(mv: Move): number {
  let score = 0;
  if (mv.promotion) score += MATERIAL[mv.promotion] + 800;
  if (mv.captured) score += 10 * MATERIAL[mv.captured] - MATERIAL[mv.piece];
  if (mv.san.includes("#")) score += 50_000;
  else if (mv.san.includes("+")) score += 180;
  if (mv.isKingsideCastle() || mv.isQueensideCastle()) score += 90;
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  // Prune underpromotions to b/r in search tree to keep branching tight; keep q & n
  const filtered = moves.filter(
    (m) => !m.promotion || m.promotion === "q" || m.promotion === "n",
  );
  return filtered.sort((a, b) => movePriority(b) - movePriority(a));
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  deadlineMs: number,
): number {
  if (depth === 0 || chess.isGameOver() || performance.now() >= deadlineMs) {
    return evaluateChessBoard(chess);
  }
  const moves = orderMoves(chess.moves({ verbose: true }));
  if (moves.length === 0) return evaluateChessBoard(chess);

  if (maximizingWhite) {
    let best = -Infinity;
    for (const mv of moves) {
      chess.move(mv);
      const val = alphaBeta(chess, depth - 1, alpha, beta, false, deadlineMs);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha || performance.now() >= deadlineMs) break;
    }
    return best;
  }

  let best = Infinity;
  for (const mv of moves) {
    chess.move(mv);
    const val = alphaBeta(chess, depth - 1, alpha, beta, true, deadlineMs);
    chess.undo();
    if (val < best) best = val;
    if (best < beta) beta = best;
    if (beta <= alpha || performance.now() >= deadlineMs) break;
  }
  return best;
}

export function chooseChessBotMove(
  fen: string,
  difficulty: BotDifficulty,
  rng: () => number = Math.random,
): { from: string; to: string; promotion?: PromotionPiece } | null {
  const chess = new Chess(fen);
  const legal = chess.moves({ verbose: true });
  if (legal.length === 0) return null;

  // Immediate checkmate check at all difficulties (except 30% slip on easy)
  for (const mv of legal) {
    if (mv.san.includes("#")) {
      if (difficulty !== "easy" || rng() > 0.3) {
        return {
          from: mv.from,
          to: mv.to,
          promotion: mv.promotion as PromotionPiece | undefined,
        };
      }
    }
  }

  if (difficulty === "easy") {
    const weighted = legal.map((mv) => ({
      mv,
      weight:
        1 +
        (mv.captured ? 3.5 : 0) +
        (mv.san.includes("+") ? 2 : 0) +
        (mv.promotion === "q" ? 5 : 0),
    }));
    const total = weighted.reduce((acc, item) => acc + item.weight, 0);
    let pick = rng() * total;
    for (const item of weighted) {
      pick -= item.weight;
      if (pick <= 0) {
        return {
          from: item.mv.from,
          to: item.mv.to,
          promotion: (item.mv.promotion ? "q" : undefined) as PromotionPiece | undefined,
        };
      }
    }
    const fallback = legal[Math.floor(rng() * legal.length)];
    return {
      from: fallback.from,
      to: fallback.to,
      promotion: (fallback.promotion ? "q" : undefined) as PromotionPiece | undefined,
    };
  }

  const isWhite = chess.turn() === "w";
  const depth = difficulty === "hard" ? 3 : 2;
  const budgetMs = difficulty === "hard" ? 190 : 110;
  const deadlineMs = performance.now() + budgetMs;

  const candidates = orderMoves(legal);
  let bestMove = candidates[0];
  let bestScore = isWhite ? -Infinity : Infinity;
  let alpha = -Infinity;
  let beta = Infinity;

  for (const mv of candidates) {
    chess.move(mv);
    const baseEval = alphaBeta(chess, depth - 1, alpha, beta, !isWhite, deadlineMs);
    chess.undo();
    // Slight 4cp jitter on normal so AI varies openings naturally
    const jitter = difficulty === "normal" ? (rng() - 0.5) * 8 : (rng() - 0.5) * 2;
    const score = baseEval + jitter;

    if (isWhite) {
      if (score > bestScore) {
        bestScore = score;
        bestMove = mv;
      }
      if (score > alpha) alpha = score;
    } else {
      if (score < bestScore) {
        bestScore = score;
        bestMove = mv;
      }
      if (score < beta) beta = score;
    }

    if (performance.now() >= deadlineMs) break;
  }

  return {
    from: bestMove.from,
    to: bestMove.to,
    promotion: bestMove.promotion as PromotionPiece | undefined,
  };
}
