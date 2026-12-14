"use client";

import type { PieceSymbol } from "chess.js";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpDown,
  Circle,
  Clock,
  Coins,
  Copy,
  Crown,
  DoorOpen,
  Eye,
  Flag,
  Handshake,
  Play,
  Plus,
  Repeat,
  Trophy,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { ChessPieceSvg, PIECE_LABEL_VI } from "@/src/components/moonys/games/ChessPieceSvg";
import { GameModal } from "@/src/components/moonys/games/GameModal";
import { ShareRoomInviteButton } from "@/src/components/moonys/games/ShareRoomInviteButton";
import type { ChessColor, PromotionPiece } from "@/src/lib/games/chess-engine";
import type { ChessRoomView, ChessSeatSlot } from "@/src/lib/games/chess-store";
import { gameSfx, isSfxMuted, setSfxMuted } from "@/src/lib/games/game-sfx";

type StateResponse =
  | { ok: true; unchanged: true; version: number; serverNow: number }
  | { ok: true; unchanged: false; room: ChessRoomView };

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;
const RANKS_DESC = [8, 7, 6, 5, 4, 3, 2, 1] as const;

type BoardCell = {
  square: string;
  piece: { type: PieceSymbol; color: ChessColor } | null;
  isLight: boolean;
};

function parseFenBoard(fen: string): Map<string, { type: PieceSymbol; color: ChessColor }> {
  const map = new Map<string, { type: PieceSymbol; color: ChessColor }>();
  const placement = fen.split(" ")[0] || "";
  const rows = placement.split("/");
  for (let r = 0; r < 8; r += 1) {
    const rank = 8 - r;
    const rowStr = rows[r] || "";
    let fileIdx = 0;
    for (const ch of rowStr) {
      if (/\d/.test(ch)) {
        fileIdx += Number(ch);
      } else {
        const sq = `${FILES[fileIdx]}${rank}`;
        const color: ChessColor = ch === ch.toUpperCase() ? "w" : "b";
        map.set(sq, { type: ch.toLowerCase() as PieceSymbol, color });
        fileIdx += 1;
      }
    }
  }
  return map;
}

