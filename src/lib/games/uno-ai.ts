import {
  cardPointValue,
  getExpectedActorSeat,
  isCardPlayable,
  stepSeat,
  UNO_COLORS,
  type BotDifficulty,
  type CardColor,
  type UnoCard,
  type UnoEngineAction,
  type UnoEngineState,
} from "./uno-engine.ts";

function pickDominantColor(
  hand: readonly UnoCard[],
  teammateHand?: readonly UnoCard[],
): CardColor {
  const counts: Record<CardColor, number> = {
    red: 0,
    yellow: 0,
    green: 0,
    blue: 0,
  };
  for (const c of hand) {
    if (c.color !== "wild") {
      counts[c.color] += 2;
    }
  }
  if (teammateHand) {
    for (const c of teammateHand) {
      if (c.color !== "wild") {
        counts[c.color] += teammateHand.length <= 2 ? 3 : 1;
      }
    }
  }
  let best: CardColor = "red";
  let bestScore = -1;
  for (const col of UNO_COLORS) {
    if (counts[col] > bestScore) {
      bestScore = counts[col];
      best = col;
    }
  }
  return best;
}

export function chooseOpportunisticUnoCatch(
  state: UnoEngineState,
  rng: () => number = Math.random,
): { catcherSeat: number; targetSeat: number } | null {
  if (state.status !== "playing" || state.unoVulnerableSeat === null) {
    return null;
  }
  const targetSeat = state.unoVulnerableSeat;
  const victim = state.seats[targetSeat];
  if (!victim) return null;

  for (const seatObj of state.seats) {
    if (seatObj.type !== "bot" || seatObj.seat === targetSeat) continue;
    if (state.mode === "2v2" && seatObj.team === victim.team) continue;
    const diff = seatObj.botDifficulty ?? "normal";
    const catchProb = diff === "hard" ? 0.95 : diff === "normal" ? 0.65 : 0.25;
    if (rng() < catchProb) {
      return { catcherSeat: seatObj.seat, targetSeat };
    }
  }
  return null;
}

export function chooseBotUnoAction(
  state: UnoEngineState,
  botSeat: number,
  rng: () => number = Math.random,
): UnoEngineAction {
  const actor = state.seats[botSeat];
  const difficulty: BotDifficulty = actor?.botDifficulty ?? "normal";
  const playerCount = state.seats.length;
  const teammateHand =
    state.mode === "2v2"
      ? state.seats[(botSeat + 2) % playerCount]?.hand
      : undefined;

  if (state.turnPhase === "choose_initial_color") {
    return {
      type: "choose_initial_color",
      chosenColor: pickDominantColor(actor.hand, teammateHand),
    };
  }

  if (state.turnPhase === "awaiting_w4_challenge" && state.pendingWild4) {
    const blufferCards = state.seats[state.pendingWild4.playedBySeat]?.hand.length ?? 0;
    let shouldChallenge = false;
    if (difficulty === "easy") {
      shouldChallenge = rng() < 0.12;
    } else if (difficulty === "normal") {
      shouldChallenge = rng() < 0.35;
    } else {
      const prob = blufferCards >= 5 ? 0.68 : blufferCards >= 3 ? 0.35 : 0.12;
      shouldChallenge = rng() < prob;
    }
    return { type: "challenge_w4", challenge: shouldChallenge };
  }

  const willCallUno =
    actor.hand.length === 2
      ? difficulty === "hard"
        ? true
        : difficulty === "normal"
          ? rng() < 0.96
          : rng() < 0.75
      : false;

  if (state.turnPhase === "drawn_playable" && state.drawnCardId) {
    const drawnCard = actor.hand.find((c) => c.id === state.drawnCardId);
    if (!drawnCard) return { type: "pass_drawn" };
    const isWild = drawnCard.value === "wild" || drawnCard.value === "wild_draw4";
    return {
      type: "play_drawn",
      chosenColor: isWild ? pickDominantColor(actor.hand, teammateHand) : undefined,
      callUno: willCallUno,
    };
  }

  const topDiscard = state.discardPile[state.discardPile.length - 1];
  const playable = actor.hand.filter((c) =>
    isCardPlayable(c, state.activeColor, topDiscard),
  );

  if (playable.length === 0) {
    return { type: "draw" };
  }

  // Easy AI: random legal card
  if (difficulty === "easy") {
    const chosen = playable[Math.floor(rng() * playable.length)];
    const isWild = chosen.value === "wild" || chosen.value === "wild_draw4";
    return {
      type: "play",
      cardId: chosen.id,
      chosenColor: isWild ? UNO_COLORS[Math.floor(rng() * UNO_COLORS.length)] : undefined,
      callUno: willCallUno,
    };
  }

  const nextSeat = stepSeat(botSeat, state.direction, playerCount);
  const nextPlayer = state.seats[nextSeat];
  const nextIsTeammate = state.mode === "2v2" && nextPlayer?.team === actor.team;
  const nextDanger = !nextIsTeammate && (nextPlayer?.hand.length ?? 7) <= 2;
  const hasMatchingColor = actor.hand.some((c) => c.color === state.activeColor);

  const scored = playable.map((card) => {
    let score = cardPointValue(card);

    if (card.value === "wild") {
      score = nextDanger ? 14 : -15;
    } else if (card.value === "wild_draw4") {
      if (hasMatchingColor) {
        // Avoid illegal bluffing on hard unless desperate against 1-card opponent
        score = difficulty === "hard" ? (nextDanger && !nextIsTeammate ? 18 : -60) : -25;
      } else {
        score = nextIsTeammate ? -45 : nextDanger ? 95 : 8;
      }
    } else if (card.value === "draw2" || card.value === "skip") {
      if (nextIsTeammate && difficulty === "hard") {
        score -= 35;
      } else if (nextDanger) {
        score += 70;
      } else {
        score += 12;
      }
    } else if (card.value === "reverse") {
      if (playerCount === 2) {
        score += nextDanger ? 72 : 25;
      } else if (nextDanger && difficulty === "hard") {
        score += 40;
      }
    }

    if (card.color === state.activeColor) {
      score += 6;
    }
    return { card, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0].card;
  const isWild = best.value === "wild" || best.value === "wild_draw4";

  return {
    type: "play",
    cardId: best.id,
    chosenColor: isWild ? pickDominantColor(actor.hand, teammateHand) : undefined,
    callUno: willCallUno,
  };
}

export function isBotTurn(state: UnoEngineState): boolean {
  if (state.status !== "playing") return false;
  const seatIdx = getExpectedActorSeat(state);
  return state.seats[seatIdx]?.type === "bot";
}
