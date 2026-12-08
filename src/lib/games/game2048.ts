export type Direction2048 = "left" | "right" | "up" | "down";

export type State2048 = {
  grid: number[]; // 16 cells (4x4)
  score: number;
  maxTile: number;
  moves: number;
  won2048: boolean;
  endlessContinued: boolean;
  gameOver: boolean;
  lastSpawnedIndex: number | null;
  lastMergedTile: number;
};

export const DAILY_2048_REWARD_CAP = 3;

export function isPowerOfTwo(n: number): boolean {
  return Number.isInteger(n) && n >= 2 && (n & (n - 1)) === 0;
}

export function slideLineLeft(row: readonly number[]): {
  line: [number, number, number, number];
  points: number;
  maxMerged: number;
} {
  const nonZero = row.filter((v) => v > 0);
  const merged: number[] = [];
  let points = 0;
  let maxMerged = 0;

  let i = 0;
  while (i < nonZero.length) {
    if (i + 1 < nonZero.length && nonZero[i] === nonZero[i + 1]) {
      const val = nonZero[i] * 2;
      merged.push(val);
      points += val;
      if (val > maxMerged) maxMerged = val;
      i += 2;
    } else {
      merged.push(nonZero[i]);
      i += 1;
    }
  }

  while (merged.length < 4) merged.push(0);
  return {
    line: [merged[0], merged[1], merged[2], merged[3]],
    points,
    maxMerged,
  };
}

export function hasValid2048Moves(grid: readonly number[]): boolean {
  for (let i = 0; i < 16; i += 1) {
    if (grid[i] === 0) return true;
  }
  for (let r = 0; r < 4; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const val = grid[r * 4 + c];
      if (c + 1 < 4 && grid[r * 4 + c + 1] === val) return true;
      if (r + 1 < 4 && grid[(r + 1) * 4 + c] === val) return true;
    }
  }
  return false;
}

export function spawnRandom2048Tile(
  grid: number[],
  rng: () => number = Math.random,
): number | null {
  const empties: number[] = [];
  for (let i = 0; i < 16; i += 1) {
    if (grid[i] === 0) empties.push(i);
  }
  if (empties.length === 0) return null;
  const pick = empties[Math.floor(rng() * empties.length)];
  grid[pick] = rng() < 0.9 ? 2 : 4;
  return pick;
}

export function createInitial2048State(rng: () => number = Math.random): State2048 {
  const grid = new Array<number>(16).fill(0);
  spawnRandom2048Tile(grid, rng);
  const second = spawnRandom2048Tile(grid, rng);
  const maxTile = Math.max(...grid);
  return {
    grid,
    score: 0,
    maxTile,
    moves: 0,
    won2048: false,
    endlessContinued: false,
    gameOver: false,
    lastSpawnedIndex: second,
    lastMergedTile: 0,
  };
}

