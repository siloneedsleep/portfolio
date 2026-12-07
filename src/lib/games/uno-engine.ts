export type CardColor = "red" | "yellow" | "green" | "blue";
export type WildColor = CardColor | "wild";
export type ActiveColor = CardColor | "pending";

export type CardValue =
  | "0"
  | "1"
  | "2"
  | "3"
  | "4"
  | "5"
  | "6"
  | "7"
  | "8"
  | "9"
  | "skip"
  | "reverse"
  | "draw2"
  | "wild"
  | "wild_draw4";

export type UnoCard = {
  id: string;
  color: WildColor;
  value: CardValue;
};

export type UnoMode = "classic" | "2v2";
export type UnoFormat = "single" | "points500";
export type BotDifficulty = "easy" | "normal" | "hard";
export type TurnDirection = 1 | -1;

export type TurnPhase =
  | "choose_initial_color"
  | "play_or_draw"
  | "drawn_playable"
  | "awaiting_w4_challenge";

export type UnoSeatType = "human" | "bot";

export type UnoSeatState = {
  seat: number;
  type: UnoSeatType;
  userId: string;
  displayName: string;
  avatarUrl: string;
  roleLabel?: string;
  isRoyalGold?: boolean;
  botDifficulty?: BotDifficulty;
  team: 0 | 1;
  hand: UnoCard[];
  score: number;
  unoArmed: boolean;
  hasCalledUno: boolean;
  unoCatches: number;
  challengesWon: number;
  connected: boolean;
};

export type PendingWild4State = {
  playedBySeat: number;
  victimSeat: number;
  previousColor: CardColor;
  chosenColor: CardColor;
  wasBluffing: boolean;
};

export type ChallengeVerdict = {
  accepted: boolean;
  challenged: boolean;
  wasBluffing: boolean | null;
  playedBySeat: number;
  victimSeat: number;
  penaltySeat: number;
  penaltyCards: number;
  previousColor: CardColor;
  chosenColor: CardColor;
  timestamp: number;
};

export type UnoTableEvent = {
  id: string;
  kind:
    | "start"
    | "play"
    | "draw"
    | "pass"
    | "skip"
    | "reverse"
    | "draw2"
    | "wild"
    | "wild4"
    | "challenge_win"
    | "challenge_fail"
    | "accept_w4"
    | "uno_call"
    | "uno_catch"
    | "timeout"
    | "round_win"
    | "match_win";
  text: string;
  actorSeat: number | null;
  timestamp: number;
};

export type RoundSummary = {
  roundNumber: number;
  winnerSeat: number;
  winningTeam: 0 | 1 | null;
  pointsEarned: number;
  totalScoreAfter: number;
  remainingHands: Array<{
    seat: number;
    displayName: string;
    cards: UnoCard[];
    points: number;
  }>;
};

export type UnoEngineState = {
  mode: UnoMode;
  format: UnoFormat;
  targetScore: number;
  roundNumber: number;
  status: "waiting" | "playing" | "round_over" | "finished";
  seats: UnoSeatState[];
  teamScores: [number, number];
  drawPile: UnoCard[];
  discardPile: UnoCard[];
  activeColor: ActiveColor;
  direction: TurnDirection;
  currentSeat: number;
  turnPhase: TurnPhase;
  drawnCardId: string | null;
  pendingWild4: PendingWild4State | null;
  lastChallengeVerdict: ChallengeVerdict | null;
  unoVulnerableSeat: number | null;
  lastRoundSummary: RoundSummary | null;
  matchWinnerSeats: number[];
  events: UnoTableEvent[];
};

export type UnoEngineAction =
  | { type: "choose_initial_color"; chosenColor: CardColor }
  | {
      type: "play";
      cardId: string;
      chosenColor?: CardColor;
      callUno?: boolean;
    }
  | { type: "draw" }
  | {
      type: "play_drawn";
      chosenColor?: CardColor;
      callUno?: boolean;
    }
  | { type: "pass_drawn" }
  | { type: "challenge_w4"; challenge: boolean }
  | { type: "call_uno" }
  | { type: "catch_uno"; targetSeat: number };

export const UNO_COLORS: readonly CardColor[] = ["red", "yellow", "green", "blue"] as const;

export const UNO_COLOR_NAMES_VI: Record<CardColor, string> = {
  red: "Đỏ",
  yellow: "Vàng",
  green: "Xanh Lá",
  blue: "Xanh Dương",
};

const COLOR_PREFIX: Record<CardColor, string> = {
  red: "r",
  yellow: "y",
  green: "g",
  blue: "b",
};

