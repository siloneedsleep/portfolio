"use client";

import {
  ArrowLeft,
  ArrowRightLeft,
  Circle,
  Coins,
  Copy,
  Crown,
  DoorOpen,
  Flag,
  Grid3x3,
  Handshake,
  Play,
  Plus,
  Repeat,
  Shield,
  Trophy,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { GameModal } from "@/src/components/moonys/games/GameModal";
import { ShareRoomInviteButton } from "@/src/components/moonys/games/ShareRoomInviteButton";
import { CARO_SIZE, caroCoord } from "@/src/lib/games/caro-engine";
import type { CaroRoomView } from "@/src/lib/games/caro-store";
import { gameSfx, isSfxMuted, setSfxMuted } from "@/src/lib/games/game-sfx";

type StateResponse =
  | { ok: true; unchanged: true; version: number; serverNow: number }
  | { ok: true; unchanged: false; room: CaroRoomView };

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

export function CaroArenaHub({
  roomId,
  viewerUserId,
}: {
  roomId: string;
  viewerUserId: string;
}) {
  const router = useRouter();
  const [room, setRoom] = useState<CaroRoomView | null>(null);
  const seatedPlayers = room
    ? Math.max(1, (room.xSeat.occupied ? 1 : 0) + (room.oSeat.occupied ? 1 : 0))
    : 1;
  useDiscordPresence({
    details: "Cờ Caro 15×15",
    state: room?.status === "playing" ? "Đang đấu trí" : "Đang ở sảnh Cờ Caro",
    partySize: [seatedPlayers, 2],
  });
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(true);
  const [zoomed, setZoomed] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const versionRef = useRef<number | undefined>(undefined);
  const offsetRef = useRef(0);
  const prevMovesRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const inflightRef = useRef(false);

  const applyRoom = useCallback((next: CaroRoomView) => {
    offsetRef.current = next.serverNow - Date.now();
    versionRef.current = next.version;
    const g = next.game;
    if (g) {
      if (prevMovesRef.current !== null && g.movesCount > prevMovesRef.current) {
        gameSfx.caroTap();
      }
      prevMovesRef.current = g.movesCount;

      if (prevStatusRef.current === "playing" && next.status === "finished") {
        if (g.isDraw) gameSfx.draw();
        else if (next.viewerMark && g.winnerMark === next.viewerMark) gameSfx.victory();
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
      const res = await fetch(`/moonys/api/games/caro/${roomId}${q}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StateResponse & { error?: string };
      if (!res.ok) {
        if (res.status === 404) setFatal(data.error || "Bàn Caro không tồn tại hoặc đã đóng.");
        return;
      }
      if (data.unchanged) offsetRef.current = data.serverNow - Date.now();
      else applyRoom(data.room);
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
        const data = await post<{ room: CaroRoomView }>(
          `/moonys/api/games/caro/${roomId}/action`,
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
        const data = await post<{ room?: CaroRoomView }>(
          `/moonys/api/games/caro/${roomId}/${path}`,
          body,
        );
        if (path === "leave") {
          router.push("/moonys/games/caro");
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

  const winSet = useMemo(() => new Set(room?.game?.winLine ?? []), [room?.game?.winLine]);

  if (fatal) {
    return (
      <div className="uno-fatal">
        <h1 style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <Grid3x3 size={22} strokeWidth={1.5} aria-hidden="true" />
          <span>{fatal}</span>
        </h1>
        <Link href="/moonys/games/caro" className="mapp-btn mapp-btn-ghost">
          Về Sảnh Caro
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="uno-fatal" role="status">
        <p className="muted">Đang kết nối bàn Cờ Caro {roomId}…</p>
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
      <Link href="/moonys/games/caro" className="uno-back-link inline-flex items-center gap-1.5">
        <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Sảnh Caro</span>
      </Link>
      <div className="uno-arena-head-meta">
        <button type="button" className="uno-code-chip mapp-mono" onClick={() => void copyCode()}>
          <Copy size={12} strokeWidth={1.5} aria-hidden="true" /> {copied ? "Đã chép!" : roomId}
        </button>
        <span className="badge badge-neutral inline-flex items-center gap-1">
          <Shield size={11} strokeWidth={1.5} aria-hidden="true" />
          <span>{room.blockTwoEnds ? "Chặn 2 Đầu" : "Tự Do"}</span>
        </span>
        <span className={`badge ${room.wager > 0 ? "badge-aurora" : "badge-good"}`}>
          {room.wager > 0 ? `${room.wager.toLocaleString("vi-VN")} MC` : "Giao hữu 0đ"}
        </span>
        <button
          type="button"
          className="uno-icon-btn"
          onClick={() => setZoomed((v) => !v)}
          aria-label={zoomed ? "Thu gọn bàn 15x15" : "Phóng to bàn 15x15"}
          aria-pressed={zoomed}
        >
          {zoomed ? <ZoomOut size={15} /> : <ZoomIn size={15} />}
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

  if (!room.game) {
    const isHost = room.hostUserId === viewerUserId;
    const seated = room.viewerMark !== null;
    const readyCount = (room.xSeat.occupied ? 1 : 0) + (room.oSeat.occupied ? 1 : 0);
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
            Phòng chờ Caro 15×15 <span className="mapp-mono mapp-text-gradient">{roomId}</span>
          </h1>
          <p className="muted">
            {room.blockTwoEnds
              ? "Áp dụng Luật Chặn 2 Đầu chuẩn Caro Việt Nam."
              : "Luật Gomoku tự do (đủ 5 quân thẳng hàng là thắng)."}
          </p>
          <ul className="uno-waiting-seats" data-count={2} style={{ maxWidth: 500 }}>
            {([room.xSeat, room.oSeat] as const).map((s) => (
              <li key={s.mark} data-occupied={s.occupied ? "true" : undefined}>
                {s.occupied ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={s.avatarUrl} alt="" width={52} height={52} />
                    <strong className={s.isRoyalGold ? "uno-royal" : undefined}>
                      {s.userId === room.hostUserId ? <Crown size={13} aria-label="Chủ phòng" /> : null}{" "}
                      {s.displayName}
                    </strong>
                  </>
                ) : (
                  <button
                    type="button"
                    className="uno-empty-seat inline-flex items-center gap-1.5"
                    disabled={busy}
                    onClick={() => void lobbyCall("join", { preferredMark: s.mark })}
                  >
                    {seated ? (
                      <>
                        <ArrowRightLeft size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Đổi bên</span>
                      </>
                    ) : (
                      <>
                        <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Ngồi ghế này</span>
                      </>
                    )}
                  </button>
                )}
                <span className="uno-seat-sub inline-flex items-center gap-1">
                  {s.mark === 1 ? (
                    <>
                      <X size={12} strokeWidth={2} className="text-sky-400" aria-hidden="true" />
                      <span>Quân X (Đi trước)</span>
                    </>
                  ) : (
                    <>
                      <Circle size={11} strokeWidth={2} className="text-[#B8A9FF]" aria-hidden="true" />
                      <span>Quân O</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="uno-waiting-actions">
            <ShareRoomInviteButton
              gameTitle="Cờ Caro 15×15"
              roomId={roomId}
              roomPath={`/moonys/games/caro/${roomId}`}
            />
            {isHost ? (
              <button
                type="button"
                className="mapp-btn mapp-cta-btn"
                disabled={busy || !canStart}
                onClick={() => void lobbyCall("start")}
              >
                <Play size={16} aria-hidden="true" /> Bắt đầu ván Caro
              </button>
            ) : (
              <span className="muted">Đang chờ chủ phòng {room.hostName} bắt đầu…</span>
            )}
          </div>
        </section>
      </div>
    );
  }

  const g = room.game;
  const serverNow = now + offsetRef.current;
  const remainingSec = Math.max(0, Math.ceil((room.turnDeadline - serverNow) / 1000));
  const myMark = room.viewerMark;
  const isMyTurn = g.status === "playing" && myMark !== null && g.turn === myMark;
  const myPayout =
    room.payoutSummary?.winners.find((w) => w.userId === viewerUserId)?.payout ?? 0;

  // Coordinates for victory SVG line across the 5 winning cells
  let winSvgCoords: { x1: number; y1: number; x2: number; y2: number } | null = null;
  if (g.winLine && g.winLine.length >= 2) {
    const a = caroCoord(g.winLine[0]);
    const b = caroCoord(g.winLine[g.winLine.length - 1]);
    const cellCenter = (n: number) => ((n + 0.5) / CARO_SIZE) * 100;
    winSvgCoords = {
      x1: cellCenter(a.c),
      y1: cellCenter(a.r),
      x2: cellCenter(b.c),
      y2: cellCenter(b.r),
    };
  }

  return (
    <div className="uno-arena">
      {header}
      {error ? (
        <div className="uno-alert" role="alert">
          {error}
        </div>
      ) : null}

      <div className="mcaro-players">
        {([room.xSeat, room.oSeat] as const).map((s) => {
          const active = g.status === "playing" && g.turn === s.mark;
          return (
            <div key={s.mark} className="mcaro-pcard" data-turn={active ? "true" : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.avatarUrl} alt="" width={38} height={38} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong className={s.isRoyalGold ? "uno-royal" : undefined}>{s.displayName}</strong>
                <span className="uno-seat-sub" style={{ display: "block" }}>
                  {s.mark === 1 ? "Quân X (Cyan)" : "Quân O (Lavender)"}
                </span>
              </div>
              {active ? (
                <span className="badge badge-aurora mapp-mono">{remainingSec}s</span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div
        className="mcaro-scroll"
        data-zoomed={zoomed ? "true" : undefined}
        role="region"
        aria-label="Bàn Cờ Caro 15x15"
        tabIndex={zoomed ? 0 : undefined}
      >
        <div className="mcaro-board" data-zoomed={zoomed ? "true" : undefined}>
          {g.board.map((val, idx) => {
            const { r, c } = caroCoord(idx);
            const isLast = g.lastIndex === idx;
            const isWin = winSet.has(idx);
            return (
              <button
                key={idx}
                type="button"
                className="mcaro-cell"
                data-mark={val === 1 ? "x" : val === 2 ? "o" : undefined}
                data-last={isLast ? "true" : undefined}
                data-win={isWin ? "true" : undefined}
                disabled={!isMyTurn || busy || val !== 0}
                aria-label={`Hàng ${r + 1} Cột ${c + 1}${val === 1 ? ": X" : val === 2 ? ": O" : ""}`}
                onClick={() => void act({ type: "place", index: idx })}
              >
                {val === 1 ? (
                  <svg viewBox="0 0 24 24" className="mcaro-glyph" aria-hidden="true">
                    <path
                      d="M5 5L19 19M19 5L5 19"
                      stroke="#38BDF8"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : val === 2 ? (
                  <svg viewBox="0 0 24 24" className="mcaro-glyph" aria-hidden="true">
                    <circle
                      cx="12"
                      cy="12"
                      r="7"
                      fill="none"
                      stroke="#C8B6FF"
                      strokeWidth="3.2"
                    />
                  </svg>
                ) : null}
              </button>
            );
          })}

          {winSvgCoords ? (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="mcaro-win-line"
              aria-hidden="true"
            >
              <line
                x1={winSvgCoords.x1}
                y1={winSvgCoords.y1}
                x2={winSvgCoords.x2}
                y2={winSvgCoords.y2}
                stroke={g.winnerMark === 1 ? "#38BDF8" : "#C8B6FF"}
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          ) : null}
        </div>
      </div>

      {myMark && g.status === "playing" ? (
        <div style={{ display: "flex", justifyContent: "center" }}>
          <button
            type="button"
            className="mapp-btn mapp-btn-ghost"
            disabled={busy}
            onClick={() => void act({ type: "resign" })}
          >
            <Flag size={14} aria-hidden="true" /> Đầu hàng ván này
          </button>
        </div>
      ) : null}

      <GameModal open={room.status === "finished"} titleId="caro-end-title">
        <h1 id="caro-end-title" style={{ fontSize: 21, margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
          {g.isDraw ? (
            <>
              <Handshake size={20} strokeWidth={1.5} aria-hidden="true" />
              <span>Bàn cờ đầy — Hòa</span>
            </>
          ) : myMark && g.winnerMark === myMark ? (
            <>
              <Trophy size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E2C375" }} />
              <span>Chiến thắng</span>
            </>
          ) : (
            <>
              <Flag size={18} strokeWidth={1.5} aria-hidden="true" />
              <span>
                {g.winnerMark === 1 ? room.xSeat.displayName : room.oSeat.displayName} thắng
              </span>
            </>
          )}
        </h1>
        <p className="muted">
          {g.endReason === "five_in_row"
            ? "Đủ 5 quân thẳng hàng hợp lệ."
            : g.endReason === "timeout"
              ? "Kết thúc do hết 20 giây suy nghĩ."
              : g.endReason === "resign"
                ? "Kết thúc do đầu hàng."
                : "Hòa cờ."}
        </p>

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
          {myMark ? (
            <button
              type="button"
              className="mapp-btn mapp-cta-btn"
              disabled={busy}
              onClick={() => void act({ type: "rematch" })}
            >
              <Repeat size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Chơi lại (Đổi X/O)</span>
            </button>
          ) : null}
          <Link href="/moonys/games/caro" className="mapp-btn mapp-btn-ghost">
            Về Sảnh Caro
          </Link>
        </div>
      </GameModal>
    </div>
  );
}
