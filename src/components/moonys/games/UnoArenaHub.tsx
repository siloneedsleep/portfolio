"use client";

import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  DoorOpen,
  Eye,
  Flag,
  Layers,
  Play,
  Plus,
  Repeat,
  Scale,
  SkipForward,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { stripEmoji, UnoEmoteIcon } from "@/components/nocturne";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { ShareRoomInviteButton } from "@/src/components/moonys/games/ShareRoomInviteButton";
import {
  UNO_GLOW_HEX,
  UNO_HEX,
  UnoCardBack,
  UnoCardFace,
} from "@/src/components/moonys/games/UnoCard";
import { UnoColorWheel } from "@/src/components/moonys/games/UnoColorWheel";
import { UnoLogoEmblem } from "@/src/components/moonys/games/UnoLogoEmblem";
import type { CardColor, UnoCard, UnoTableEvent } from "@/src/lib/games/uno-engine";
import type { SanitizedSeatView, SanitizedUnoRoomView } from "@/src/lib/games/uno-store";
import { isSfxMuted, setSfxMuted, unoSfx } from "@/src/lib/games/uno-sfx";

const TURN_MS = 20_000;
const EMOTES = [
  "\uD83D\uDE02",
  "\uD83D\uDE31",
  "\uD83D\uDD25",
  "\uD83D\uDC80",
  "\uD83D\uDC4F",
  "\uD83D\uDE0E",
] as const;
const EMOTE_ARIA_VI: Record<string, string> = {
  "\uD83D\uDE02": "Cười",
  "\uD83D\uDE31": "Bất ngờ",
  "\uD83D\uDD25": "Cháy",
  "\uD83D\uDC80": "Toang",
  "\uD83D\uDC4F": "Vỗ tay",
  "\uD83D\uDE0E": "Ngầu",
};
const COLOR_VI: Record<CardColor, string> = {
  red: "Đỏ",
  yellow: "Vàng",
  green: "Xanh Lá",
  blue: "Xanh Dương",
};
const DIFF_VI = { easy: "Dễ", normal: "Thường", hard: "Khó" } as const;

type StateResponse =
  | { ok: true; unchanged: true; version: number; serverNow: number }
  | { ok: true; unchanged: false; room: SanitizedUnoRoomView };

type PendingWild =
  | { kind: "play"; cardId: string; callUno: boolean }
  | { kind: "play_drawn"; callUno: boolean };

async function post<T>(url: string, body: unknown = {}): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(data.error || "Thao tác thất bại.");
  return data;
}

function sfxForEvent(ev: UnoTableEvent): void {
  switch (ev.kind) {
    case "play":
    case "skip":
    case "wild":
      unoSfx.playCard();
      break;
    case "draw":
    case "pass":
      unoSfx.drawCard();
      break;
    case "reverse":
      unoSfx.reverse();
      break;
    case "draw2":
    case "wild4":
    case "uno_catch":
    case "timeout":
      unoSfx.penalty();
      break;
    case "challenge_win":
    case "challenge_fail":
      unoSfx.challenge();
      break;
    case "uno_call":
      unoSfx.unoCall();
      break;
    case "round_win":
    case "match_win":
      unoSfx.victory();
      break;
    default:
      break;
  }
}

function seatPosition(relative: number, count: number): "bottom" | "left" | "top" | "right" {
  if (relative === 0) return "bottom";
  if (count === 2) return "top";
  if (count === 3) return relative === 1 ? "left" : "right";
  return (["bottom", "left", "top", "right"] as const)[relative];
}

function TimerRing({ remainingMs, size = 50 }: { remainingMs: number; size?: number }) {
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const frac = Math.max(0, Math.min(1, remainingMs / TURN_MS));
  const tone = frac > 0.5 ? "#FFD400" : frac > 0.25 ? "#FF9F0A" : "#FF3B30";
  return (
    <svg className="uno-timer-ring" width={size} height={size} aria-hidden="true">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.16)" strokeWidth={3} fill="none" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={tone}
        strokeWidth={3.5}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - frac)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