function formatClockMs(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  if (clamped < 10_000) {
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${mins}:${String(secs).padStart(2, "0")}.${tenths}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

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

function PlayerStrip({
  seat,
  isTurn,
  clockMs,
  captured,
  advantage,
}: {
  seat: ChessSeatSlot;
  isTurn: boolean;
  clockMs: number;
  captured: PieceSymbol[];
  advantage: number;
}) {
  const oppColor: ChessColor = seat.color === "w" ? "b" : "w";
  const lowTime = clockMs < 20_000;

  return (
    <div
      className="mchess-player py-2 px-3"
      data-turn={isTurn ? "true" : undefined}
      style={{ padding: "8px 12px" }}
    >
      <div className="mchess-player-left min-w-0 flex-1">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={seat.avatarUrl}
          alt=""
          width={32}
          height={32}
          className="h-8 w-8 shrink-0 rounded-full object-cover"
          style={{ width: 32, height: 32 }}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <strong
              className={`truncate text-sm ${seat.isRoyalGold ? "uno-royal" : ""}`}
            >
              {seat.displayName}
            </strong>
            <span className="badge badge-neutral mapp-mono" style={{ fontSize: 10.5, padding: "1px 6px" }}>
              Elo {seat.elo}
            </span>
          </div>
          <div
            className="mchess-captured mt-0.5 flex flex-wrap items-center gap-0.5"
            aria-label="Quân đã bắt"
          >
            {captured.slice(0, 12).map((sym, idx) => (
              <ChessPieceSvg
                key={`${sym}-${idx}`}
                type={sym}
                color={oppColor}
                size={16}
                className="h-4 w-4 shrink-0 object-contain sm:h-[18px] sm:w-[18px]"
                style={{ width: 16, height: 16, flexShrink: 0 }}
              />
            ))}
            {advantage > 0 ? (
              <span className="mapp-mono mchess-adv ml-0.5 text-[11px]">+{advantage}</span>
            ) : null}
          </div>
        </div>
      </div>

      <div
        className="mchess-clock mapp-mono shrink-0"
        data-active={isTurn ? "true" : undefined}
        data-low={lowTime ? "true" : undefined}
      >
        {formatClockMs(clockMs)}
      </div>
    </div>
  );
}

export function ChessArenaHub({
  roomId,
  viewerUserId,
}: {
  roomId: string;
  viewerUserId: string;
}) {
  const router = useRouter();
  const [room, setRoom] = useState<ChessRoomView | null>(null);
  const seatedPlayers = room
    ? Math.max(1, (room.whiteSeat.occupied ? 1 : 0) + (room.blackSeat.occupied ? 1 : 0))
    : 1;
  useDiscordPresence({
    details: "Cờ Vua FIDE",
    state: room?.status === "playing" ? "Đang thi đấu" : "Đang ở sảnh Cờ Vua",
    partySize: [seatedPlayers, 2],
  });
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ from: string; to: string } | null>(null);
  const [confirmResign, setConfirmResign] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const versionRef = useRef<number | undefined>(undefined);
  const offsetRef = useRef(0);
  const prevMoveCountRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const inflightRef = useRef(false);
  const autoFlippedRef = useRef(false);

  const applyRoom = useCallback((next: ChessRoomView) => {
    offsetRef.current = next.serverNow - Date.now();
    versionRef.current = next.version;

    if (!autoFlippedRef.current && next.viewerColor === "b") {
      autoFlippedRef.current = true;
      setFlipped(true);
    }

    const g = next.game;
    if (g) {
      if (prevMoveCountRef.current !== null && g.moves.length > prevMoveCountRef.current) {
        const last = g.moves[g.moves.length - 1];
        if (g.inCheck) gameSfx.chessCheck();
        else if (last?.captured) gameSfx.chessCapture();
        else gameSfx.chessMove();
      }
      prevMoveCountRef.current = g.moves.length;

      if (prevStatusRef.current === "playing" && next.status === "finished") {
        if (g.isDraw) gameSfx.draw();
        else if (next.viewerColor && g.winnerColor === next.viewerColor) gameSfx.victory();
        else gameSfx.defeat();
      }
      prevStatusRef.current = next.status;
    }

    setRoom(next);
  }, []);

  const poll = useCallback(async () => {
    if (inflightRef.current) return;
    inflightRef.current = true;
    try {
      const q = versionRef.current !== undefined ? `?sinceVersion=${versionRef.current}` : "";
      const res = await fetch(`/moonys/api/games/chess/${roomId}${q}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StateResponse & { error?: string };
      if (!res.ok) {
        if (res.status === 404) setFatal(data.error || "Bàn cờ không tồn tại hoặc đã đóng.");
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
    }, 850);
    const tick = window.setInterval(() => setNow(Date.now()), 200);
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
        const data = await post<{ room: ChessRoomView }>(
          `/moonys/api/games/chess/${roomId}/action`,
          body,
        );
        setSelectedSq(null);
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
        const data = await post<{ room?: ChessRoomView }>(
          `/moonys/api/games/chess/${roomId}/${path}`,
          body,
        );
        if (path === "leave") {
          router.push("/moonys/games/chess");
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

  const game = room?.game ?? null;
  const pieceMap = useMemo(() => (game ? parseFenBoard(game.fen) : new Map()), [game]);
  const myColor = room?.viewerColor ?? null;
  const isMyTurn = Boolean(game && game.status === "playing" && myColor && game.turn === myColor);

  const legalTargets = useMemo(() => {
    if (!game || !selectedSq) return new Map<string, { capture: boolean; promotion: boolean }>();
    const arr = game.legalMoves[selectedSq] ?? [];
    return new Map(arr.map((t) => [t.to, { capture: t.capture, promotion: t.promotion }]));
  }, [game, selectedSq]);

  const cells: BoardCell[] = useMemo(() => {
    const ranks = flipped ? [...RANKS_DESC].reverse() : RANKS_DESC;
    const files = flipped ? [...FILES].reverse() : FILES;
    const out: BoardCell[] = [];
    for (const rank of ranks) {
      for (let fi = 0; fi < 8; fi += 1) {
        const file = files[fi];
        const sq = `${file}${rank}`;
        const origFileIdx = FILES.indexOf(file);
        const isLight = (origFileIdx + rank) % 2 === 1;
        out.push({
          square: sq,
          piece: pieceMap.get(sq) ?? null,
          isLight,
        });
      }
    }
    return out;
  }, [flipped, pieceMap]);

  if (fatal) {
    return (
      <div className="uno-fatal">
        <h1 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Crown size={22} strokeWidth={1.5} aria-hidden="true" />
          <span>{fatal}</span>
        </h1>
        <Link href="/moonys/games/chess" className="mapp-btn mapp-btn-ghost">
          Về Sảnh Cờ Vua
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="uno-fatal" role="status">
        <ChessPieceSvg type="n" color="w" size={56} />
        <p className="muted">Đang kết nối bàn Cờ Vua {roomId}…</p>
      </div>
    );
  }

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
    if (!next) gameSfx.tick();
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

  const header = (
    <div className="uno-arena-head">
      <Link href="/moonys/games/chess" className="uno-back-link inline-flex items-center gap-1.5">
        <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Sảnh Cờ Vua</span>
      </Link>
      <div className="uno-arena-head-meta">
        <button type="button" className="uno-code-chip mapp-mono" onClick={() => void copyCode()}>
          <Copy size={12} strokeWidth={1.5} aria-hidden="true" /> {copied ? "Đã chép!" : roomId}
        </button>
        <span className="badge badge-neutral">{room.timeControlSec / 60} phút</span>
        <span className={`badge ${room.wager > 0 ? "badge-aurora" : "badge-good"}`}>
          {room.wager > 0 ? `${room.wager.toLocaleString("vi-VN")} MC` : "Giao hữu 0đ"}
        </span>
        {room.spectatorCount > 0 ? (
          <span className="badge badge-neutral">
            <Eye size={12} strokeWidth={1.5} aria-hidden="true" />
            <span>{room.spectatorCount}</span>
          </span>
        ) : null}
        <button
          type="button"
          className="uno-icon-btn"
          onClick={() => setFlipped((v) => !v)}
          aria-label="Xoay bàn cờ"
          title="Xoay bàn cờ"
        >
          <ArrowUpDown size={15} />
        </button>
        <button
          type="button"
          className="uno-icon-btn"
          onClick={toggleMute}
          aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
          aria-pressed={!muted}
        >
          {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>
        <button
          type="button"
          className="uno-icon-btn"
          onClick={() => void lobbyCall("leave")}
          aria-label="Rời bàn"
          disabled={busy}
        >
          <DoorOpen size={16} />
        </button>
      </div>
    </div>
  );

  if (!game) {
    const isHost = room.hostUserId === viewerUserId;
    const seated = room.viewerColor !== null;
    const readyCount = (room.whiteSeat.occupied ? 1 : 0) + (room.blackSeat.occupied ? 1 : 0);
    const canStart = isHost && (readyCount === 2 || (room.autoFillBot && readyCount >= 1));

    return (
      <div className="uno-arena">
        {header}
        {error ? (
          <div className="uno-alert" role="alert">
            {error}
          </div>
        ) : null}
        <section className="uno-waiting">
          <h1>
            Phòng chờ Cờ Vua <span className="mapp-mono mapp-text-gradient">{roomId}</span>
          </h1>
          <p className="muted">
            Chọn màu quân để sẵn sàng thi đấu (PvP tự động tính điểm Elo toàn server).
          </p>
          <ul className="uno-waiting-seats" data-count={2} style={{ maxWidth: 500 }}>
            {([room.whiteSeat, room.blackSeat] as const).map((s) => (
              <li key={s.color} data-occupied={s.occupied ? "true" : undefined}>
                {s.occupied ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.avatarUrl} alt="" width={52} height={52} />
                    <strong className={s.isRoyalGold ? "uno-royal" : undefined}>
                      {s.userId === room.hostUserId ? <Crown size={13} aria-label="Chủ phòng" /> : null}{" "}
                      {s.displayName}
                    </strong>
                    <span className="uno-seat-sub mapp-mono">Elo {s.elo}</span>
                  </>
                ) : (
                  <button
                    type="button"
                    className="uno-empty-seat inline-flex items-center gap-1.5"
                    disabled={busy}
                    onClick={() => void lobbyCall("join", { preferredColor: s.color })}
                  >
                    {seated ? (
                      <>
                        <ArrowRightLeft size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Đổi màu quân</span>
                      </>
                    ) : (
                      <>
                        <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Chọn quân này</span>
                      </>
                    )}
                  </button>
                )}
                <span className="uno-seat-sub">
                  {s.color === "w" ? "Quân Trắng (Đi trước)" : "Quân Đen"}
                </span>
              </li>
            ))}
          </ul>
          <div className="uno-waiting-actions">
            <ShareRoomInviteButton
              gameTitle="Cờ Vua Moonys"
              roomId={roomId}
              roomPath={`/moonys/games/chess/${roomId}`}
            />
            {isHost ? (
              <button
                type="button"
                className="mapp-btn mapp-cta-btn"
                disabled={busy || !canStart}
                onClick={() => void lobbyCall("start")}
              >
                <Play size={16} aria-hidden="true" /> Bắt đầu ván cờ
              </button>
            ) : (
              <span className="muted">Đang chờ chủ phòng {room.hostName} bắt đầu…</span>
            )}
          </div>
        </section>
      </div>
    );
  }

  // Live interpolated clocks
  const serverNow = now + offsetRef.current;
  const clientDrift = Math.max(0, serverNow - room.serverNow);
  const liveWhiteMs =
    game.status === "playing" && game.turn === "w"
      ? Math.max(0, game.whiteTimeMs - clientDrift)
      : game.whiteTimeMs;
  const liveBlackMs =
    game.status === "playing" && game.turn === "b"
      ? Math.max(0, game.blackTimeMs - clientDrift)
      : game.blackTimeMs;

  const topSeat = flipped ? room.whiteSeat : room.blackSeat;
  const bottomSeat = flipped ? room.blackSeat : room.whiteSeat;
  const topClock = topSeat.color === "w" ? liveWhiteMs : liveBlackMs;
  const bottomClock = bottomSeat.color === "w" ? liveWhiteMs : liveBlackMs;
  const topCaptured =
    topSeat.color === "w" ? game.material.capturedByWhite : game.material.capturedByBlack;
  const bottomCaptured =
    bottomSeat.color === "w" ? game.material.capturedByWhite : game.material.capturedByBlack;
  const topAdv =
    topSeat.color === "w" ? game.material.whiteAdvantage : -game.material.whiteAdvantage;
  const bottomAdv = -topAdv;

  const handleSquareClick = (sq: string) => {
    if (!isMyTurn || busy) return;
    const hitTarget = legalTargets.get(sq);
    if (selectedSq && hitTarget) {
      if (hitTarget.promotion) {
        setPendingPromo({ from: selectedSq, to: sq });
        return;
      }
      void act({ type: "move", from: selectedSq, to: sq });
      return;
    }

    const pieceOnSq = pieceMap.get(sq);
    if (pieceOnSq && pieceOnSq.color === myColor && (game.legalMoves[sq]?.length ?? 0) > 0) {
      setSelectedSq(sq === selectedSq ? null : sq);
    } else {
      setSelectedSq(null);
    }
  };

  // Group moves into pairs (1. e4 e5)
  const movePairs: Array<{ num: number; w?: string; b?: string }> = [];
  for (let i = 0; i < game.moves.length; i += 2) {
    movePairs.push({
      num: Math.floor(i / 2) + 1,
      w: game.moves[i]?.san,
      b: game.moves[i + 1]?.san,
    });
  }

  const incomingDrawOffer =
    game.status === "playing" &&
    myColor !== null &&
    game.drawOfferedBy !== null &&
    game.drawOfferedBy !== myColor;

  const myEloDelta =
    room.eloSummary?.rated && myColor
      ? myColor === "w"
        ? room.eloSummary.whiteDelta
        : room.eloSummary.blackDelta
      : null;
  const myEloAfter =
    room.eloSummary && myColor
      ? myColor === "w"
        ? room.eloSummary.whiteAfter
        : room.eloSummary.blackAfter
      : null;
  const myPayout =
    room.payoutSummary?.winners.find((w) => w.userId === viewerUserId)?.payout ?? 0;

  return (
    <div className="uno-arena mchess-stage pb-28 md:pb-10">
      {header}
      {error ? (
        <div className="uno-alert" role="alert">
          {error}
        </div>
      ) : null}

      {incomingDrawOffer ? (
        <div className="uno-drawn-bar" role="alert">
          <span className="inline-flex items-center gap-1.5">
            <Handshake size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Đối thủ vừa gửi lời đề nghị Hòa cờ.</span>
          </span>
          <button
            type="button"
            className="mapp-btn mapp-btn-emerald"
            disabled={busy}
            onClick={() => void act({ type: "respond_draw", accept: true })}
          >
            Đồng ý Hòa
          </button>
          <button
            type="button"
            className="mapp-btn mapp-btn-ghost"
            disabled={busy}
            onClick={() => void act({ type: "respond_draw", accept: false })}
          >
            Từ chối
          </button>
        </div>
      ) : null}

      <div className="mchess-layout">
        <div className="mchess-board-col">
          <PlayerStrip
            seat={topSeat}
            isTurn={game.status === "playing" && game.turn === topSeat.color}
            clockMs={topClock}
            captured={topCaptured}
            advantage={topAdv}
          />

          <div className="mchess-board" role="grid" aria-label="Bàn Cờ Vua 8x8">
            {cells.map((cell, idx) => {
              const target = legalTargets.get(cell.square);
              const isSelected = selectedSq === cell.square;
              const isLast =
                game.lastMove?.from === cell.square || game.lastMove?.to === cell.square;
              const isCheckKing = game.checkedKingSquare === cell.square;
              const showRankCoord = idx % 8 === 0;
              const showFileCoord = idx >= 56;
              const pieceLabel = cell.piece
                ? `${PIECE_LABEL_VI[cell.piece.type]} ${cell.piece.color === "w" ? "Trắng" : "Đen"}`
                : "Trống";

              return (
                <button
                  key={cell.square}
                  type="button"
                  className="mchess-sq"
                  data-light={cell.isLight ? "true" : "false"}
                  data-selected={isSelected ? "true" : undefined}
                  data-last={isLast ? "true" : undefined}
                  data-check={isCheckKing ? "true" : undefined}
                  data-target={target ? (target.capture ? "capture" : "dot") : undefined}
                  aria-label={`Ô ${cell.square}: ${pieceLabel}`}
                  onClick={() => handleSquareClick(cell.square)}
                >
                  {showRankCoord ? (
                    <span className="mchess-coord-rank" aria-hidden="true">
                      {cell.square[1]}
                    </span>
                  ) : null}
                  {showFileCoord ? (
                    <span className="mchess-coord-file" aria-hidden="true">
                      {cell.square[0]}
                    </span>
                  ) : null}
                  {cell.piece ? (
                    <ChessPieceSvg type={cell.piece.type} color={cell.piece.color} />
                  ) : null}
                  {target ? <span className="mchess-move-hint" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          <PlayerStrip
            seat={bottomSeat}
            isTurn={game.status === "playing" && game.turn === bottomSeat.color}
            clockMs={bottomClock}
            captured={bottomCaptured}
            advantage={bottomAdv}
          />
        </div>

        <aside className="mchess-side">
          <div className="uno-row-between">
            <strong style={{ fontSize: 14, display: "inline-flex", alignItems: "center", gap: 6 }}>
              {game.status === "finished" ? (
                game.endReasonVi
              ) : isMyTurn ? (
                <>
                  <Circle size={10} fill="#34D399" stroke="none" aria-hidden="true" />
                  <span>Lượt đi của bạn</span>
                </>
              ) : (
                <>
                  <Clock size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                  <span>Lượt Quân {game.turn === "w" ? "Trắng" : "Đen"}</span>
                </>
              )}
            </strong>
            {game.inCheck && game.status === "playing" ? (
              <span className="badge badge-bad">
                <AlertTriangle size={12} strokeWidth={1.5} aria-hidden="true" />
                <span>CHIẾU TƯỚNG</span>
              </span>
            ) : null}
          </div>

          <div
            className="mchess-movelog mapp-mono"
            role="region"
            aria-label="Biên bản nước đi"
            tabIndex={0}
          >
            {movePairs.length === 0 ? (
              <span className="muted" style={{ fontSize: 12.5 }}>
                Chưa có nước đi nào. Quân Trắng đi trước.
              </span>
            ) : (
              <ol className="mchess-movelist">
                {movePairs.map((pair) => (
                  <li key={pair.num}>
                    <span className="muted">{pair.num}.</span>
                    <span>{pair.w ?? ""}</span>
                    <span>{pair.b ?? ""}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {myColor && game.status === "playing" ? (
            <div className="mchess-controls">
              {room.whiteSeat.type === "human" && room.blackSeat.type === "human" ? (
                <button
                  type="button"
                  className="mapp-btn mapp-btn-ghost"
                  disabled={busy || game.drawOfferedBy === myColor}
                  onClick={() => void act({ type: "offer_draw" })}
                >
                  <Handshake size={15} aria-hidden="true" />
                  <span>{game.drawOfferedBy === myColor ? "Đã cầu hòa" : "Cầu hòa"}</span>
                </button>
              ) : null}

              {confirmResign ? (
                <button
                  type="button"
                  className="mapp-btn mapp-btn-crimson"
                  disabled={busy}
                  onClick={() => {
                    setConfirmResign(false);
                    void act({ type: "resign" });
                  }}
                >
                  Xác nhận đầu hàng
                </button>
              ) : (
                <button
                  type="button"
                  className="mapp-btn mapp-btn-ghost"
                  disabled={busy}
                  onClick={() => setConfirmResign(true)}
                >
                  <Flag size={15} aria-hidden="true" />
                  <span>Đầu hàng</span>
                </button>
              )}
            </div>
          ) : null}
        </aside>
      </div>

      {/* Pawn Promotion Native Dialog */}
      <GameModal
        open={Boolean(pendingPromo)}
        titleId="chess-promo-title"
        dismissible
        onCancel={() => setPendingPromo(null)}
      >
        <h1 id="chess-promo-title" style={{ fontSize: 19, margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Crown size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E2C375" }} />
          <span>Phong cấp Tốt</span>
        </h1>
        <p className="muted uno-small">Chọn quân cờ muốn phong cấp tại ô {pendingPromo?.to}:</p>
        <div className="mchess-promo-grid">
          {(["q", "r", "b", "n"] as readonly PromotionPiece[]).map((p) => (
            <button
              key={p}
              type="button"
              className="mchess-promo-btn"
              onClick={() => {
                const move = pendingPromo;
                setPendingPromo(null);
                if (move) {
                  void act({ type: "move", from: move.from, to: move.to, promotion: p });
                }
              }}
            >
              <ChessPieceSvg type={p} color={myColor ?? "w"} size={42} />
              <span>{PIECE_LABEL_VI[p]}</span>
            </button>
          ))}
        </div>
      </GameModal>

      {/* Post-Match Summary Native Dialog */}
      <GameModal open={room.status === "finished"} titleId="chess-end-title">
        <h1 id="chess-end-title" style={{ fontSize: 21, margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
          {game.isDraw ? (
            <>
              <Handshake size={20} strokeWidth={1.5} aria-hidden="true" />
              <span>Ván Cờ Hòa</span>
            </>
          ) : myColor && game.winnerColor === myColor ? (
            <>
              <Trophy size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E2C375" }} />
              <span>Chiến thắng</span>
            </>
          ) : (
            <>
              <Flag size={18} strokeWidth={1.5} aria-hidden="true" />
              <span>
                {game.winnerColor === "w"
                  ? room.whiteSeat.displayName
                  : room.blackSeat.displayName}{" "}
                thắng
              </span>
            </>
          )}
        </h1>
        <p className="muted">{game.endReasonVi}</p>

        {room.eloSummary ? (
          room.eloSummary.rated ? (
            <div className="mchess-elo-box mapp-mono">
              {myEloDelta !== null && myEloAfter !== null ? (
                <>
                  Elo mới: <strong>{myEloAfter}</strong> (
                  <span style={{ color: myEloDelta >= 0 ? "#2ECC71" : "#FDA4AF" }}>
                    {myEloDelta >= 0 ? `+${myEloDelta}` : myEloDelta} Elo
                  </span>
                  )
                </>
              ) : (
                <>
                  Trắng {room.eloSummary.whiteAfter} (
                  {room.eloSummary.whiteDelta >= 0
                    ? `+${room.eloSummary.whiteDelta}`
                    : room.eloSummary.whiteDelta}
                  ) · Đen {room.eloSummary.blackAfter} (
                  {room.eloSummary.blackDelta >= 0
                    ? `+${room.eloSummary.blackDelta}`
                    : room.eloSummary.blackDelta}
                  )
                </>
              )}
            </div>
          ) : (
            <span className="badge badge-neutral">Đấu với Bot AI (Không tính Elo)</span>
          )
        ) : null}

        {room.payoutSummary && room.payoutSummary.wager > 0 ? (
          <p className="uno-payout inline-flex items-center gap-1.5">
            <Coins size={15} strokeWidth={1.5} aria-hidden="true" />
            <span>
              {room.payoutSummary.refundedDraw
                ? `Hoàn trả ${room.payoutSummary.wager.toLocaleString("vi-VN")} MoonCoin`
                : myPayout > 0
                  ? `Bạn nhận +${myPayout.toLocaleString("vi-VN")} MoonCoin`
                  : `Tổng pot ${room.payoutSummary.totalPot.toLocaleString("vi-VN")} MC`}
            </span>
          </p>
        ) : null}

        <div className="uno-modal-actions">
          {myColor ? (
            <button
              type="button"
              className="mapp-btn mapp-cta-btn"
              disabled={busy}
              onClick={() => void act({ type: "rematch" })}
            >
              <Repeat size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Tái đấu (Đổi màu)</span>
            </button>
          ) : null}
          <Link href="/moonys/games/chess" className="mapp-btn mapp-btn-ghost">
            Về Sảnh Cờ Vua
          </Link>
        </div>
      </GameModal>
    </div>
  );
}