export function move2048Grid(
  prev: State2048,
  dir: Direction2048,
  rng: () => number = Math.random,
): { state: State2048; moved: boolean; gained: number; maxMerged: number } {
  if (prev.gameOver) {
    return { state: prev, moved: false, gained: 0, maxMerged: 0 };
  }

  const nextGrid = [...prev.grid];
  let gained = 0;
  let maxMerged = 0;

  const readLine = (idx: number): [number, number, number, number] => {
    if (dir === "left") {
      return [
        nextGrid[idx * 4],
        nextGrid[idx * 4 + 1],
        nextGrid[idx * 4 + 2],
        nextGrid[idx * 4 + 3],
      ];
    }
    if (dir === "right") {
      return [
        nextGrid[idx * 4 + 3],
        nextGrid[idx * 4 + 2],
        nextGrid[idx * 4 + 1],
        nextGrid[idx * 4],
      ];
    }
    if (dir === "up") {
      return [nextGrid[idx], nextGrid[4 + idx], nextGrid[8 + idx], nextGrid[12 + idx]];
    }
    return [nextGrid[12 + idx], nextGrid[8 + idx], nextGrid[4 + idx], nextGrid[idx]];
  };

  const writeLine = (idx: number, line: [number, number, number, number]) => {
    if (dir === "left") {
      for (let c = 0; c < 4; c += 1) nextGrid[idx * 4 + c] = line[c];
    } else if (dir === "right") {
      for (let c = 0; c < 4; c += 1) nextGrid[idx * 4 + (3 - c)] = line[c];
    } else if (dir === "up") {
      for (let r = 0; r < 4; r += 1) nextGrid[r * 4 + idx] = line[r];
    } else {
      for (let r = 0; r < 4; r += 1) nextGrid[(3 - r) * 4 + idx] = line[r];
    }
  };

  for (let i = 0; i < 4; i += 1) {
    const res = slideLineLeft(readLine(i));
    writeLine(i, res.line);
    gained += res.points;
    if (res.maxMerged > maxMerged) maxMerged = res.maxMerged;
  }

  let moved = false;
  for (let i = 0; i < 16; i += 1) {
    if (nextGrid[i] !== prev.grid[i]) {
      moved = true;
      break;
    }
  }

  if (!moved) {
    return { state: prev, moved: false, gained: 0, maxMerged: 0 };
  }

  const spawned = spawnRandom2048Tile(nextGrid, rng);
  const maxTile = Math.max(prev.maxTile, ...nextGrid);
  const score = prev.score + gained;
  const won2048 = prev.won2048 || maxTile >= 2048;
  const gameOver = !hasValid2048Moves(nextGrid);

  return {
    moved: true,
    gained,
    maxMerged,
    state: {
      grid: nextGrid,
      score,
      maxTile,
      moves: prev.moves + 1,
      won2048,
      endlessContinued: prev.endlessContinued,
      gameOver,
      lastSpawnedIndex: spawned,
      lastMergedTile: maxMerged,
    },
  };
}

export function validate2048ScoreSubmission(input: {
  score: number;
  maxTile: number;
  moves: number;
  durationSec: number;
}): { ok: true } | { ok: false; reason: string } {
  const { score, maxTile, moves, durationSec } = input;
  if (!Number.isInteger(score) || score < 0 || score > 5_000_000) {
    return { ok: false, reason: "Điểm số 2048 không hợp lệ." };
  }
  if (!isPowerOfTwo(maxTile) || maxTile > 131_072) {
    return { ok: false, reason: "Ô ngọc lớn nhất không hợp lệ." };
  }
  if (!Number.isInteger(moves) || moves < 1 || moves > 250_000) {
    return { ok: false, reason: "Số bước di chuyển không hợp lệ." };
  }
  if (typeof durationSec !== "number" || !Number.isFinite(durationSec) || durationSec < 0.5) {
    return { ok: false, reason: "Thời gian ván chơi không hợp lệ." };
  }

  const minMovesForTile = maxTile >= 16 ? Math.floor(maxTile / 4) - 2 : 1;
  if (moves < minMovesForTile) {
    return { ok: false, reason: "Số bước di chuyển quá thấp so với mốc ngọc đạt được." };
  }

  const k = Math.round(Math.log2(maxTile));
  const minScoreForTile = maxTile >= 16 ? maxTile * Math.max(1, k - 3) : 0;
  if (score < minScoreForTile) {
    return { ok: false, reason: "Điểm số không khớp với cấp ngọc đạt được." };
  }

  const maxPlausibleScore = Math.max(maxTile * 36, moves * maxTile);
  if (score > maxPlausibleScore) {
    return { ok: false, reason: "Điểm số vượt quá giới hạn vật lý của bàn 4×4." };
  }

  if (moves >= 40 && durationSec < moves / 35) {
    return { ok: false, reason: "Tốc độ thao tác vượt ngưỡng hợp lệ." };
  }

  return { ok: true };
}

export function milestoneRewardFor2048(score: number, maxTile: number): {
  coins: number;
  xp: number;
  tierLabel: string | null;
} {
  if (maxTile >= 2048) {
    return { coins: 450, xp: 90, tierLabel: "Mốc Ngọc Hoàng Gia 2048+" };
  }
  if (maxTile >= 1024) {
    return { coins: 250, xp: 55, tierLabel: "Mốc Tinh Vân 1024" };
  }
  if (maxTile >= 512) {
    return { coins: 140, xp: 35, tierLabel: "Mốc Ánh Trăng 512" };
  }
  if (maxTile >= 128 && score >= 500) {
    return { coins: 60, xp: 15, tierLabel: "Mốc Khởi Động 128+" };
  }
  return { coins: 0, xp: 0, tierLabel: null };
}