function SeatBadge({
  seat,
  position,
  isTurn,
  remainingMs,
  is2v2,
  vulnerable,
  canCatch,
  onCatch,
}: {
  seat: SanitizedSeatView;
  position: string;
  isTurn: boolean;
  remainingMs: number;
  is2v2: boolean;
  vulnerable: boolean;
  canCatch: boolean;
  onCatch: () => void;
}) {
  const showMini = Math.min(seat.cardCount, 7);
  return (
    <div className="uno-seat" data-pos={position} data-turn={isTurn ? "true" : undefined}>
      {seat.emote ? (
        <span
          className="uno-emote-bubble inline-flex items-center justify-center rounded-full border border-white/25 bg-[#19080A] p-1.5 text-[#EDEDEF] shadow-lg"
          aria-live="polite"
        >
          <UnoEmoteIcon emoteId={seat.emote.emote} size={16} />
        </span>
      ) : null}
      <div className="uno-seat-row">
        <div className="uno-seat-avatar">
          {isTurn ? <TimerRing remainingMs={remainingMs} size={46} /> : null}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={seat.avatarUrl} alt="" width={36} height={36} />
        </div>
        <div className="uno-seat-info">
          <strong className={seat.isRoyalGold ? "uno-royal" : undefined}>{seat.displayName}</strong>
          <span className="uno-seat-sub">
            {seat.type === "bot" && seat.botDifficulty ? `Bot ${DIFF_VI[seat.botDifficulty]} · ` : ""}
            {is2v2 ? `Đội ${seat.team === 0 ? "A" : "B"} · ` : ""}
            <span className="mapp-mono">{seat.cardCount} lá</span>
            {seat.score > 0 ? <span className="mapp-mono"> · {seat.score}đ</span> : null}
          </span>
        </div>
        {seat.hasCalledUno && seat.cardCount === 1 ? <span className="uno-uno-tag">UNO!</span> : null}
      </div>

      <div className="uno-seat-hand" aria-hidden="true">
        {seat.cards && seat.isTeammateHand
          ? seat.cards.slice(0, 8).map((c) => <UnoCardFace key={c.id} card={c} size="xs" />)
          : Array.from({ length: showMini }, (_, i) => <UnoCardBack key={i} size="xs" />)}
      </div>

      {seat.isTeammateHand ? (
        <span className="uno-team-tag inline-flex items-center gap-1">
          <Users size={10} strokeWidth={1.5} aria-hidden="true" />
          <span>Bài đồng đội</span>
        </span>
      ) : null}

      {vulnerable && canCatch ? (
        <button type="button" className="uno-catch-btn inline-flex items-center gap-1" onClick={onCatch}>
          <AlertTriangle size={12} strokeWidth={1.75} aria-hidden="true" />
          <span>Bắt Lỗi UNO!</span>
        </button>
      ) : null}
    </div>
  );
}

