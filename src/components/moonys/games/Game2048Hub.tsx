"use client";

import { RotateCcw, Save, Sparkles, Trophy, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { DebtClearedDialog } from "@/components/moonys/debt-cleared-dialog";
import { useDiscordPresence } from "@/components/moonys/discord-activity-provider";
import { GameModal } from "@/src/components/moonys/games/GameModal";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import {
  createInitial2048State,
  move2048Grid,
  type Direction2048,
  type State2048,
} from "@/src/lib/games/game2048";
import { gameSfx, isSfxMuted, setSfxMuted } from "@/src/lib/games/game-sfx";

const BEST_STORAGE_KEY = "moonys.2048.bestScore";

export function Game2048Hub({
  initialBestScore,
  initialBestTile,
}: {
  initialBestScore: number;
  initialBestTile: number;
}) {
  useDiscordPresence({
    details: "🔢 2048 Moonys",
    state: "Đang phá kỷ lục điểm số",
  });
  const [state, setState] = useState<State2048>(() => createInitial2048State());
  const [bestScore, setBestScore] = useState(initialBestScore);
  const [bestTile, setBestTile] = useState(initialBestTile);
  const [muted, setMuted] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [debtClearedWallet, setDebtClearedWallet] = useState<string | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const lastSubmittedScoreRef = useRef<number>(0);
  const swipeOriginRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setMuted(isSfxMuted());
    try {
      const localBest = Number(window.localStorage.getItem(BEST_STORAGE_KEY) || 0);
      if (Number.isFinite(localBest) && localBest > initialBestScore) {
        setBestScore(localBest);
      }
    } catch {
      return;
    }
  }, [initialBestScore]);

  const submitCurrentRun = useCallback(
    async (snap: State2048) => {
      if (snap.moves < 2 || snap.score <= 0 || snap.score === lastSubmittedScoreRef.current) {
        return;
      }
      lastSubmittedScoreRef.current = snap.score;
      setSyncing(true);
      setError(null);
      try {
        const durationSec = Math.max(1, (Date.now() - startedAtRef.current) / 1000);
        const res = await fetch("/moonys/api/games/2048/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: snap.score,
            maxTile: snap.maxTile,
            moves: snap.moves,
            durationSec,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          isNewBest?: boolean;
          bestScore?: number;
          bestTile?: number;
          coinsRewarded?: number;
          xpRewarded?: number;
          milestoneLabel?: string | null;
          dailyRewardRunsUsed?: number;
          dailyRewardRunsCap?: number;
          debt_cleared?: boolean;
          walletAfter?: number | null;
        };
        if (!res.ok) {
          setError(data.error || "Không thể đồng bộ điểm lúc này.");
          return;
        }
        if (typeof data.bestScore === "number") {
          setBestScore((prev) => Math.max(prev, data.bestScore!));
          try {
            window.localStorage.setItem(BEST_STORAGE_KEY, String(data.bestScore));
          } catch {
            // ignore storage quota
          }
        }
        if (typeof data.bestTile === "number") {
          setBestTile((prev) => Math.max(prev, data.bestTile!));
        }
        if (data.coinsRewarded && data.coinsRewarded > 0) {
          setBanner(
            `🎁 ${data.milestoneLabel}: +${data.coinsRewarded.toLocaleString("vi-VN")} MoonCoin · +${data.xpRewarded} EXP (${data.dailyRewardRunsUsed}/${data.dailyRewardRunsCap} lượt thưởng hôm nay)`,
          );
        } else if (data.isNewBest) {
          setBanner(`🏆 Kỷ lục cá nhân mới: ${snap.score.toLocaleString("vi-VN")} điểm!`);
        }
        if (data.debt_cleared) {
          setDebtClearedWallet(
            typeof data.walletAfter === "number"
              ? `${data.walletAfter.toLocaleString("vi-VN")} MoonCoin`
              : "0 MoonCoin",
          );
        }
      } catch {
        return;
      } finally {
        setSyncing(false);
      }
    },
    [],
  );

  const stepDirection = useCallback(
    (dir: Direction2048) => {
      setState((prev) => {
        if (prev.gameOver) return prev;
        if (prev.won2048 && !prev.endlessContinued) return prev;
        const outcome = move2048Grid(prev, dir);
        if (!outcome.moved) return prev;

        if (outcome.maxMerged >= 2048 && !prev.won2048) {
          gameSfx.victory();
        } else if (outcome.maxMerged > 0) {
          gameSfx.tileMerge(outcome.maxMerged);
        } else {
          gameSfx.tileSlide();
        }

        const next = outcome.state;
        if (next.score > bestScore) {
          setBestScore(next.score);
          try {
            window.localStorage.setItem(BEST_STORAGE_KEY, String(next.score));
          } catch {
            // ignore
          }
        }
        if (next.maxTile > bestTile) {
          setBestTile(next.maxTile);
        }
        if (next.gameOver || (next.won2048 && !prev.won2048)) {
          void submitCurrentRun(next);
        }
        return next;
      });
    },
    [bestScore, bestTile, submitCurrentRun],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      let dir: Direction2048 | null = null;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") dir = "left";
      else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") dir = "right";
      else if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") dir = "up";
      else if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") dir = "down";
      if (dir) {
        e.preventDefault();
        stepDirection(dir);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stepDirection]);

  const startNewGame = async () => {
    if (state.moves >= 4 && state.score > lastSubmittedScoreRef.current) {
      await submitCurrentRun(state);
    }
    startedAtRef.current = Date.now();
    lastSubmittedScoreRef.current = 0;
    setBanner(null);
    setError(null);
    setState(createInitial2048State());
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSfxMuted(next);
    if (!next) gameSfx.tick();
  };

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    swipeOriginRef.current = { x: e.clientX, y: e.clientY };
  };

  const handlePointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const start = swipeOriginRef.current;
    swipeOriginRef.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      stepDirection(dx > 0 ? "right" : "left");
    } else {
      stepDirection(dy > 0 ? "down" : "up");
    }
  };

  const show2048Modal = state.won2048 && !state.endlessContinued && !state.gameOver;

  return (
    <div className="uno-lobby m2048-stage">
      <DebtClearedDialog
        open={Boolean(debtClearedWallet)}
        formattedBalance={debtClearedWallet || "0 MoonCoin"}
        onClose={() => setDebtClearedWallet(null)}
      />

      <header className="uno-lobby-hero">
        <div>
          <Link href="/moonys/games" className="uno-back-link">
            ← Sảnh Game Hub
          </Link>
          <span className="eyebrow">MOONYS 2048 • SOLO ARCADE & MILESTONE REWARDS</span>
          <h1>
            🔢 <span className="mapp-text-gradient">2048 Moonys</span>
          </h1>
          <p className="muted">
            Vuốt trực tiếp trên bàn cờ hoặc dùng phím mũi tên / <code>WASD</code> để ghép ngọc Ánh
            Trăng. Đạt mốc <strong>128 / 512 / 1024 / 2048</strong> nhận thưởng MoonCoin + EXP (tối
            đa 3 lượt thưởng/ngày, hỗ trợ trả nợ tự động!).
          </p>
        </div>

        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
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
            className="mapp-btn mapp-btn-ghost"
            disabled={syncing || state.moves < 2 || state.score === lastSubmittedScoreRef.current}
            onClick={() => void submitCurrentRun(state)}
          >
            <Save size={15} aria-hidden="true" />
            <span>{syncing ? "Đang lưu…" : "Lưu điểm"}</span>
          </button>
          <button type="button" className="mapp-btn mapp-btn-lav" onClick={() => void startNewGame()}>
            <RotateCcw size={15} aria-hidden="true" />
            <span>🔄 Ván Mới</span>
          </button>
        </div>
      </header>

      {error ? (
        <div className="uno-alert" role="alert">
          {error}
        </div>
      ) : null}

      {banner ? (
        <SpotlightGlassCard style={{ marginBottom: 14, padding: "12px 16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#A7F3D0", fontWeight: 600 }}>
            <Sparkles size={16} aria-hidden="true" />
            <span>{banner}</span>
          </div>
        </SpotlightGlassCard>
      ) : null}

      <div className="m2048-wrap">
        <div className="m2048-scores">
          <div className="m2048-scorebox">
            <span>ĐIỂM HIỆN TẠI</span>
            <strong className="mapp-mono">
              <AnimatedNumber value={state.score} />
            </strong>
          </div>
          <div className="m2048-scorebox">
            <span>
              <Trophy size={12} aria-hidden="true" /> KỶ LỤC CÁ NHÂN
            </span>
            <strong className="mapp-mono" style={{ color: "#C8B6FF" }}>
              <AnimatedNumber value={bestScore} />
            </strong>
          </div>
          <div className="m2048-scorebox">
            <span>NGỌC CAO NHẤT</span>
            <strong className="mapp-mono" style={{ color: bestTile >= 2048 ? "#FDE68A" : "#38BDF8" }}>
              {Math.max(state.maxTile, bestTile)}
            </strong>
          </div>
        </div>

        <div
          className="m2048-board"
          role="application"
          aria-label="Bàn 2048 4x4 — dùng phím mũi tên hoặc vuốt để ghép số"
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
        >
          {state.grid.map((val, idx) => (
            <div
              key={idx}
              className="m2048-tile"
              data-val={val > 2048 ? "super" : val > 0 ? String(val) : "0"}
              data-spawn={state.lastSpawnedIndex === idx ? "true" : undefined}
            >
              {val > 0 ? <span className="mapp-mono">{val}</span> : null}
            </div>
          ))}
        </div>

        {/* Accessible D-Pad Fallback Controls */}
        <div className="m2048-dpad" role="group" aria-label="Phím điều hướng 2048">
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => stepDirection("left")}>
            ← Trái
          </button>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => stepDirection("up")}>
            ↑ Lên
          </button>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => stepDirection("down")}>
            ↓ Xuống
          </button>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => stepDirection("right")}>
            Phải →
          </button>
        </div>
      </div>

      {/* 2048 Celebration Modal with Endless Option */}
      <GameModal open={show2048Modal} titleId="m2048-win-title">
        <h1 id="m2048-win-title" className="mapp-text-gold" style={{ fontSize: 22, margin: 0 }}>
          👑 Chạm Đỉnh Ngọc 2048!
        </h1>
        <p className="muted">
          Điểm hiện tại: <strong className="mapp-mono">{state.score.toLocaleString("vi-VN")}</strong>.
          Điểm của bạn đã được đồng bộ lên bảng xếp hạng server!
        </p>
        <div className="uno-modal-actions">
          <button
            type="button"
            className="mapp-btn mapp-cta-btn"
            onClick={() => setState((prev) => ({ ...prev, endlessContinued: true }))}
          >
            ♾️ Tiếp Tục Chế Độ Vô Tận (4096+)
          </button>
          <button type="button" className="mapp-btn mapp-btn-ghost" onClick={() => void startNewGame()}>
            🔄 Ván Mới
          </button>
        </div>
      </GameModal>

      {/* Game Over Modal */}
      <GameModal open={state.gameOver} titleId="m2048-over-title">
        <h1 id="m2048-over-title" style={{ fontSize: 21, margin: 0 }}>
          🏁 Hết Nước Ghép!
        </h1>
        <p className="muted">
          Tổng điểm: <strong className="mapp-mono">{state.score.toLocaleString("vi-VN")}</strong> ·
          Ngọc lớn nhất: <strong className="mapp-mono">{state.maxTile}</strong>
        </p>
        <div className="uno-modal-actions">
          <button type="button" className="mapp-btn mapp-cta-btn" onClick={() => void startNewGame()}>
            🔄 Chơi Ván Mới
          </button>
          <Link href="/moonys/games" className="mapp-btn mapp-btn-ghost">
            Về Sảnh Game Hub
          </Link>
        </div>
      </GameModal>
    </div>
  );
}
