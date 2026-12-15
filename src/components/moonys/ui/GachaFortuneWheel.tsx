"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
} from "framer-motion";
import { Sparkles, Volume2, VolumeX } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

export type FortuneWheelSegment = {
  id: string;
  label: string;
  shortLabel?: string;
  amount: number;
  color: string;
  isJackpot: boolean;
  weightPercent: number;
};

export interface GachaFortuneWheelProps {
  segments: FortuneWheelSegment[];
  winningIndex: number;
  stopAngleOffset: number;
  spinDurationMs?: number;
  keyType: "owo" | "vnd";
  muted: boolean;
  onToggleMute: () => void;
  audioCtx: AudioContext | null;
  onSpinComplete: () => void;
}

function polarFromTopClockwise(
  cx: number,
  cy: number,
  radius: number,
  angleDegFromTop: number,
): { x: number; y: number } {
  const rad = ((angleDegFromTop - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarFromTopClockwise(cx, cy, radius, startDeg);
  const end = polarFromTopClockwise(cx, cy, radius, endDeg);
  const largeArcFlag = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
    "Z",
  ].join(" ");
}

function playPointerTick(ctx: AudioContext | null): void {
  if (!ctx || ctx.state !== "running") return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.032);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.034);
  } catch {
    // Ignore Web Audio glitches on restricted devices
  }
}

export function playWinChime(
  ctx: AudioContext | null,
  isJackpot: boolean,
): void {
  if (!ctx || ctx.state !== "running") return;
  try {
    const notes = isJackpot
      ? [523.25, 659.25, 783.99, 1046.5]
      : [440, 554.37, 659.25];
    const base = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const start = base + idx * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.075, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.45);
    });
  } catch {
    // Ignore Web Audio glitches
  }
}