const PAIRED_COLOR_VALUES: readonly CardValue[] = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "skip",
  "reverse",
  "draw2",
] as const;

export class UnoEngineError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "UnoEngineError";
    this.code = code;
  }
}

export function isValidCardColor(value: unknown): value is CardColor {
  return value === "red" || value === "yellow" || value === "green" || value === "blue";
}

export function buildOfficialUnoDeck(): UnoCard[] {
  const deck: UnoCard[] = [];
  for (const color of UNO_COLORS) {
    const p = COLOR_PREFIX[color];
    deck.push({ id: `${p}_0_1`, color, value: "0" });
    for (const val of PAIRED_COLOR_VALUES) {
      deck.push({ id: `${p}_${val}_1`, color, value: val });
      deck.push({ id: `${p}_${val}_2`, color, value: val });
    }
  }
  for (let i = 1; i <= 4; i += 1) {
    deck.push({ id: `w_wild_${i}`, color: "wild", value: "wild" });
  }
  for (let i = 1; i <= 4; i += 1) {
    deck.push({ id: `w_d4_${i}`, color: "wild", value: "wild_draw4" });
  }
  return deck;
}

export function fisherYatesShuffle<T>(
  items: readonly T[],
  rng: () => number = Math.random,
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function cardPointValue(card: UnoCard): number {
  if (card.value === "wild" || card.value === "wild_draw4") return 50;
  if (card.value === "skip" || card.value === "reverse" || card.value === "draw2") return 20;
  const numeric = Number(card.value);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function handPoints(cards: readonly UnoCard[]): number {
  let total = 0;
  for (const card of cards) {
    total += cardPointValue(card);
  }
  return total;
}

export function cardLabelVi(card: UnoCard): string {
  if (card.value === "wild") return "Đổi Màu (Wild)";
  if (card.value === "wild_draw4") return "Đổi Màu +4 (Wild +4)";
  const colorLabel = card.color !== "wild" ? UNO_COLOR_NAMES_VI[card.color] : "";
  if (card.value === "skip") return `Cấm Lượt ${colorLabel}`;
  if (card.value === "reverse") return `Đổi Chiều ${colorLabel}`;
  if (card.value === "draw2") return `+2 ${colorLabel}`;
  return `${card.value} ${colorLabel}`;
}

export function stepSeat(
  seat: number,
  direction: TurnDirection,
  playerCount: number,
  steps = 1,
): number {
  return (((seat + direction * steps) % playerCount) + playerCount) % playerCount;
}

export function isCardPlayable(
  card: UnoCard,
  activeColor: ActiveColor,
  topDiscard: UnoCard | undefined,
): boolean {
  if (card.value === "wild" || card.value === "wild_draw4") return true;
  if (activeColor === "pending") return false;
  if (card.color === activeColor) return true;
  if (topDiscard && card.value === topDiscard.value) return true;
  return false;
}

export function getPlayableCardIds(
  hand: readonly UnoCard[],
  activeColor: ActiveColor,
  topDiscard: UnoCard | undefined,
): string[] {
  return hand.filter((c) => isCardPlayable(c, activeColor, topDiscard)).map((c) => c.id);
}

function normalizeRecycledCard(card: UnoCard): UnoCard {
  const isWild = card.value === "wild" || card.value === "wild_draw4";
  return {
    id: card.id,
    color: isWild ? "wild" : card.color,
    value: card.value,
  };
}

export function drawCardsFromPiles(
  state: Pick<UnoEngineState, "drawPile" | "discardPile">,
  count: number,
  rng: () => number = Math.random,
): UnoCard[] {
  const drawn: UnoCard[] = [];
  for (let i = 0; i < count; i += 1) {
    if (state.drawPile.length === 0) {
      if (state.discardPile.length <= 1) {
        break;
      }
      const top = state.discardPile[state.discardPile.length - 1];
      const recycled = state.discardPile.slice(0, -1).map(normalizeRecycledCard);
      state.drawPile = fisherYatesShuffle(recycled, rng);
      state.discardPile = [top];
    }
    const next = state.drawPile.pop();
    if (!next) break;
    drawn.push(next);
  }
  return drawn;
}

let eventCounter = 0;
function pushEvent(
  state: UnoEngineState,
  kind: UnoTableEvent["kind"],
  text: string,
  actorSeat: number | null,
  now: number,
): void {
  eventCounter = (eventCounter + 1) % 1_000_000;
  state.events = [
    ...state.events.slice(-17),
    {
      id: `ev_${now}_${eventCounter}`,
      kind,
      text,
      actorSeat,
      timestamp: now,
    },
  ];
}

export function getExpectedActorSeat(state: UnoEngineState): number {
  if (state.turnPhase === "awaiting_w4_challenge" && state.pendingWild4) {
    return state.pendingWild4.victimSeat;
  }
  return state.currentSeat;
}

export function startUnoRound(params: {
  seats: UnoSeatState[];
  mode: UnoMode;
  format: UnoFormat;
  roundNumber?: number;
  teamScores?: [number, number];
  startingSeat?: number;
  customDeck?: UnoCard[];
  rng?: () => number;
  now?: number;
}): UnoEngineState {
  const rng = params.rng ?? Math.random;
  const now = params.now ?? Date.now();
  const playerCount = params.seats.length;
  if (playerCount < 2 || playerCount > 4) {
    throw new UnoEngineError("INVALID_PLAYER_COUNT", "Bàn UNO cần từ 2 đến 4 người chơi.");
  }
  if (params.mode === "2v2" && playerCount !== 4) {
    throw new UnoEngineError("INVALID_2V2_COUNT", "Chế độ Đấu Đội 2v2 yêu cầu đủ 4 vị trí.");
  }

  const roundNumber = params.roundNumber ?? 1;
  const firstSeat =
    params.startingSeat !== undefined
      ? ((params.startingSeat % playerCount) + playerCount) % playerCount
      : (roundNumber - 1) % playerCount;

  // Note: drawPile.pop() takes from the END of drawPile.
  const deck = params.customDeck
    ? [...params.customDeck]
    : fisherYatesShuffle(buildOfficialUnoDeck(), rng);

  const seats: UnoSeatState[] = params.seats.map((s, idx) => ({
    ...s,
    seat: idx,
    team: (idx % 2) as 0 | 1,
    hand: [],
    unoArmed: false,
    hasCalledUno: false,
  }));

  const state: UnoEngineState = {
    mode: params.mode,
    format: params.format,
    targetScore: params.format === "points500" ? 500 : 0,
    roundNumber,
    status: "playing",
    seats,
    teamScores: params.teamScores ? [...params.teamScores] : [0, 0],
    drawPile: deck,
    discardPile: [],
    activeColor: "red",
    direction: 1,
    currentSeat: firstSeat,
    turnPhase: "play_or_draw",
    drawnCardId: null,
    pendingWild4: null,
    lastChallengeVerdict: null,
    unoVulnerableSeat: null,
    lastRoundSummary: null,
    matchWinnerSeats: [],
    events: [],
  };

  // Deal 7 cards to each seated player
  for (let round = 0; round < 7; round += 1) {
    for (let s = 0; s < playerCount; s += 1) {
      const card = state.drawPile.pop();
      if (!card) {
        throw new UnoEngineError("DECK_UNDERFLOW", "Bộ bài không đủ lá để chia.");
      }
      state.seats[s].hand.push(card);
    }
  }

  // Flip first discard card — official rule: Wild +4 cannot start the discard pile!
  let firstDiscard = state.drawPile.pop();
  let safety = 0;
  while (firstDiscard && firstDiscard.value === "wild_draw4" && safety < 32) {
    safety += 1;
    // Return Wild +4 into draw pile and reshuffle (or rotate if customDeck has deterministic order)
    state.drawPile.unshift(firstDiscard);
    if (!params.customDeck) {
      state.drawPile = fisherYatesShuffle(state.drawPile, rng);
    }
    firstDiscard = state.drawPile.pop();
  }
  if (!firstDiscard || firstDiscard.value === "wild_draw4") {
    throw new UnoEngineError("NO_VALID_START_CARD", "Không tìm được lá mở màn hợp lệ.");
  }
  state.discardPile.push(firstDiscard);

  const firstPlayer = state.seats[firstSeat];
  if (firstDiscard.value === "wild") {
    state.activeColor = "pending";
    state.currentSeat = firstSeat;
    state.turnPhase = "choose_initial_color";
    pushEvent(
      state,
      "start",
      `🌈 Ván #${roundNumber} mở màn bằng lá Đổi Màu! ${firstPlayer.displayName} được chọn màu bắt đầu.`,
      firstSeat,
      now,
    );
  } else {
    const startColor = firstDiscard.color as CardColor;
    state.activeColor = startColor;

    if (firstDiscard.value === "skip") {
      state.currentSeat = stepSeat(firstSeat, 1, playerCount);
      pushEvent(
        state,
        "skip",
        `⊘ Lá mở màn là ${cardLabelVi(firstDiscard)} — ${firstPlayer.displayName} bị mất lượt đầu!`,
        firstSeat,
        now,
      );
    } else if (firstDiscard.value === "reverse") {
      state.direction = -1;
      if (playerCount === 2) {
        state.currentSeat = stepSeat(firstSeat, -1, 2);
        pushEvent(
          state,
          "reverse",
          `⇄ Lá mở màn là ${cardLabelVi(firstDiscard)} (2 người = Cấm Lượt) — đến lượt ${state.seats[state.currentSeat].displayName}!`,
          firstSeat,
          now,
        );
      } else {
        state.currentSeat = stepSeat(firstSeat, -1, playerCount);
        pushEvent(
          state,
          "reverse",
          `⇄ Lá mở màn là ${cardLabelVi(firstDiscard)} — đảo chiều ngược kim đồng hồ, ${state.seats[state.currentSeat].displayName} đi trước!`,
          state.currentSeat,
          now,
        );
      }
    } else if (firstDiscard.value === "draw2") {
      const penalty = drawCardsFromPiles(state, 2, rng);
      firstPlayer.hand.push(...penalty);
      state.currentSeat = stepSeat(firstSeat, 1, playerCount);
      pushEvent(
        state,
        "draw2",
        `💥 Lá mở màn là ${cardLabelVi(firstDiscard)} — ${firstPlayer.displayName} rút 2 lá và nhường lượt đầu!`,
        firstSeat,
        now,
      );
    } else {
      state.currentSeat = firstSeat;
      pushEvent(
        state,
        "start",
        `🃏 Ván #${roundNumber} bắt đầu! Lá mở màn: ${cardLabelVi(firstDiscard)}. Lượt của ${firstPlayer.displayName}.`,
        firstSeat,
        now,
      );
    }
  }

  return state;
}

function finalizeRoundWin(
  state: UnoEngineState,
  winnerSeat: number,
  winningCard: UnoCard,
  rng: () => number,
  now: number,
): void {
  const playerCount = state.seats.length;
  state.unoVulnerableSeat = null;
  state.drawnCardId = null;
  state.pendingWild4 = null;

  // Official Mattel rule: if final card is +2 or Wild +4, next player still draws before points are counted
  if (winningCard.value === "draw2") {
    const victim = state.seats[stepSeat(winnerSeat, state.direction, playerCount)];
    victim.hand.push(...drawCardsFromPiles(state, 2, rng));
  } else if (winningCard.value === "wild_draw4") {
    const victim = state.seats[stepSeat(winnerSeat, state.direction, playerCount)];
    victim.hand.push(...drawCardsFromPiles(state, 4, rng));
  }

  const winningTeam = state.mode === "2v2" ? state.seats[winnerSeat].team : null;
  let pointsEarned = 0;
  const remainingHands: RoundSummary["remainingHands"] = [];

  for (const seatObj of state.seats) {
    const pts = handPoints(seatObj.hand);
    remainingHands.push({
      seat: seatObj.seat,
      displayName: seatObj.displayName,
      cards: [...seatObj.hand],
      points: pts,
    });
    const isOpponent =
      state.mode === "2v2" ? seatObj.team !== winningTeam : seatObj.seat !== winnerSeat;
    if (isOpponent) {
      pointsEarned += pts;
    }
  }

  let totalScoreAfter = pointsEarned;
  if (state.mode === "2v2" && winningTeam !== null) {
    state.teamScores[winningTeam] += pointsEarned;
    totalScoreAfter = state.teamScores[winningTeam];
    for (const s of state.seats) {
      s.score = state.teamScores[s.team];
    }
  } else {
    state.seats[winnerSeat].score += pointsEarned;
    totalScoreAfter = state.seats[winnerSeat].score;
  }

  state.lastRoundSummary = {
    roundNumber: state.roundNumber,
    winnerSeat,
    winningTeam,
    pointsEarned,
    totalScoreAfter,
    remainingHands,
  };

  const reachedMatchGoal =
    state.format === "single" || totalScoreAfter >= state.targetScore;

  if (reachedMatchGoal) {
    state.status = "finished";
    state.matchWinnerSeats =
      state.mode === "2v2" && winningTeam !== null
        ? state.seats.filter((s) => s.team === winningTeam).map((s) => s.seat)
        : [winnerSeat];
    const winnerTitle =
      state.mode === "2v2"
        ? winningTeam === 0
          ? "Đội Ánh Trăng (A)"
          : "Đội Ngân Hà (B)"
        : state.seats[winnerSeat].displayName;
    pushEvent(
      state,
      "match_win",
      `🏆 ${winnerTitle} giành chiến thắng chung cuộc (+${pointsEarned} điểm)!`,
      winnerSeat,
      now,
    );
  } else {
    state.status = "round_over";
    pushEvent(
      state,
      "round_win",
      `🎉 ${state.seats[winnerSeat].displayName} hết bài thắng Ván #${state.roundNumber} (+${pointsEarned} điểm • Tổng ${totalScoreAfter}/500)!`,
      winnerSeat,
      now,
    );
  }
}

function executeCardPlay(
  state: UnoEngineState,
  actorSeat: number,
  cardId: string,
  chosenColor: CardColor | undefined,
  callUnoFlag: boolean | undefined,
  rng: () => number,
  now: number,
): void {
  const playerCount = state.seats.length;
  const actor = state.seats[actorSeat];
  const cardIndex = actor.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    throw new UnoEngineError("CARD_NOT_IN_HAND", "Lá bài không có trên tay bạn.");
  }

  const card = actor.hand[cardIndex];
  const topDiscard = state.discardPile[state.discardPile.length - 1];
  if (!isCardPlayable(card, state.activeColor, topDiscard)) {
    throw new UnoEngineError(
      "CARD_UNPLAYABLE",
      "Lá bài này không cùng màu hoặc cùng số/ký hiệu với bài trên bàn.",
    );
  }

  if ((card.value === "wild" || card.value === "wild_draw4") && !isValidCardColor(chosenColor)) {
    throw new UnoEngineError("CHOSEN_COLOR_REQUIRED", "Vui lòng chọn màu mới cho lá Đổi Màu.");
  }

  if (state.activeColor === "pending") {
    throw new UnoEngineError("INITIAL_COLOR_PENDING", "Vui lòng chọn màu mở màn trước khi đánh bài.");
  }

  const previousActiveColor = state.activeColor;
  const handBeforePlay = actor.hand.filter((c) => c.id !== card.id);

  // Starting/completing a play closes any previous player's UNO catch window
  if (state.unoVulnerableSeat !== null && state.unoVulnerableSeat !== actorSeat) {
    state.unoVulnerableSeat = null;
  }

  // Remove played card & place onto discard pile
  actor.hand.splice(cardIndex, 1);
  state.discardPile.push(card);
  state.drawnCardId = null;

  const declaredUno = Boolean(callUnoFlag || actor.unoArmed);
  actor.unoArmed = false;

  // Check immediate round victory (0 cards left)
  if (actor.hand.length === 0) {
    actor.hasCalledUno = false;
    if (card.value === "wild" || card.value === "wild_draw4") {
      state.activeColor = chosenColor!;
    } else {
      state.activeColor = card.color as CardColor;
    }
    finalizeRoundWin(state, actorSeat, card, rng, now);
    return;
  }

  // Evaluate UNO! status when dropping to exactly 1 card
  if (actor.hand.length === 1) {
    if (declaredUno) {
      actor.hasCalledUno = true;
      state.unoVulnerableSeat = null;
      pushEvent(
        state,
        "uno_call",
        `🔴 ${actor.displayName} hô UNO! (còn 1 lá)`,
        actorSeat,
        now,
      );
    } else {
      actor.hasCalledUno = false;
      state.unoVulnerableSeat = actorSeat;
    }
  } else {
    actor.hasCalledUno = false;
  }

  // Resolve card action
  if (card.value === "wild") {
    const nextColor = chosenColor!;
    state.activeColor = nextColor;
    state.turnPhase = "play_or_draw";
    state.currentSeat = stepSeat(actorSeat, state.direction, playerCount);
    pushEvent(
      state,
      "wild",
      `🌈 ${actor.displayName} đánh Đổi Màu → chọn màu ${UNO_COLOR_NAMES_VI[nextColor]}!`,
      actorSeat,
      now,
    );
    return;
  }

  if (card.value === "wild_draw4") {
    const nextColor = chosenColor!;
    const wasBluffing = handBeforePlay.some((c) => c.color === previousActiveColor);
    const victimSeat = stepSeat(actorSeat, state.direction, playerCount);
    state.activeColor = nextColor;
    state.currentSeat = victimSeat;
    state.turnPhase = "awaiting_w4_challenge";
    state.pendingWild4 = {
      playedBySeat: actorSeat,
      victimSeat,
      previousColor: previousActiveColor,
      chosenColor: nextColor,
      wasBluffing,
    };
    pushEvent(
      state,
      "wild4",
      `⚡ ${actor.displayName} tung Đổi Màu +4 (${UNO_COLOR_NAMES_VI[nextColor]}) vào ${state.seats[victimSeat].displayName}!`,
      actorSeat,
      now,
    );
    return;
  }

  // Colored card updates activeColor
  state.activeColor = card.color as CardColor;
  state.turnPhase = "play_or_draw";

  if (card.value === "skip") {
    const skippedSeat = stepSeat(actorSeat, state.direction, playerCount);
    state.currentSeat = stepSeat(actorSeat, state.direction, playerCount, 2);
    pushEvent(
      state,
      "skip",
      `⊘ ${actor.displayName} cấm lượt ${state.seats[skippedSeat].displayName}!`,
      actorSeat,
      now,
    );
    return;
  }

  if (card.value === "reverse") {
    state.direction = (state.direction === 1 ? -1 : 1) as TurnDirection;
    if (playerCount === 2) {
      // Official 2-player Reverse rule: acts directly as Skip, actor plays again!
      state.currentSeat = actorSeat;
      pushEvent(
        state,
        "reverse",
        `⇄ ${actor.displayName} đánh Đổi Chiều (2 người = Cấm Lượt) và đi tiếp!`,
        actorSeat,
        now,
      );
    } else {
      state.currentSeat = stepSeat(actorSeat, state.direction, playerCount);
      pushEvent(
        state,
        "reverse",
        `⇄ ${actor.displayName} đảo chiều vòng đánh!`,
        actorSeat,
        now,
      );
    }
    return;
  }

  if (card.value === "draw2") {
    const victimSeat = stepSeat(actorSeat, state.direction, playerCount);
    const victim = state.seats[victimSeat];
    const penalty = drawCardsFromPiles(state, 2, rng);
    victim.hand.push(...penalty);
    victim.hasCalledUno = false;
    victim.unoArmed = false;
    if (state.unoVulnerableSeat === victimSeat) {
      state.unoVulnerableSeat = null;
    }
    state.currentSeat = stepSeat(actorSeat, state.direction, playerCount, 2);
    pushEvent(
      state,
      "draw2",
      `🔥 ${actor.displayName} đánh +2 khiến ${victim.displayName} rút ${penalty.length} lá và mất lượt!`,
      actorSeat,
      now,
    );
    return;
  }

  // Standard 0..9 number card
  state.currentSeat = stepSeat(actorSeat, state.direction, playerCount);
  pushEvent(
    state,
    "play",
    `🃏 ${actor.displayName} đánh ${cardLabelVi(card)}.`,
    actorSeat,
    now,
  );
}

export function applyUnoAction(
  prevState: UnoEngineState,
  actorSeat: number,
  action: UnoEngineAction,
  options?: { rng?: () => number; now?: number },
): UnoEngineState {
  const rng = options?.rng ?? Math.random;
  const now = options?.now ?? Date.now();
  const state: UnoEngineState = structuredClone(prevState);

  if (state.status !== "playing") {
    throw new UnoEngineError("MATCH_NOT_ACTIVE", "Ván bài hiện không ở trạng thái đang chơi.");
  }
  const playerCount = state.seats.length;
  if (actorSeat < 0 || actorSeat >= playerCount) {
    throw new UnoEngineError("INVALID_SEAT", "Vị trí ghế ngồi không hợp lệ.");
  }
  const actor = state.seats[actorSeat];

  // Out-of-turn / anytime UNO! call & Catch UNO! checks
  if (action.type === "call_uno") {
    if (state.unoVulnerableSeat === actorSeat && actor.hand.length === 1) {
      state.unoVulnerableSeat = null;
      actor.hasCalledUno = true;
      actor.unoArmed = false;
      pushEvent(
        state,
        "uno_call",
        `🔴 ${actor.displayName} kịp hô UNO!`,
        actorSeat,
        now,
      );
      return state;
    }
    if (
      state.currentSeat === actorSeat &&
      actor.hand.length === 2 &&
      (state.turnPhase === "play_or_draw" || state.turnPhase === "drawn_playable")
    ) {
      actor.unoArmed = true;
      pushEvent(
        state,
        "uno_call",
        `🔴 ${actor.displayName} chuẩn bị hô UNO!`,
        actorSeat,
        now,
      );
      return state;
    }
    throw new UnoEngineError("UNO_NOT_APPLICABLE", "Bạn chỉ có thể hô UNO khi sắp hoặc vừa còn 1 lá bài.");
  }

  if (action.type === "catch_uno") {
    const targetSeat = action.targetSeat;
    if (
      state.unoVulnerableSeat === null ||
      state.unoVulnerableSeat !== targetSeat ||
      targetSeat === actorSeat
    ) {
      throw new UnoEngineError("UNO_CATCH_CLOSED", "Đối thủ đã hô UNO hoặc hết thời điểm bắt lỗi.");
    }
    if (state.mode === "2v2" && state.seats[targetSeat].team === actor.team) {
      throw new UnoEngineError("CANNOT_CATCH_TEAMMATE", "Không thể bắt lỗi UNO đồng đội cùng phe.");
    }
    const victim = state.seats[targetSeat];
    const penalty = drawCardsFromPiles(state, 2, rng);
    victim.hand.push(...penalty);
    victim.hasCalledUno = false;
    victim.unoArmed = false;
    state.unoVulnerableSeat = null;
    actor.unoCatches += 1;
    pushEvent(
      state,
      "uno_catch",
      `🚨 ${actor.displayName} đã bắt lỗi quên hô UNO của ${victim.displayName} (+${penalty.length} lá)!`,
      actorSeat,
      now,
    );
    return state;
  }

  // Initial Wild starting color choice
  if (action.type === "choose_initial_color") {
    if (state.turnPhase !== "choose_initial_color" || state.currentSeat !== actorSeat) {
      throw new UnoEngineError("NOT_YOUR_TURN", "Chưa đến lượt bạn chọn màu mở màn.");
    }
    if (!isValidCardColor(action.chosenColor)) {
      throw new UnoEngineError("INVALID_COLOR", "Màu đã chọn không hợp lệ.");
    }
    state.activeColor = action.chosenColor;
    state.turnPhase = "play_or_draw";
    pushEvent(
      state,
      "wild",
      `🎨 ${actor.displayName} chọn màu ${UNO_COLOR_NAMES_VI[action.chosenColor]} và bắt đầu lượt đánh!`,
      actorSeat,
      now,
    );
    return state;
  }

  // Wild +4 Challenge / Accept phase
  if (action.type === "challenge_w4") {
    if (
      state.turnPhase !== "awaiting_w4_challenge" ||
      !state.pendingWild4 ||
      state.pendingWild4.victimSeat !== actorSeat
    ) {
      throw new UnoEngineError("NO_PENDING_CHALLENGE", "Hiện không có lượt Thách thức +4 dành cho bạn.");
    }
    const pending = state.pendingWild4;
    const bluffer = state.seats[pending.playedBySeat];
    const victim = state.seats[pending.victimSeat];

    state.pendingWild4 = null;
    state.activeColor = pending.chosenColor;
    state.turnPhase = "play_or_draw";
    state.unoVulnerableSeat = null;

    if (!action.challenge) {
      const drawn = drawCardsFromPiles(state, 4, rng);
      victim.hand.push(...drawn);
      victim.hasCalledUno = false;
      victim.unoArmed = false;
      state.currentSeat = stepSeat(pending.victimSeat, state.direction, playerCount);
      state.lastChallengeVerdict = {
        accepted: true,
        challenged: false,
        wasBluffing: null,
        playedBySeat: pending.playedBySeat,
        victimSeat: pending.victimSeat,
        penaltySeat: pending.victimSeat,
        penaltyCards: drawn.length,
        previousColor: pending.previousColor,
        chosenColor: pending.chosenColor,
        timestamp: now,
      };
      pushEvent(
        state,
        "accept_w4",
        `🃏 ${victim.displayName} chấp nhận rút ${drawn.length} lá và nhường lượt.`,
        actorSeat,
        now,
      );
      return state;
    }

    // Victim chose to CHALLENGE!
    if (pending.wasBluffing) {
      // Guilty! Bluffer draws 4 cards, challenger keeps their normal turn!
      const drawn = drawCardsFromPiles(state, 4, rng);
      bluffer.hand.push(...drawn);
      bluffer.hasCalledUno = false;
      bluffer.unoArmed = false;
      victim.challengesWon += 1;
      state.currentSeat = pending.victimSeat;
      state.lastChallengeVerdict = {
        accepted: false,
        challenged: true,
        wasBluffing: true,
        playedBySeat: pending.playedBySeat,
        victimSeat: pending.victimSeat,
        penaltySeat: pending.playedBySeat,
        penaltyCards: drawn.length,
        previousColor: pending.previousColor,
        chosenColor: pending.chosenColor,
        timestamp: now,
      };
      pushEvent(
        state,
        "challenge_win",
        `⚡ BẮT TRÚNG ĐÁNH LÁO! ${bluffer.displayName} vẫn còn bài màu ${UNO_COLOR_NAMES_VI[pending.previousColor]} → phạt rút ${drawn.length} lá! Đến lượt ${victim.displayName}!`,
        actorSeat,
        now,
      );
      return state;
    }

    // Innocent! Challenger draws 6 cards and loses their turn!
    const drawn = drawCardsFromPiles(state, 6, rng);
    victim.hand.push(...drawn);
    victim.hasCalledUno = false;
    victim.unoArmed = false;
    state.currentSeat = stepSeat(pending.victimSeat, state.direction, playerCount);
    state.lastChallengeVerdict = {
      accepted: false,
      challenged: true,
      wasBluffing: false,
      playedBySeat: pending.playedBySeat,
      victimSeat: pending.victimSeat,
      penaltySeat: pending.victimSeat,
      penaltyCards: drawn.length,
      previousColor: pending.previousColor,
      chosenColor: pending.chosenColor,
      timestamp: now,
    };
    pushEvent(
      state,
      "challenge_fail",
      `💥 THÁCH THỨC THẤT BẠI! ${bluffer.displayName} đánh +4 hợp lệ (không có màu ${UNO_COLOR_NAMES_VI[pending.previousColor]}) → ${victim.displayName} rút ${drawn.length} lá và mất lượt!`,
      actorSeat,
      now,
    );
    return state;
  }

  // Normal turn checks
  if (state.currentSeat !== actorSeat) {
    throw new UnoEngineError("NOT_YOUR_TURN", "Chưa tới lượt đánh của bạn.");
  }

  if (action.type === "play") {
    if (state.turnPhase !== "play_or_draw") {
      throw new UnoEngineError(
        "INVALID_PHASE",
        state.turnPhase === "drawn_playable"
          ? "Bạn vừa rút bài — hãy chọn Đánh lá vừa rút hoặc Bỏ lượt."
          : "Không thể đánh bài ở bước hiện tại.",
      );
    }
    executeCardPlay(
      state,
      actorSeat,
      action.cardId,
      action.chosenColor,
      action.callUno,
      rng,
      now,
    );
    return state;
  }

  if (action.type === "draw") {
    if (state.turnPhase !== "play_or_draw") {
      throw new UnoEngineError("INVALID_PHASE", "Bạn không thể rút thêm bài lúc này.");
    }
    state.unoVulnerableSeat = null;
    actor.unoArmed = false;
    actor.hasCalledUno = false;

    const drawnList = drawCardsFromPiles(state, 1, rng);
    if (drawnList.length === 0) {
      state.currentSeat = stepSeat(actorSeat, state.direction, playerCount);
      pushEvent(
        state,
        "pass",
        `⏭️ Nọc bài đã cạn — ${actor.displayName} qua lượt.`,
        actorSeat,
        now,
      );
      return state;
    }

    const drawnCard = drawnList[0];
    actor.hand.push(drawnCard);
    const topDiscard = state.discardPile[state.discardPile.length - 1];

    if (isCardPlayable(drawnCard, state.activeColor, topDiscard)) {
      state.turnPhase = "drawn_playable";
      state.drawnCardId = drawnCard.id;
      pushEvent(
        state,
        "draw",
        `📥 ${actor.displayName} rút 1 lá có thể đánh ngay...`,
        actorSeat,
        now,
      );
      return state;
    }

    state.turnPhase = "play_or_draw";
    state.drawnCardId = null;
    state.currentSeat = stepSeat(actorSeat, state.direction, playerCount);
    pushEvent(
      state,
      "draw",
      `📥 ${actor.displayName} rút 1 lá và chuyển lượt.`,
      actorSeat,
      now,
    );
    return state;
  }

  if (action.type === "play_drawn") {
    if (state.turnPhase !== "drawn_playable" || !state.drawnCardId) {
      throw new UnoEngineError("NO_DRAWN_PLAYABLE", "Không có lá vừa rút đang chờ đánh.");
    }
    executeCardPlay(
      state,
      actorSeat,
      state.drawnCardId,
      action.chosenColor,
      action.callUno,
      rng,
      now,
    );
    return state;
  }

  if (action.type === "pass_drawn") {
    if (state.turnPhase !== "drawn_playable") {
      throw new UnoEngineError("NO_DRAWN_PLAYABLE", "Bạn chưa rút bài ở lượt này.");
    }
    actor.unoArmed = false;
    state.drawnCardId = null;
    state.turnPhase = "play_or_draw";
    state.currentSeat = stepSeat(actorSeat, state.direction, playerCount);
    pushEvent(
      state,
      "pass",
      `⏭️ ${actor.displayName} giữ lá vừa rút và bỏ lượt.`,
      actorSeat,
      now,
    );
    return state;
  }

  throw new UnoEngineError("UNKNOWN_ACTION", "Thao tác UNO không hợp lệ.");
}
