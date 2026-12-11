"use client";

import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRightLeft,
  CircleDot,
  Coins,
  Copy,
  Crown,
  DoorOpen,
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
import { GameModal } from "@/src/components/moonys/games/GameModal";
import { ShareRoomInviteButton } from "@/src/components/moonys/games/ShareRoomInviteButton";
import { C4_COLS, C4_ROWS, c4Index } from "@/src/lib/games/connect4-engine";
import type { Connect4RoomView } from "@/src/lib/games/connect4-store";
import { gameSfx, isSfxMuted, setSfxMuted } from "@/src/lib/games/game-sfx";

type StateResponse =
  | { ok: true; unchanged: true; version: number; serverNow: number }
  | { ok: true; unchanged: false; room: Connect4RoomView };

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

export function Connect4ArenaHub({
  roomId,
  viewerUserId,
}: {
  roomId: string;
  viewerUserId: string;
}) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const [room, setRoom] = useState<Connect4RoomView | null>(null);
  const seatedPlayers = room
    ? Math.max(1, (room.redSeat.occupied ? 1 : 0) + (room.goldSeat.occupied ? 1 : 0))
    : 1;
  useDiscordPresence({
    details: "Nối 4 (Connect 4)",
    state: room?.status === "playing" ? "Đang so tài" : "Đang ở sảnh Nối 4",
    partySize: [seatedPlayers, 2],
  });
  const [error, setError] = useState<string | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [muted, setMuted] = useState(true);
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const versionRef = useRef<number | undefined>(undefined);
  const offsetRef = useRef(0);
  const prevMovesRef = useRef<number | null>(null);
  const prevStatusRef = useRef<string | null>(null);
  const inflightRef = useRef(false);

  const applyRoom = useCallback((next: Connect4RoomView) => {
    offsetRef.current = next.serverNow - Date.now();
    versionRef.current = next.version;
    const g = next.game;
    if (g) {
      if (prevMovesRef.current !== null && g.movesCount > prevMovesRef.current) {
        gameSfx.connect4Drop();
      }
      prevMovesRef.current = g.movesCount;

      if (prevStatusRef.current === "playing" && next.status === "finished") {
        if (g.isDraw) gameSfx.draw();
        else if (next.viewerDisc && g.winnerDisc === next.viewerDisc) gameSfx.victory();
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
      const res = await fetch(`/moonys/api/games/connect4/${roomId}${q}`, { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as StateResponse & { error?: string };
      if (!res.ok) {
        if (res.status === 404) setFatal(data.error || "Bàn Nối 4 không tồn tại hoặc đã đóng.");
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
        const data = await post<{ room: Connect4RoomView }>(
          `/moonys/api/games/connect4/${roomId}/action`,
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
        const data = await post<{ room?: Connect4RoomView }>(
          `/moonys/api/games/connect4/${roomId}/${path}`,
          body,
        );
        if (path === "leave") {
          router.push("/moonys/games/connect4");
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
          <CircleDot size={22} strokeWidth={1.5} aria-hidden="true" />
          <span>{fatal}</span>
        </h1>
        <Link href="/moonys/games/connect4" className="mapp-btn mapp-btn-ghost">
          Về Sảnh Nối 4
        </Link>
      </div>
    );
  }

  if (!room) {
    return (
      <div className="uno-fatal" role="status">
        <p className="muted">Đang kết nối bàn Nối 4 {roomId}…</p>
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
      <Link href="/moonys/games/connect4" className="uno-back-link inline-flex items-center gap-1.5">
        <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
        <span>Sảnh Nối 4</span>
      </Link>
      <div className="uno-arena-head-meta">
        <button type="button" className="uno-code-chip mapp-mono" onClick={() => void copyCode()}>
          <Copy size={12} aria-hidden="true" /> {copied ? "Đã chép!" : roomId}
        </button>
        <span className={`badge ${room.wager > 0 ? "badge-aurora" : "badge-good"}`}>
          {room.wager > 0 ? `${room.wager.toLocaleString("vi-VN")} MC` : "Giao hữu 0đ"}
        </span>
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
    const seated = room.viewerDisc !== null;
    const readyCount = (room.redSeat.occupied ? 1 : 0) + (room.goldSeat.occupied ? 1 : 0);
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
            Phòng chờ Nối 4 <span className="mapp-mono mapp-text-gradient">{roomId}</span>
          </h1>
          <p className="muted">Chọn màu quân để bắt đầu ván đấu 7 cột × 6 hàng.</p>
          <ul className="uno-waiting-seats" data-count={2} style={{ maxWidth: 500 }}>
            {([room.redSeat, room.goldSeat] as const).map((s) => (
              <li key={s.disc} data-occupied={s.occupied ? "true" : undefined}>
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
                    onClick={() => void lobbyCall("join", { preferredDisc: s.disc })}
                  >
                    {seated ? (
                      <>
                        <ArrowRightLeft size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Đổi màu quân</span>
                      </>
                    ) : (
                      <>
                        <Plus size={13} strokeWidth={1.5} aria-hidden="true" />
                        <span>Chọn màu này</span>
                      </>
                    )}
                  </button>
                )}
                <span className="uno-seat-sub inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    style={{
                      width: 9,
                      height: 9,
                      borderRadius: "50%",
                      background: s.disc === 1 ? "#E11D48" : "#E2B857",
                      display: "inline-block",
                    }}
                  />
                  <span>{s.disc === 1 ? "Quân Đỏ Coral (Thả trước)" : "Quân Vàng Solar"}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="uno-waiting-actions">
            <ShareRoomInviteButton
              gameTitle="Nối 4"
              roomId={roomId}
              roomPath={`/moonys/games/connect4/${roomId}`}
            />
            {isHost ? (
              <button
                type="button"
                className="mapp-btn mapp-cta-btn"
                disabled={busy || !canStart}
                onClick={() => void lobbyCall("start")}
              >
                <Play size={16} aria-hidden="true" /> Bắt đầu ván Nối 4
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
  const myDisc = room.viewerDisc;
  const isMyTurn = g.status === "playing" && myDisc !== null && g.turn === myDisc;
  const myPayout =
    room.payoutSummary?.winners.find((w) => w.userId === viewerUserId)?.payout ?? 0;

  return (
    <div className="uno-arena">
      {header}
      {error ? (
        <div className="uno-alert" role="alert">
          {error}
        </div>
      ) : null}

      <div className="mcaro-players">
        {([room.redSeat, room.goldSeat] as const).map((s) => {
          const active = g.status === "playing" && g.turn === s.disc;
          return (
            <div key={s.disc} className="mcaro-pcard" data-turn={active ? "true" : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.avatarUrl} alt="" width={38} height={38} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong className={s.isRoyalGold ? "uno-royal" : undefined}>{s.displayName}</strong>
                <span className="uno-seat-sub inline-flex items-center gap-1.5" style={{ display: "inline-flex" }}>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background: s.disc === 1 ? "#E11D48" : "#E2B857",
                      display: "inline-block",
                    }}
                  />
                  <span>{s.disc === 1 ? "Đỏ Coral" : "Vàng Solar"}</span>
                </span>
              </div>
              {active ? (
                <span className="badge badge-aurora mapp-mono">{remainingSec}s</span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mc4-wrap">
        {/* Column Ghost Preview & Drop Triggers */}
        <div className="mc4-ghost-row" aria-label="Chọn cột thả quân">
          {Array.from({ length: C4_COLS }, (_, col) => {
            const colFull = g.board[c4Index(0, col)] !== 0;
            const showGhost = isMyTurn && !colFull && hoverCol === col;
            return (
              <button
                key={col}
                type="button"
                className="mc4-col-btn"
                disabled={!isMyTurn || busy || colFull}
                aria-label={`Thả quân vào cột ${col + 1}`}
                onMouseEnter={() => setHoverCol(col)}
                onMouseLeave={() => setHoverCol(null)}
                onFocus={() => setHoverCol(col)}
                onBlur={() => setHoverCol(null)}
                onClick={() => void act({ type: "drop", col })}
              >
                <span
                  className="mc4-ghost-disc"
                  data-disc={myDisc === 2 ? "gold" : "red"}
                  data-visible={showGhost ? "true" : undefined}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        {/* 7x6 Midnight Blue Connect 4 Frame */}
        <div className="mc4-frame" role="grid" aria-label="Khung Nối 4 7x6">
          {Array.from({ length: C4_ROWS }, (_, row) =>
            Array.from({ length: C4_COLS }, (__, col) => {
              const idx = c4Index(row, col);
              const val = g.board[idx];
              const colFull = g.board[c4Index(0, col)] !== 0;
              const isLast = g.lastMove?.index === idx;
              const isWin = winSet.has(idx);

              return (
                <button
                  key={idx}
                  type="button"
                  className="mc4-slot"
                  disabled={!isMyTurn || busy || colFull}
                  aria-label={`Cột ${col + 1} Hàng ${row + 1}${val === 1 ? ": Đỏ" : val === 2 ? ": Vàng" : ""}`}
                  onMouseEnter={() => setHoverCol(col)}
                  onMouseLeave={() => setHoverCol(null)}
                  onClick={() => void act({ type: "drop", col })}
                >
                  {val !== 0 ? (
                    <motion.span
                      key={`${idx}-${val}`}
                      className="mc4-disc"
                      data-disc={val === 1 ? "red" : "gold"}
                      data-win={isWin ? "true" : undefined}
                      data-last={isLast ? "true" : undefined}
                      initial={
                        isLast && !prefersReduced
                          ? { y: -(row + 1) * 54, opacity: 0.9 }
                          : false
                      }
                      animate={{ y: 0, opacity: 1 }}
                      transition={
                        prefersReduced
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 360, damping: 24 }
                      }
                    />
                  ) : null}
                </button>
              );
            }),
          )}
        </div>
      </div>

      {myDisc && g.status === "playing" ? (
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

      <GameModal open={room.status === "finished"} titleId="c4-end-title">
        <h1 id="c4-end-title" style={{ fontSize: 21, margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
          {g.isDraw ? (
            <>
              <Handshake size={20} strokeWidth={1.5} aria-hidden="true" />
              <span>Khung đầy — Hòa</span>
            </>
          ) : myDisc && g.winnerDisc === myDisc ? (
            <>
              <Trophy size={20} strokeWidth={1.5} aria-hidden="true" style={{ color: "#E2C375" }} />
              <span>Chiến thắng</span>
            </>
          ) : (
            <>
              <Flag size={18} strokeWidth={1.5} aria-hidden="true" />
              <span>
                {g.winnerDisc === 1 ? room.redSeat.displayName : room.goldSeat.displayName} thắng
              </span>
            </>
          )}
        </h1>
        <p className="muted">
          {g.endReason === "four_in_row"
            ? "Kết nối thành công 4 quân thẳng hàng."
            : g.endReason === "timeout"
              ? "Kết thúc do hết 20 giây suy nghĩ."
              : g.endReason === "resign"
                ? "Kết thúc do đầu hàng."
                : "Hòa nhau."}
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
          {myDisc ? (
            <button
              type="button"
              className="mapp-btn mapp-cta-btn"
              disabled={busy}
              onClick={() => void act({ type: "rematch" })}
            >
              <Repeat size={15} strokeWidth={1.5} aria-hidden="true" />
              <span>Chơi lại (Đổi màu)</span>
            </button>
          ) : null}
          <Link href="/moonys/games/connect4" className="mapp-btn mapp-btn-ghost">
            Về Sảnh Nối 4
          </Link>
        </div>
      </GameModal>
    </div>
  );
}