export function GachaFortuneWheel({
  segments,
  winningIndex,
  stopAngleOffset,
  spinDurationMs = 15_000,
  keyType,
  muted,
  onToggleMute,
  audioCtx,
  onSpinComplete,
}: GachaFortuneWheelProps) {
  const prefersReduced = useReducedMotion();
  const rotation = useMotionValue(0);
  const needleRotate = useMotionValue(0);

  const totalSec = Math.max(1, Math.round(spinDurationMs / 1000));
  const [secondsLeft, setSecondsLeft] = useState<number>(totalSec);
  const [passingLabel, setPassingLabel] = useState<string>(
    segments[0]?.label || "",
  );

  const mutedRef = useRef(muted);
  mutedRef.current = muted;
  const audioCtxRef = useRef(audioCtx);
  audioCtxRef.current = audioCtx;
  const onCompleteRef = useRef(onSpinComplete);
  onCompleteRef.current = onSpinComplete;

  const lastSliceRef = useRef<number>(-1);
  const lastTickMsRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);

  const sliceCount = Math.max(1, segments.length);
  const sliceDeg = 360 / sliceCount;

  const targetRotationDeg = useMemo(() => {
    const safeIdx = Math.max(0, Math.min(sliceCount - 1, winningIndex));
    const sliceCenterDeg = (safeIdx + 0.5) * sliceDeg;
    const clampedOffset = Math.max(
      -sliceDeg * 0.34,
      Math.min(sliceDeg * 0.34, stopAngleOffset),
    );
    return 9 * 360 - sliceCenterDeg - clampedOffset;
  }, [sliceCount, sliceDeg, stopAngleOffset, winningIndex]);

  const triggerNeedleTick = useCallback(() => {
    if (!prefersReduced) {
      animate(needleRotate, [-18, 0], {
        duration: 0.12,
        ease: "easeOut",
      });
    }
    const nowMs = performance.now();
    if (!mutedRef.current && nowMs - lastTickMsRef.current >= 44) {
      lastTickMsRef.current = nowMs;
      playPointerTick(audioCtxRef.current);
    }
  }, [needleRotate, prefersReduced]);

  useEffect(() => {
    const unsub = rotation.on("change", (deg) => {
      const norm = ((deg % 360) + 360) % 360;
      const wheelAngleAtTop = (360 - norm) % 360;
      const idx = Math.floor(wheelAngleAtTop / sliceDeg) % sliceCount;
      if (idx !== lastSliceRef.current) {
        if (lastSliceRef.current !== -1) {
          triggerNeedleTick();
        }
        lastSliceRef.current = idx;
        if (segments[idx]) {
          setPassingLabel(segments[idx].label);
        }
      }
    });
    return () => unsub();
  }, [rotation, segments, sliceCount, sliceDeg, triggerNeedleTick]);

  useEffect(() => {
    completedRef.current = false;
    rotation.set(0);
    lastSliceRef.current = 0;

    const startedAt = performance.now();
    const countdownId = window.setInterval(() => {
      const elapsed = performance.now() - startedAt;
      const remain = Math.max(0, Math.ceil((spinDurationMs - elapsed) / 1000));
      setSecondsLeft(remain);
    }, 120);

    // Block accidental tab close/reload while the 15s spin is running
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!completedRef.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    const controls = animate(rotation, targetRotationDeg, {
      duration: spinDurationMs / 1000,
      ease: [0.1, 0.86, 0.18, 1],
      onComplete: () => {
        if (completedRef.current) return;
        completedRef.current = true;
        setSecondsLeft(0);
        const wonSeg = segments[winningIndex];
        if (wonSeg) {
          setPassingLabel(wonSeg.label);
        }
        if (!mutedRef.current) {
          playWinChime(
            audioCtxRef.current,
            Boolean(wonSeg?.isJackpot || keyType === "vnd"),
          );
        }
        onCompleteRef.current();
      },
    });

    return () => {
      window.clearInterval(countdownId);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      controls.stop();
    };
  }, [
    keyType,
    rotation,
    segments,
    spinDurationMs,
    targetRotationDeg,
    winningIndex,
  ]);

  const isRoyal = keyType === "vnd";
  const rimAccent = isRoyal ? "#F59E0B" : "#A855F7";

  const studs = useMemo(
    () =>
      Array.from({ length: 16 }, (_, idx) => {
        const pt = polarFromTopClockwise(160, 160, 146, idx * (360 / 16));
        return { id: idx, x: pt.x, y: pt.y };
      }),
    [],
  );

  return (
    <motion.div
      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.88 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94 }}
      transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
      className="flex w-full flex-col items-center py-2"
    >
      {/* Top Status & Mute Bar */}
      <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-300/30 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-100">
          <Sparkles
            size={13}
            strokeWidth={1.8}
            className={isRoyal ? "text-amber-300" : "text-purple-300"}
            aria-hidden="true"
          />
          <span>
            {secondsLeft <= 4
              ? "Kim đang rà sát ô thưởng..."
              : "Đang xoay vòng quay nhân phẩm..."}
          </span>
          <span className="mapp-mono rounded-full bg-black/35 px-2 py-0.5 text-[11px] text-amber-200">
            {secondsLeft}s
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? "Bật âm thanh vòng quay" : "Tắt âm thanh vòng quay"}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-purple-100 transition hover:bg-white/[0.12]"
        >
          {muted ? (
            <>
              <VolumeX size={13.5} strokeWidth={1.7} aria-hidden="true" />
              <span>Tắt tiếng</span>
            </>
          ) : (
            <>
              <Volume2 size={13.5} strokeWidth={1.7} aria-hidden="true" />
              <span>Âm thanh</span>
            </>
          )}
        </button>
      </div>

      {/* Wheel Stage */}
      <div className="relative mx-auto aspect-square w-full max-w-[300px] select-none sm:max-w-[332px]">
        {/* Ambient Outer Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-4 rounded-full blur-2xl"
          style={{
            background: isRoyal
              ? "radial-gradient(circle, rgba(245, 158, 11, 0.34) 0%, rgba(16, 185, 129, 0.14) 55%, transparent 75%)"
              : "radial-gradient(circle, rgba(168, 85, 247, 0.36) 0%, rgba(56, 189, 248, 0.16) 55%, transparent 75%)",
          }}
        />

        {/* 12 O'Clock Jeweled Pointer Needle */}
        <motion.div
          aria-hidden="true"
          style={{
            rotate: needleRotate,
            transformOrigin: "50% 18%",
          }}
          className="pointer-events-none absolute left-1/2 top-0 z-20 -translate-x-1/2 -translate-y-1"
        >
          <svg width="36" height="44" viewBox="0 0 36 44">
            <defs>
              <linearGradient id="mny-needle-grad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="55%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#B45309" />
              </linearGradient>
            </defs>
            <path
              d="M18 42 L5 12 A13 13 0 1 1 31 12 Z"
              fill="url(#mny-needle-grad)"
              stroke="#FFFBEB"
              strokeWidth="1.8"
            />
            <circle cx="18" cy="12" r="4.5" fill="#1E1B4B" stroke="#FDE68A" strokeWidth="1.5" />
          </svg>
        </motion.div>

        {/* Outer Static Rim + Rotating Wheel Group */}
        <svg
          viewBox="0 0 320 320"
          className="relative z-10 h-full w-full drop-shadow-[0_20px_44px_rgba(0,0,0,0.65)]"
          role="img"
          aria-label="Vòng quay nhân phẩm Moonys Gacha"
        >
          <defs>
            <radialGradient id="mny-wheel-rim" cx="50%" cy="50%" r="50%">
              <stop offset="82%" stopColor="#140C28" />
              <stop offset="94%" stopColor={rimAccent} stopOpacity="0.55" />
              <stop offset="100%" stopColor="#090514" />
            </radialGradient>
            <radialGradient id="mny-slice-vignette" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.16" />
              <stop offset="72%" stopColor="#000000" stopOpacity="0" />
              <stop offset="100%" stopColor="#05020D" stopOpacity="0.46" />
            </radialGradient>
          </defs>

          {/* Outer Bezel */}
          <circle
            cx="160"
            cy="160"
            r="154"
            fill="url(#mny-wheel-rim)"
            stroke={isRoyal ? "rgba(253, 224, 71, 0.55)" : "rgba(216, 180, 254, 0.42)"}
            strokeWidth="2.5"
          />

          {/* 16 Perimeter Studs */}
          {studs.map((stud) => (
            <circle
              key={stud.id}
              cx={stud.x}
              cy={stud.y}
              r="2.8"
              fill={stud.id % 2 === 0 ? "#FDE047" : "#E9D5FF"}
              opacity={stud.id % 2 === 0 ? 0.95 : 0.65}
            />
          ))}

          {/* Rotating Pie Wheel */}
          <motion.g
            style={{
              rotate: rotation,
              originX: "160px",
              originY: "160px",
            }}
          >
            {segments.map((seg, idx) => {
              const startDeg = idx * sliceDeg;
              const endDeg = (idx + 1) * sliceDeg;
              const midDeg = startDeg + sliceDeg / 2;
              const labelPos = polarFromTopClockwise(160, 160, 92, midDeg);
              // Rotate text radially outward from center so every slice is crisp and legible
              const textRotate = midDeg - 90;
              const displayLabel = seg.shortLabel || seg.label;

              return (
                <g key={`${seg.id}-${idx}`}>
                  <path
                    d={buildSlicePath(160, 160, 136, startDeg, endDeg)}
                    fill={seg.color}
                    fillOpacity={seg.isJackpot ? 0.92 : 0.78}
                    stroke="rgba(255, 255, 255, 0.22)"
                    strokeWidth="1.4"
                  />
                  <g
                    transform={`translate(${labelPos.x.toFixed(2)}, ${labelPos.y.toFixed(2)}) rotate(${textRotate.toFixed(2)})`}
                  >
                    <text
                      x="0"
                      y="0"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={seg.isJackpot ? "#FFFBEB" : "#F8FAFC"}
                      fontSize={sliceCount > 8 ? "10" : "11.5"}
                      fontWeight={seg.isJackpot ? "800" : "700"}
                      style={{
                        fontFamily: "var(--font-moonys-mono), monospace",
                        paintOrder: "stroke",
                        stroke: "rgba(8, 4, 20, 0.72)",
                        strokeWidth: "2.6px",
                        letterSpacing: "0.02em",
                      }}
                    >
                      {seg.isJackpot ? `★ ${displayLabel}` : displayLabel}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Soft Radial Shading Overlay */}
            <circle
              cx="160"
              cy="160"
              r="136"
              fill="url(#mny-slice-vignette)"
              pointerEvents="none"
            />
          </motion.g>

          {/* Center Emblem Hub */}
          <circle
            cx="160"
            cy="160"
            r="30"
            fill="#120924"
            stroke={isRoyal ? "#FDE047" : "#D8B4FE"}
            strokeWidth="3"
          />
          <circle
            cx="160"
            cy="160"
            r="22"
            fill={isRoyal ? "rgba(245, 158, 11, 0.22)" : "rgba(168, 85, 247, 0.25)"}
            stroke="rgba(255, 255, 255, 0.22)"
            strokeWidth="1"
          />
          <text
            x="160"
            y="161"
            textAnchor="middle"
            dominantBaseline="central"
            fill="#FEF08A"
            fontSize="16"
            fontWeight="800"
          >
            {isRoyal ? "₫" : "✦"}
          </text>
        </svg>
      </div>

      {/* Live Passing Slice Readout */}
      <div className="mt-4 inline-flex items-center gap-2 rounded-2xl border border-white/12 bg-[#0E0720]/80 px-4 py-2 text-xs text-purple-100 shadow-inner">
        <span className="text-purple-200/70">Kim đang chỉ:</span>
        <strong className="mapp-mono text-sm text-amber-200">
          {passingLabel}
        </strong>
      </div>
    </motion.div>
  );
}