export function UnoArenaHub({ roomId, viewerUserId }: { roomId: string; viewerUserId: string }) {
  const router = useRouter();
  const [room, setRoom] = useState<SanitizedUnoRoomView | null>(null);
  const seatedPlayers = room
    ? Math.max(1, room.lobbySeats.filter((s) => s.occupied).length)
    : 1;
  useDiscordPresence({
    details: "UNO Cổ Điển 1:1",
    state: room?.status === "playing" ? "Đang đấu bài trực tiếp" : "Đang chờ trong phòng",
    partySize: [seatedPlayers, room?.maxPlayers ?? 4],
  });

  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(true);
  const [pendingWild, setPendingWild] = useState<PendingWild | null>(null);
  const [armUno, setArmUno] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [copied, setCopied] = useState(false);

  const versionRef = useRef<number | undefined>(undefined);
  const offsetRef = useRef(0);
  const seenEventsRef = useRef<Set<string> | null>(null);
  const inflightRef = useRef(false);

  const applyRoom = useCallback((next: SanitizedUnoRoomView) => {
    offsetRef.current = next.serverNow - Date.now();
    versionRef.current = next.version;
    const evs = next.game?.events ?? [];
    if (seenEventsRef.current === null) {
      seenEventsRef.current = new Set(evs.map((e) => e.id));
    } else {
      for (const e of evs) {
        if (!seenEventsRef.current.has(e.id)) {
          seenEventsRef.current.add(e.id);
          sfxForEvent(e);
        }
      }
    }
    setRoom(next);
  }, []);

  const poll = useCallback(async () => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    try {
      const q = versionRef.current !== undefined ? `?sinceVersion=${versionRef.current}` : "";
      const res = await fetch(`/moonys/api/games/uno/${roomId}${q}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StateResponse & { error?: string };
      if (!res.ok) {
        if (res.status === 404) setFatal(data.error || "Phòng không tồn tại hoặc đã đóng.");
        return;
      }
      if (data.unchanged) {
        offsetRef.current = data.serverNow - Date.now();
      } else {
        applyRoom(data.room);
      }
    } catch {
      return;
    } finally {
      inflightRef.current = false;
    }
  }, [roomId, applyRoom]);

  useEffect(() => {
    setMuted(isSfxMuted());
    void poll();
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, 900);
    const tick = window.setInterval(() => setNow(Date.now()), 250);
    return () => {
      window.clearInterval(id);
      window.clearInterval(tick);
    };
  }, [poll]);

  const act = useCallback(
    async (body: Record<string, unknown>) => {
      setBusy(true);
      setError(null);
      try {
        const data = await post<{ room: SanitizedUnoRoomView }>(
          `/moonys/api/games/uno/${roomId}/action`,
          body,
        );
        applyRoom(data.room);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Thao tác thất bại.");
        versionRef.current = undefined;
        void poll();
      } finally {
        setBusy(false);
      }
    },
    [roomId, applyRoom, poll],
  );

  const lobbyCall = useCallback(
    async (path: "join" | "start" | "leave", body: Record<string, unknown> = {}) => {
      setBusy(true);
      setError(null);
      try {
        const data = await post<{ room?: SanitizedUnoRoomView; closed?: boolean }>(
          `/moonys/api/games/uno/${roomId}/${path}`,
          body,
        );
        if (path === "leave") {
          router.push("/moonys/games/uno");
          return;
        }
        if (data.room) applyRoom(data.room);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Thao tác thất bại.");
      } finally {
        setBusy(false);
      }
    },
    [roomId, router, applyRoom],
  );

  const serverNow = now + offsetRef.current;
  const game = room?.game ?? null;
  const mySeat = room?.viewerSeat ?? -1;
  const me = game && mySeat >= 0 ? game.seats[mySeat] : null;
  const myHand: UnoCard[] = me?.cards ?? [];
  const playable = useMemo(() => new Set(game?.playableCardIds ?? []), [game?.playableCardIds]);
  const isMyAction = Boolean(
    game && mySeat >= 0 && game.expectedActorSeat === mySeat && room?.status === "playing",
  );
  const remainingMs = room ? Math.max(0, room.turnDeadline - serverNow) : 0;
  const activeHex =
    game && game.activeColor !== "pending" ? UNO_GLOW_HEX[game.activeColor] : "#FFD400";

  useEffect(() => {
    if (!isMyAction) setArmUno(false);
  }, [isMyAction]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
    if (!next) unoSfx.tick();
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      return;
    }
  };

  const playCard = (card: UnoCard) => {
    if (!isMyAction || busy || game?.turnPhase !== "play_or_draw" || !playable.has(card.id)) return;
    const callUno = armUno || (me?.unoArmed ?? false);
    if (card.color === "wild") {
      setPendingWild({ kind: "play", cardId: card.id, callUno });
      return;
    }
    void act({ type: "play", cardId: card.id, callUno });
  };

  const playDrawn = () => {
    if (!game?.drawnCardId) return;
    const drawn = myHand.find((c) => c.id === game.drawnCardId);
    const callUno = armUno || (me?.unoArmed ?? false);
    if (drawn?.color === "wild") {
      setPendingWild({ kind: "play_drawn", callUno });
      return;
    }
    void act({ type: "play_drawn", callUno });
  };

  const pickColor = (c: CardColor) => {
    const p = pendingWild;
    setPendingWild(null);
    if (!p) return;
    if (p.kind === "play") void act({ type: "play", cardId: p.cardId, chosenColor: c, callUno: p.callUno });
    else void act({ type: "play_drawn", chosenColor: c, callUno: p.callUno });
  };

  if (fatal) {
    return (
      <>
        <div className="uno-crimson-backdrop" aria-hidden="true" />
        <div className="uno-fatal">
          <UnoLogoEmblem size="md" />
          <h1 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Layers size={20} strokeWidth={1.5} aria-hidden="true" />
            <span>{fatal}</span>
          </h1>
          <Link href="/moonys/games/uno" className="uno-arcade-btn is-gold">
            Về Sảnh UNO
          </Link>
        </div>
      </>
    );
  }

  if (!room) {
    return (
      <>
        <div className="uno-crimson-backdrop" aria-hidden="true" />
        <div className="uno-fatal" role="status">
          <UnoLogoEmblem size="md" />
          <UnoCardBack size="md" className="uno-loading-card" />
          <p className="uno-muted-crimson">Đang kết nối bàn UNO {roomId}…</p>
        </div>
      </>
    );
  }

  const header = (
    <div className="uno-arena-head">
      <Link href="/moonys/games/uno" className="uno-back-link inline-flex items-center gap-1.5">
        <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Sảnh UNO</span>
      </Link>
      <div className="uno-arena-head-meta">
        <button type="button" className="uno-code-chip mapp-mono" onClick={() => void copyCode()}>
          <Copy size={12} strokeWidth={1.5} aria-hidden="true" /> {copied ? "Đã chép!" : roomId}
        </button>
        <span className="uno-head-pill">
          {room.mode === "2v2" ? "2v2" : room.maxPlayers === 2 ? "1:1" : "Cổ Điển"}
        </span>
        <span className="uno-head-pill">
          {room.format === "points500" ? "500đ" : "1 Ván"}
        </span>
        <span className={`uno-head-pill ${room.wager > 0 ? "is-gold" : ""}`}>
          {room.wager > 0 ? `${room.wager.toLocaleString("vi-VN")} MC` : "0đ"}
        </span>
        {room.spectatorCount > 0 ? (
          <span className="uno-head-pill">
            <Eye size={12} strokeWidth={1.5} aria-hidden="true" />
            <span>{room.spectatorCount}</span>
          </span>
        ) : null}
        <button
          type="button"
          className="uno-icon-btn"
          onClick={toggleMute}
          aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
          aria-pressed={!muted}
        >
          {muted ? <VolumeX size={15} strokeWidth={1.5} /> : <Volume2 size={15} strokeWidth={1.5} />}
        </button>
        <button
          type="button"
          className="uno-icon-btn"
          onClick={() => void lobbyCall("leave")}
          aria-label="Rời phòng"
          disabled={busy}
        >
          <DoorOpen size={15} strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );

  if (!game) {
    const isHost = room.hostUserId === viewerUserId;
    const seated = room.viewerSeat >= 0;
    const humans = room.lobbySeats.filter((s) => s.occupied && s.type === "human").length;
    const canStart = isHost && (room.autoFillBots || humans === room.maxPlayers) && humans >= 1;
    return (
      <>
        <div className="uno-crimson-backdrop" aria-hidden="true" />
        <div className="uno-arena">
          {header}
          {error ? (
            <div className="uno-alert" role="alert">
              {error}
            </div>
          ) : null}
          <section className="uno-waiting">
            <div className="uno-waiting-emblem">
              <UnoLogoEmblem size="md" />
            </div>
            <h1>
              Phòng chờ <span className="mapp-mono" style={{ color: "#FFD400" }}>#{roomId}</span>
            </h1>
            <p className="uno-muted-crimson">
              Chia sẻ mã phòng cho bạn bè.{" "}
              {room.autoFillBots
                ? `Ghế trống sẽ tự điền Bot ${DIFF_VI[room.botDifficulty]} khi bắt đầu.`
                : "Cần đủ người ngồi vào ghế để bắt đầu."}
            </p>
            <ul className="uno-waiting-seats" data-count={room.maxPlayers}>
              {room.lobbySeats.map((s) => (
                <li
                  key={s.seat}
                  data-team={room.mode === "2v2" ? s.team : undefined}
                  data-occupied={s.occupied ? "true" : undefined}
                >
                  {s.occupied ? (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.avatarUrl} alt="" width={52} height={52} />
                      <strong className={s.isRoyalGold ? "uno-royal" : undefined}>
                        {s.userId === room.hostUserId ? (
                          <Crown size={13} strokeWidth={1.5} aria-label="Chủ phòng" />
                        ) : null}{" "}
                        {s.displayName}
                      </strong>
                      {s.roleLabel ? <span className="uno-seat-sub">{stripEmoji(s.roleLabel)}</span> : null}
                    </>
                  ) : (
                    <button
                      type="button"
                      className="uno-empty-seat inline-flex items-center gap-1.5"
                      disabled={busy}
                      onClick={() => void lobbyCall("join", { preferredSeat: s.seat })}
                    >
                      {seated ? (
                        <>
                          <ArrowRightLeft size={13} strokeWidth={1.5} aria-hidden="true" />
                          <span>Đổi ghế</span>
                        </>
                      ) : (
                        <>
                          <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
                          <span>Ngồi vào</span>
                        </>
                      )}
                    </button>
                  )}
                  <span className="uno-seat-sub">
                    Ghế #{s.seat + 1}
                    {room.mode === "2v2" ? ` · Đội ${s.team === 0 ? "A" : "B"}` : ""}
                  </span>
                </li>
              ))}
            </ul>
            <div className="uno-waiting-actions">
              <ShareRoomInviteButton
                gameTitle="UNO Cổ Điển"
                roomId={roomId}
                roomPath={`/moonys/games/uno/${roomId}`}
              />
              {!seated ? (
                <button
                  type="button"
                  className="uno-arcade-btn is-white"
                  disabled={busy}
                  onClick={() => void lobbyCall("join")}
                >
                  Vào bàn chơi
                </button>
              ) : null}
              {isHost ? (
                <button
                  type="button"
                  className="uno-arcade-btn is-gold"
                  disabled={busy || !canStart}
                  onClick={() => void lobbyCall("start")}
                >
                  <Play size={16} strokeWidth={2} aria-hidden="true" />
                  <span>Bắt đầu ván</span>
                </button>
              ) : (
                <span className="uno-muted-crimson">Đang chờ chủ phòng {room.hostName} bắt đầu…</span>
              )}
            </div>
          </section>
        </div>
      </>
    );
  }

  const count = game.seats.length;
  const perspective = mySeat >= 0 ? mySeat : 0;
  const opponents = game.seats.filter((s) => s.seat !== mySeat || mySeat < 0);
  const vulnerable = game.unoVulnerableSeat;
  const canCatchSeat = (s: SanitizedSeatView) =>
    mySeat >= 0 &&
    vulnerable === s.seat &&
    s.seat !== mySeat &&
    !(room.mode === "2v2" && me && s.team === me.team);

  const needInitialColor = isMyAction && game.turnPhase === "choose_initial_color";
  const needChallenge = isMyAction && game.turnPhase === "awaiting_w4_challenge";
  const drawnPrompt = isMyAction && game.turnPhase === "drawn_playable";
  const canArmUno =
    isMyAction &&
    myHand.length === 2 &&
    !(me?.unoArmed ?? false) &&
    game.turnPhase !== "awaiting_w4_challenge";
  const canLateCall = mySeat >= 0 && vulnerable === mySeat && myHand.length === 1;
  const isUnoAlert = canArmUno || canLateCall;
  const ended = room.status === "round_over" || room.status === "finished";
  const summary = game.lastRoundSummary;
  const winnersSet = new Set(game.matchWinnerSeats);
  const iWon =
    room.status === "finished" &&
    mySeat >= 0 &&
    (winnersSet.has(mySeat) ||
      (room.mode === "2v2" &&
        me !== null &&
        game.seats.some((s) => winnersSet.has(s.seat) && s.team === me.team)));
  const myPayout =
    room.payoutSummary?.winners.find((w) => w.userId === viewerUserId)?.payout ?? 0;
  const handOverlap = myHand.length > 7 ? Math.min(48, (myHand.length - 7) * 4 + 20) : 12;

  const pickColorInitial = (c: CardColor) => {
    void act({ type: "choose_initial_color", chosenColor: c });
  };

  return (
    <>
      <div className="uno-crimson-backdrop" aria-hidden="true" />
      <div className="uno-arena uno-arena--live" style={{ ["--uno-active" as string]: activeHex }}>
        {header}
        {error ? (
          <div className="uno-alert" role="alert">
            {error}
          </div>
        ) : null}

        <section className="uno-table" aria-label="Bàn chơi UNO">
          <div className="uno-felt" aria-hidden="true">
            <div className="uno-felt-watermark">
              <UnoLogoEmblem size="lg" watermark />
            </div>
          </div>

          {opponents.map((s) => {
            const rel = (s.seat - perspective + count) % count;
            return (
              <SeatBadge
                key={s.seat}
                seat={s}
                position={seatPosition(rel, count)}
                isTurn={game.expectedActorSeat === s.seat && room.status === "playing"}
                remainingMs={remainingMs}
                is2v2={room.mode === "2v2"}
                vulnerable={vulnerable === s.seat}
                canCatch={canCatchSeat(s)}
                onCatch={() => void act({ type: "catch_uno", targetSeat: s.seat })}
              />
            );
          })}

          <div className="uno-center">
            <svg
              className="uno-direction-ring"
              data-dir={game.direction === 1 ? "cw" : "ccw"}
              viewBox="0 0 240 240"
              aria-label={game.direction === 1 ? "Chiều kim đồng hồ" : "Ngược chiều kim đồng hồ"}
            >
              <circle
                cx={120}
                cy={120}
                r={104}
                fill="none"
                stroke="var(--uno-active)"
                strokeOpacity={0.22}
                strokeWidth={5}
              />
              <circle
                cx={120}
                cy={120}
                r={104}
                fill="none"
                stroke="var(--uno-active)"
                strokeOpacity={0.82}
                strokeWidth={3}
                strokeDasharray="24 28"
                strokeLinecap="round"
              />
              <g transform={game.direction === 1 ? "" : "scale(-1 1) translate(-240 0)"}>
                <path
                  d="M116 7 L138 16 L116 25 Z"
                  fill="var(--uno-active)"
                  stroke="#11131C"
                  strokeWidth={2}
                />
                <path
                  d="M124 233 L102 224 L124 215 Z"
                  fill="var(--uno-active)"
                  stroke="#11131C"
                  strokeWidth={2}
                />
              </g>
            </svg>

            <div className="uno-center-stage">
              <div className="uno-piles">
                <button
                  type="button"
                  className="uno-draw-pile"
                  disabled={!isMyAction || busy || game.turnPhase !== "play_or_draw"}
                  onClick={() => void act({ type: "draw" })}
                  aria-label={`Rút bài (còn ${game.drawPileCount} lá)`}
                >
                  <UnoCardBack size="md" />
                  <span className="mapp-mono">{game.drawPileCount}</span>
                </button>
                <div className="uno-discard" aria-live="polite">
                  {game.topDiscards.slice(-3).map((c, i, arr) => (
                    <UnoCardFace
                      key={c.id}
                      card={c}
                      size="md"
                      className="uno-discard-card"
                      style={{
                        transform: `rotate(${(i - arr.length + 1) * 9 + 4}deg)`,
                        zIndex: i,
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="uno-color-medallion" aria-live="polite">
                <span
                  className="uno-color-orb"
                  style={{ background: activeHex }}
                  aria-hidden="true"
                />
                <span>
                  Màu hiện tại:{" "}
                  <strong style={{ color: activeHex }}>
                    {game.activeColor === "pending"
                      ? "Đang chọn…"
                      : COLOR_VI[game.activeColor]}
                  </strong>
                </span>
                <span className="uno-dir-label" aria-hidden="true">
                  {game.direction === 1 ? "↻" : "↺"}
                </span>
              </div>
            </div>

            {room.format === "points500" ? (
              <div className="uno-scoreline mapp-mono">
                Ván {game.roundNumber} · Mục tiêu {game.targetScore}
                {room.mode === "2v2"
                  ? ` · A ${game.teamScores[0]} – B ${game.teamScores[1]}`
                  : ""}
              </div>
            ) : null}
          </div>

          <ol className="uno-ticker" aria-label="Diễn biến bàn chơi">
            {game.events.slice(-2).reverse().map((e) => (
              <li key={e.id}>{stripEmoji(e.text)}</li>
            ))}
          </ol>
        </section>

        {mySeat >= 0 && me ? (
          <section
            className="uno-me"
            data-turn={isMyAction ? "true" : undefined}
            aria-label="Bài của bạn"
          >
            <div className="uno-me-bar">
              <div className="uno-me-id">
                {isMyAction ? <TimerRing remainingMs={remainingMs} size={36} /> : null}
                <span>
                  {isMyAction ? (
                    <strong className="uno-your-turn">Lượt của bạn!</strong>
                  ) : (
                    "Bài của bạn"
                  )}{" "}
                  <span className="mapp-mono uno-hand-count">
                    ({myHand.length} lá
                    {isMyAction ? ` · ${Math.ceil(remainingMs / 1000)}s` : ""})
                  </span>
                </span>
              </div>
              <div className="uno-me-actions">
                <button
                  type="button"
                  className="uno-oval-btn"
                  data-urgent={isUnoAlert ? "true" : undefined}
                  data-armed={armUno ? "true" : undefined}
                  disabled={!isUnoAlert && !armUno}
                  aria-pressed={armUno}
                  aria-label={canLateCall ? "Hô UNO ngay để tránh bị bắt lỗi" : "Hô UNO!"}
                  onClick={() => {
                    if (!isUnoAlert) return;
                    setArmUno(true);
                    void act({ type: "call_uno" });
                  }}
                >
                  <span>{armUno ? "ĐÃ HÔ UNO!" : canLateCall ? "UNO NGAY!" : "UNO!"}</span>
                </button>

                <div className="uno-emote-bar" role="group" aria-label="Biểu cảm">
                  {EMOTES.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => void act({ type: "emote", emoteId: em })}
                      aria-label={EMOTE_ARIA_VI[em] ?? "Biểu cảm"}
                      title={EMOTE_ARIA_VI[em] ?? "Biểu cảm"}
                    >
                      <UnoEmoteIcon emoteId={em} size={14} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {drawnPrompt ? (
              <div className="uno-drawn-bar" role="group" aria-label="Lá vừa rút có thể đánh">
                <span>Lá vừa rút đánh được</span>
                <button
                  type="button"
                  className="uno-arcade-btn is-gold"
                  disabled={busy}
                  onClick={playDrawn}
                  style={{ minBlockSize: 32, padding: "5px 12px", fontSize: 12.5 }}
                >
                  <Layers size={13} strokeWidth={1.75} aria-hidden="true" />
                  <span>Đánh lá vừa rút</span>
                </button>
                <button
                  type="button"
                  className="uno-rules-btn"
                  disabled={busy}
                  onClick={() => void act({ type: "pass_drawn" })}
                >
                  <SkipForward size={13} strokeWidth={1.5} aria-hidden="true" />
                  <span>Bỏ lượt</span>
                </button>
              </div>
            ) : null}

            <div className="uno-hand" style={{ ["--uno-overlap" as string]: `-${handOverlap}px` }}>
              {myHand.map((c, idx) => {
                const ok = playable.has(c.id);
                const highlight = drawnPrompt && c.id === game.drawnCardId;
                const fanAngle =
                  myHand.length <= 10 ? (idx - (myHand.length - 1) / 2) * 1.4 : 0;
                const fanLift = Math.abs(fanAngle) * 1.1;
                return (
                  <UnoCardFace
                    key={c.id}
                    card={c}
                    size="lg"
                    className="uno-hand-card"
                    playable={isMyAction && ok && game.turnPhase === "play_or_draw"}
                    selected={highlight}
                    dimmed={isMyAction && game.turnPhase === "play_or_draw" && !ok}
                    style={{
                      transform:
                        highlight || fanAngle === 0
                          ? undefined
                          : `rotate(${fanAngle.toFixed(2)}deg) translateY(${fanLift.toFixed(1)}px)`,
                    }}
                    onClick={() => playCard(c)}
                  />
                );
              })}
            </div>
          </section>
        ) : (
          <p className="uno-spectator-note uno-muted-crimson inline-flex items-center justify-center gap-1.5">
            <Eye size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Bạn đang xem trực tiếp với tư cách Khán giả.</span>
          </p>
        )}

        {needInitialColor && !pendingWild ? <UnoColorWheel onPick={pickColorInitial} /> : null}
        {pendingWild ? (
          <UnoColorWheel onPick={pickColor} onCancel={() => setPendingWild(null)} />
        ) : null}

        {needChallenge && game.pendingWild4 ? (
          <div
            className="uno-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="uno-challenge-title"
          >
            <div className="uno-modal">
              <h2
                id="uno-challenge-title"
                style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
              >
                <Scale size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
                <span>Bạn bị đánh +4</span>
              </h2>
              <p className="uno-muted-crimson">
                {game.seats[game.pendingWild4.playedBySeat]?.displayName} đổi sang màu{" "}
                <strong style={{ color: UNO_HEX[game.pendingWild4.chosenColor] }}>
                  {COLOR_VI[game.pendingWild4.chosenColor]}
                </strong>
                . Màu trước đó là{" "}
                <strong style={{ color: UNO_HEX[game.pendingWild4.previousColor] }}>
                  {COLOR_VI[game.pendingWild4.previousColor]}
                </strong>
                .
              </p>
              <p className="uno-small uno-muted-crimson">
                Thách +4: nếu họ còn lá cùng màu trước đó → họ rút 4 và bạn được đánh tiếp. Nếu không → bạn rút 6 và mất lượt.
              </p>
              <div className="uno-modal-actions">
                <button
                  type="button"
                  className="uno-arcade-btn is-red"
                  disabled={busy}
                  onClick={() => void act({ type: "challenge_w4", challenge: true })}
                >
                  <Swords size={14} strokeWidth={1.75} aria-hidden="true" />
                  <span>Thách +4</span>
                </button>
                <button
                  type="button"
                  className="uno-arcade-btn is-white"
                  disabled={busy}
                  onClick={() => void act({ type: "challenge_w4", challenge: false })}
                >
                  Chấp nhận rút 4
                </button>
              </div>
            </div>
          </div>
        ) : null}

        {ended && summary ? (
          <div
            className="uno-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-labelledby="uno-end-title"
          >
            <div className="uno-modal uno-end-modal">
              <h2
                id="uno-end-title"
                style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
              >
                {room.status === "finished" ? (
                  iWon ? (
                    <>
                      <Trophy size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
                      <span>Chiến thắng</span>
                    </>
                  ) : (
                    <>
                      <Flag size={18} strokeWidth={1.5} aria-hidden="true" />
                      <span>{game.seats[summary.winnerSeat]?.displayName} thắng trận</span>
                    </>
                  )
                ) : (
                  <>
                    <CheckCircle2
                      size={18}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      style={{ color: "#30D158" }}
                    />
                    <span>
                      {game.seats[summary.winnerSeat]?.displayName} thắng ván {summary.roundNumber}
                    </span>
                  </>
                )}
              </h2>
              <p className="mapp-mono">
                +{summary.pointsEarned} điểm · Tổng {summary.totalScoreAfter}
              </p>
              <ul className="uno-end-hands">
                {summary.remainingHands.map((h) => (
                  <li key={h.seat}>
                    <span>{h.displayName}</span>
                    <span className="uno-end-cards">
                      {h.cards.slice(0, 10).map((c) => (
                        <UnoCardFace key={c.id} card={c} size="xs" />
                      ))}
                    </span>
                    <span className="mapp-mono">{h.points}đ</span>
                  </li>
                ))}
              </ul>
              {room.status === "finished" && room.payoutSummary && room.payoutSummary.wager > 0 ? (
                <p className="uno-payout inline-flex items-center gap-1.5">
                  <Coins size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>
                    {myPayout > 0
                      ? `Bạn nhận ${myPayout.toLocaleString("vi-VN")} MoonCoin`
                      : `Tổng pot ${room.payoutSummary.totalPot.toLocaleString("vi-VN")} MC`}
                  </span>
                </p>
              ) : null}
              <div className="uno-modal-actions">
                {room.status === "round_over" ? (
                  <button
                    type="button"
                    className="uno-arcade-btn is-gold"
                    disabled={busy || mySeat < 0}
                    onClick={() => void act({ type: "next_round" })}
                  >
                    Ván tiếp theo{" "}
                    {room.nextRoundAt > serverNow
                      ? `(${Math.ceil((room.nextRoundAt - serverNow) / 1000)}s)`
                      : ""}
                  </button>
                ) : mySeat >= 0 ? (
                  <button
                    type="button"
                    className="uno-arcade-btn is-gold"
                    disabled={busy}
                    onClick={() => void act({ type: "rematch" })}
                  >
                    <Repeat size={15} strokeWidth={1.75} aria-hidden="true" />
                    <span>Chơi lại</span>
                  </button>
                ) : null}
                <Link href="/moonys/games/uno" className="uno-arcade-btn is-white">
                  Về sảnh
                </Link>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}
