"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Disc3,
  Heart,
  Infinity as InfinityIcon,
  Music2,
  Pause,
  Play,
  Radio,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import Link from "next/link";
import React, {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "./animated-number";
import { SlideToConfirm } from "./SlideToConfirm";
import {
  type ActiveBroadcastItem,
  AMBIENT_VINYL_TRACKS,
  BROADCAST_PACKAGES,
  BROADCAST_THEMES,
  type BroadcastDurationKey,
  type BroadcastThemeKey,
  CELEBRATION_EFFECTS,
  type CelebrationEffectKey,
} from "./jukebox-catalog";

const BAR_COUNT = 20;

export function JukeboxLoungeHub({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = useReducedMotion();
  const [wallet, setWallet] = useState<number>(initialProfile.wallet);
  const [infiniteBalance, setInfiniteBalance] = useState<boolean>(
    initialProfile.infiniteBalance,
  );
  const [inDebt, setInDebt] = useState<boolean>(initialProfile.inDebt);

  // Turntable & Web Audio Analyser state
  const [selectedTrackIdx, setSelectedTrackIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [bars, setBars] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, (_, i) => 16 + ((i * 9) % 28)),
  );

  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);
  const chordTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const chordStepRef = useRef<number>(0);

  // Broadcast Composer state
  const [durationKey, setDurationKey] = useState<BroadcastDurationKey>("15m");
  const [theme, setTheme] = useState<BroadcastThemeKey>("cosmic");
  const [message, setMessage] = useState<string>("");
  const [trackVibe, setTrackVibe] = useState<string>("");
  const [submittingBroadcast, setSubmittingBroadcast] =
    useState<boolean>(false);

  // Celebration Effect state
  const [firingEffect, setFiringEffect] =
    useState<CelebrationEffectKey | null>(null);
  const [cooldownSec, setCooldownSec] = useState<number>(0);

  // Live Active Broadcast List
  const [activeBroadcasts, setActiveBroadcasts] = useState<
    ActiveBroadcastItem[]
  >([]);
  const [error, setError] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  const activeTrack = AMBIENT_VINYL_TRACKS[selectedTrackIdx];
  const activePkg = BROADCAST_PACKAGES.find((p) => p.key === durationKey)!;
  const isEconomyBanned = initialProfile.botBan?.scope === "economy";

  const loadActiveFeed = useCallback(async () => {
    try {
      const res = await fetch("/moonys/api/jukebox/active", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        broadcasts?: ActiveBroadcastItem[];
        effectCooldownRemainingSec?: number;
      };
      if (!data.ok) return;
      if (Array.isArray(data.broadcasts)) {
        setActiveBroadcasts(data.broadcasts);
      }
      if (typeof data.effectCooldownRemainingSec === "number") {
        setCooldownSec(data.effectCooldownRemainingSec);
      }
    } catch {
      // Ignore background fetch failures
    }
  }, []);

  useEffect(() => {
    void loadActiveFeed();
    const pollId = window.setInterval(() => {
      void loadActiveFeed();
    }, 10_000);
    return () => window.clearInterval(pollId);
  }, [loadActiveFeed]);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSec((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSec]);

  const stopSynthEngine = useCallback(() => {
    if (chordTimerRef.current !== null) {
      window.clearInterval(chordTimerRef.current);
      chordTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state === "running") {
      void audioCtxRef.current.suspend().catch(() => undefined);
    }
  }, []);

  const triggerLoFiChord = useCallback(
    (trackIdx: number) => {
      const ctx = audioCtxRef.current;
      const master = masterGainRef.current;
      if (!ctx || !master || ctx.state !== "running") return;

      const track = AMBIENT_VINYL_TRACKS[trackIdx];
      const chord =
        track.chordsHz[chordStepRef.current % track.chordsHz.length];
      chordStepRef.current += 1;

      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(980, now);
      filter.Q.setValueAtTime(1.2, now);
      filter.connect(master);

      // Warm lo-fi pad + soft arpeggio shimmer
      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now + idx * 0.08);
        gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
        gain.gain.linearRampToValueAtTime(0.055, now + idx * 0.08 + 0.16);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.5);
        osc.connect(gain);
        gain.connect(filter);
        osc.start(now + idx * 0.08);
        osc.stop(now + 2.6);
      });
    },
    [],
  );

  // Strictly user-gesture-initiated Web Audio Synth + AnalyserNode (fftSize = 64)
  const togglePlayback = useCallback(async () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopSynthEngine();
      return;
    }

    try {
      const AudioCtor =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;
      if (!AudioCtor) {
        setIsPlaying(true);
        return;
      }

      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        const ctx = new AudioCtor();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.78;

        const master = ctx.createGain();
        master.gain.setValueAtTime(0.75, ctx.currentTime);
        master.connect(analyser);
        analyser.connect(ctx.destination);

        audioCtxRef.current = ctx;
        analyserRef.current = analyser;
        masterGainRef.current = master;
      }

      if (audioCtxRef.current.state === "suspended") {
        await audioCtxRef.current.resume();
      }

      setIsPlaying(true);
    } catch {
      setIsPlaying(true);
    }
  }, [isPlaying, stopSynthEngine]);

  // Run chord loop & AnalyserNode frequency bar sampling while playing
  useEffect(() => {
    if (!isPlaying) return;

    triggerLoFiChord(selectedTrackIdx);
    const beatMs = Math.round((60 / activeTrack.bpm) * 1000 * 3);
    chordTimerRef.current = window.setInterval(() => {
      triggerLoFiChord(selectedTrackIdx);
    }, beatMs);

    const analyser = analyserRef.current;
    const freqBins = analyser
      ? new Uint8Array(analyser.frequencyBinCount)
      : null;

    const tickVisualizer = () => {
      if (analyser && freqBins && audioCtxRef.current?.state === "running") {
        analyser.getByteFrequencyData(freqBins);
        const nextBars = Array.from({ length: BAR_COUNT }, (_, i) => {
          const binIdx = Math.min(freqBins.length - 1, Math.floor(i * 0.9));
          const val = freqBins[binIdx] ?? 0;
          const syntheticPulse =
            Math.sin(performance.now() / 210 + i * 0.55) * 10 + 18;
          return Math.max(12, Math.min(100, Math.round((val / 255) * 85 + syntheticPulse)));
        });
        setBars(nextBars);
      }
      rafRef.current = window.requestAnimationFrame(tickVisualizer);
    };

    rafRef.current = window.requestAnimationFrame(tickVisualizer);

    return () => {
      if (chordTimerRef.current !== null) {
        window.clearInterval(chordTimerRef.current);
        chordTimerRef.current = null;
      }
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [activeTrack.bpm, isPlaying, selectedTrackIdx, triggerLoFiChord]);

  useEffect(() => {
    return () => {
      stopSynthEngine();
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, [stopSynthEngine]);

  async function executeBroadcast() {
    if (submittingBroadcast || inDebt || isEconomyBanned) return;
    if (!message.trim()) {
      const msg = "Hãy nhập nội dung lời nhắn trước khi phát sóng.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmittingBroadcast(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/jukebox/broadcast", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          durationKey,
          theme,
          message,
          trackVibe: trackVibe.trim() || `${activeTrack.title} — ${activeTrack.artist}`,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        broadcast?: ActiveBroadcastItem;
        wallet?: number;
        infiniteBalance?: boolean;
      };

      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể đăng phát thanh toàn web.";
        setError(msg);
        toast.error(msg);
        return;
      }

      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (data.broadcast) {
        setActiveBroadcasts((prev) => [data.broadcast!, ...prev].slice(0, 12));
      }

      setMessage("");
      const okMsg = `Đã phát sóng thông điệp lên Loa Toàn Web trong ${activePkg.label}.`;
      setNotice(okMsg);
      toast.success(okMsg);
      window.dispatchEvent(new CustomEvent("moonys:jukebox-refresh"));
    } catch {
      const msg = "Lỗi kết nối máy chủ Moonys. Vui lòng thử lại.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmittingBroadcast(false);
    }
  }

  async function handleBroadcastSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await executeBroadcast();
  }

  async function handleTriggerEffect(effectType: CelebrationEffectKey) {
    if (firingEffect || cooldownSec > 0 || inDebt || isEconomyBanned) return;

    setFiringEffect(effectType);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/jukebox/effect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ effectType }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        cooldownRemainingSec?: number;
        wallet?: number;
        infiniteBalance?: boolean;
      };

      if (!res.ok || !data.ok) {
        if (typeof data.cooldownRemainingSec === "number") {
          setCooldownSec(data.cooldownRemainingSec);
        }
        const msg = data.error || "Không thể kích hoạt hiệu ứng toàn server.";
        setError(msg);
        toast.error(msg);
        return;
      }

      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      setCooldownSec(30);
      const okMsg = `Đã kích hoạt ${CELEBRATION_EFFECTS[effectType].label} trên toàn web Moonys.`;
      setNotice(okMsg);
      toast.success(okMsg);
      window.dispatchEvent(new CustomEvent("moonys:jukebox-refresh"));
    } catch {
      const msg = "Lỗi kết nối khi bắn hiệu ứng.";
      setError(msg);
      toast.error(msg);
    } finally {
      setFiringEffect(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1140px] pb-8">
      {/* Header & Wallet */}
      <header className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="eyebrow">PHÒNG ĐĨA THAN &amp; ĐÀI PHÁT THANH MOONYS</span>
          <h1 className="m-0 mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
            Đĩa Than Lo-Fi &amp; Loa Toàn Server
          </h1>
          <p className="muted m-0 mt-1.5 max-w-[660px] text-sm">
            Thưởng thức đĩa than synth ánh trăng, phát sóng lời nhắn / tỏ tình
            chạy ngang toàn bộ trang Moonys hoặc bắn Pháo Hoa &amp; Mưa Tim đồng
            bộ tới mọi thành viên đang online.
          </p>
        </div>

        <div className="rounded-2xl border border-purple-300/25 bg-[#140A2A]/80 px-4 py-2.5 backdrop-blur-xl">
          <span className="block text-[11px] text-purple-200/70">
            Số dư ví MoonCoin
          </span>
          <strong
            className="text-base"
            style={{
              color: inDebt
                ? "#FDA4AF"
                : infiniteBalance
                  ? "#FDE68A"
                  : "#FFFFFF",
            }}
          >
            {infiniteBalance ? (
              <span className="mapp-mono inline-flex items-center gap-1.5">
                <InfinityIcon size={16} strokeWidth={1.6} />
                <span>Vô hạn</span>
              </span>
            ) : (
              <AnimatedNumber value={wallet} suffix=" MC" />
            )}
          </strong>
        </div>
      </header>

      {/* Alerts */}
      <AnimatePresence>
        {error ? (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="mb-4 flex items-center gap-2 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100"
          >
            <AlertCircle size={15} className="shrink-0 text-rose-300" />
            <span>{error}</span>
          </motion.div>
        ) : null}

        {notice ? (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className="mb-4 flex items-center gap-2 rounded-2xl border border-emerald-400/35 bg-emerald-500/15 px-4 py-3 text-xs text-emerald-100"
          >
            <CheckCircle2 size={15} className="shrink-0 text-emerald-300" />
            <span>{notice}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Main 2-Column Stage: Left Vinyl Turntable + Visualizer | Right Broadcast & Fireworks */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[420px_1fr]">
        {/* LEFT: VINYL TURNTABLE STAGE & ANALYSER VISUALIZER */}
        <section className="mapp-v2-glass-panel flex flex-col justify-between gap-5 p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-300/25 bg-purple-500/15 px-3 py-1 text-xs font-semibold text-purple-100">
              <Disc3
                size={14}
                className={isPlaying ? "animate-spin text-amber-300" : "text-purple-300"}
              />
              <span>{isPlaying ? "Đang quay đĩa Synth" : "Chế độ yên tĩnh"}</span>
            </div>

            <button
              type="button"
              onClick={() => void togglePlayback()}
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold text-white transition"
              style={{
                borderColor: isPlaying
                  ? "rgba(250, 204, 21, 0.55)"
                  : "rgba(192, 132, 252, 0.45)",
                background: isPlaying
                  ? "rgba(245, 158, 11, 0.22)"
                  : "linear-gradient(135deg, #7c3aed, #a855f7)",
              }}
            >
              {isPlaying ? (
                <>
                  <Pause size={13.5} />
                  <span>Tạm dừng âm thanh</span>
                  <Volume2 size={13.5} className="text-amber-300" />
                </>
              ) : (
                <>
                  <Play size={13.5} />
                  <span>Nghe thử Lo-Fi</span>
                  <VolumeX size={13.5} className="text-purple-200" />
                </>
              )}
            </button>
          </div>

          {/* Vinyl Platter + Animated Tonearm */}
          <div className="relative mx-auto flex h-[250px] w-[250px] items-center justify-center">
            {/* Ambient Glow */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full blur-2xl transition-all duration-500"
              style={{
                background: `radial-gradient(circle, ${activeTrack.accentHex}55 0%, transparent 72%)`,
              }}
            />

            {/* Rotating Vinyl Disc */}
            <motion.div
              animate={
                isPlaying && !prefersReduced ? { rotate: 360 } : { rotate: 0 }
              }
              transition={
                isPlaying && !prefersReduced
                  ? { duration: 5.5, repeat: Infinity, ease: "linear" }
                  : { duration: 0.4 }
              }
              className="relative grid h-[224px] w-[224px] place-items-center rounded-full border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
              style={{
                background:
                  "repeating-radial-gradient(circle at center, #0E091A 0px, #0E091A 4px, #1B1130 5px, #0D0718 7px)",
              }}
            >
              {/* Vinyl Sheen */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full"
                style={{
                  background:
                    "conic-gradient(from 35deg, transparent 0deg, rgba(255,255,255,0.12) 40deg, transparent 85deg, transparent 180deg, rgba(255,255,255,0.10) 220deg, transparent 265deg)",
                }}
              />

              {/* Glowing Center Label */}
              <div
                className="relative grid h-20 w-20 place-items-center rounded-full border-2 text-center shadow-inner"
                style={{
                  borderColor: "rgba(255, 255, 255, 0.35)",
                  background: `radial-gradient(circle, ${activeTrack.accentHex} 0%, #2E1065 100%)`,
                }}
              >
                <span className="mapp-mono px-1 text-[9.5px] font-extrabold uppercase tracking-wider text-white">
                  MOONYS
                </span>
                <div className="h-3.5 w-3.5 rounded-full border border-white/50 bg-[#090414]" />
              </div>
            </motion.div>

            {/* Tonearm Pivot & Needle */}
            <motion.div
              aria-hidden="true"
              animate={{ rotate: isPlaying ? 24 : 2 }}
              transition={{ type: "spring", stiffness: 180, damping: 22 }}
              style={{ transformOrigin: "82% 16%" }}
              className="pointer-events-none absolute right-1 top-2 z-20 h-36 w-24"
            >
              <svg viewBox="0 0 96 144" className="h-full w-full drop-shadow-lg">
                <circle
                  cx="78"
                  cy="22"
                  r="13"
                  fill="#1E1436"
                  stroke="#D8B4FE"
                  strokeWidth="2"
                />
                <circle cx="78" cy="22" r="5" fill="#FDE047" />
                <path
                  d="M78 22 L66 86 L36 122"
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <rect
                  x="27"
                  y="116"
                  width="14"
                  height="9"
                  rx="2.5"
                  transform="rotate(-38 34 120)"
                  fill={activeTrack.accentHex}
                  stroke="#FFFFFF"
                  strokeWidth="1.2"
                />
              </svg>
            </motion.div>
          </div>

          {/* Cosmic Frequency Bar Visualizer (Web Audio AnalyserNode + Ambient GPU Fallback) */}
          <div className="rounded-2xl border border-white/10 bg-[#0B0518]/80 p-3.5">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="truncate font-bold text-white">
                {activeTrack.title}
              </span>
              <span className="mapp-mono shrink-0 text-[11px] text-purple-200/70">
                {activeTrack.bpm} BPM
              </span>
            </div>

            <div
              className="flex h-12 items-end justify-between gap-1"
              aria-hidden="true"
            >
              {bars.map((heightPct, idx) => (
                <motion.span
                  key={idx}
                  animate={
                    isPlaying
                      ? { height: `${heightPct}%` }
                      : prefersReduced
                        ? { height: "18%" }
                        : {
                            height: [
                              `${16 + ((idx * 7) % 18)}%`,
                              `${28 + ((idx * 11) % 24)}%`,
                              `${16 + ((idx * 7) % 18)}%`,
                            ],
                          }
                  }
                  transition={
                    isPlaying
                      ? { duration: 0.08, ease: "linear" }
                      : {
                          duration: 2.2 + (idx % 4) * 0.35,
                          repeat: Infinity,
                          ease: "easeInOut",
                        }
                  }
                  className="flex-1 rounded-t-full"
                  style={{
                    background: `linear-gradient(180deg, #FEF08A 0%, ${activeTrack.accentHex} 60%, rgba(124, 58, 237, 0.35) 100%)`,
                    opacity: isPlaying ? 0.95 : 0.45,
                  }}
                />
              ))}
            </div>
          </div>

          {/* 4 Ambient Vinyl Synth Vibes Selector */}
          <div className="grid grid-cols-2 gap-2">
            {AMBIENT_VINYL_TRACKS.map((tr, idx) => {
              const active = idx === selectedTrackIdx;
              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    setSelectedTrackIdx(idx);
                    setTrackVibe(`${tr.title} — ${tr.artist}`);
                  }}
                  className="flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition"
                  style={{
                    borderColor: active
                      ? tr.accentHex
                      : "rgba(255, 255, 255, 0.1)",
                    background: active
                      ? "rgba(168, 85, 247, 0.18)"
                      : "rgba(255, 255, 255, 0.04)",
                  }}
                >
                  <Music2
                    size={13}
                    style={{ color: tr.accentHex }}
                    className="shrink-0"
                  />
                  <span className="truncate font-semibold text-white">
                    {tr.title}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* RIGHT: GLOBAL TICKER COMPOSER & SERVER-WIDE FIREWORKS */}
        <div className="grid gap-5">
          {/* 1. Global Ticker Broadcast Composer */}
          <section className="mapp-v2-glass-panel p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Radio size={18} strokeWidth={1.6} className="text-[#B8A9FF]" />
                <h2 className="m-0 text-lg font-semibold tracking-[-0.02em] text-[#F4F5F7]">
                  Loa Phát Thanh Toàn Web
                </h2>
              </div>
              <span className="text-xs text-purple-200/75">
                Hiển thị trực tiếp trên thanh Marquee mọi trang Moonys
              </span>
            </div>

            <form className="grid gap-4" onSubmit={handleBroadcastSubmit}>
              {/* Duration Package Picker */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-purple-200/80">
                  1. Chọn thời lượng phát sóng
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {BROADCAST_PACKAGES.map((pkg) => {
                    const active = durationKey === pkg.key;
                    return (
                      <button
                        key={pkg.key}
                        type="button"
                        onClick={() => setDurationKey(pkg.key)}
                        className="rounded-xl border p-2.5 text-center transition"
                        style={{
                          borderColor: active
                            ? "#C084FC"
                            : "rgba(255, 255, 255, 0.12)",
                          background: active
                            ? "rgba(168, 85, 247, 0.24)"
                            : "rgba(255, 255, 255, 0.04)",
                        }}
                      >
                        <div className="text-xs font-bold text-white">
                          {pkg.label}
                        </div>
                        <div className="mapp-mono mt-0.5 text-[11.5px] font-bold text-amber-200">
                          {(pkg.cost / 1_000_000).toFixed(
                            pkg.cost % 1_000_000 === 0 ? 0 : 1,
                          )}
                          M MC
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Theme Picker */}
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-purple-200/80">
                  2. Chọn sắc thái băng rôn
                </span>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    Object.keys(BROADCAST_THEMES) as BroadcastThemeKey[]
                  ).map((tKey) => {
                    const t = BROADCAST_THEMES[tKey];
                    const active = theme === tKey;
                    return (
                      <button
                        key={tKey}
                        type="button"
                        onClick={() => setTheme(tKey)}
                        className="rounded-xl border px-3 py-2 text-xs font-bold transition"
                        style={{
                          borderColor: active
                            ? t.borderRgba
                            : "rgba(255, 255, 255, 0.12)",
                          background: active
                            ? t.bgGradient
                            : "rgba(255, 255, 255, 0.04)",
                          color: t.textHex,
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Message Input */}
              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label
                    htmlFor="mny-jukebox-msg"
                    className="font-semibold text-purple-200/80"
                  >
                    3. Nội dung lời nhắn / tỏ tình
                  </label>
                  <span className="mapp-mono text-[11px] text-purple-200/65">
                    {message.length}/110
                  </span>
                </div>
                <input
                  id="mny-jukebox-msg"
                  type="text"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  maxLength={110}
                  required
                  placeholder="Chúc cả server Moonys buổi tối vui vẻ nha..."
                  className="w-full rounded-xl border border-purple-300/25 bg-[#0E0720]/80 px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-400"
                />
              </div>

              {/* Optional Song Vibe */}
              <div>
                <label
                  htmlFor="mny-jukebox-vibe"
                  className="mb-1 block text-xs font-semibold text-purple-200/80"
                >
                  Bài hát / Giai điệu đính kèm (tùy chọn)
                </label>
                <input
                  id="mny-jukebox-vibe"
                  type="text"
                  value={trackVibe}
                  onChange={(e) => setTrackVibe(e.target.value)}
                  maxLength={60}
                  placeholder={`${activeTrack.title} — ${activeTrack.artist}`}
                  className="w-full rounded-xl border border-white/12 bg-[#0E0720]/65 px-3.5 py-2 text-xs text-purple-100 outline-none focus:border-purple-400"
                />
              </div>

              <SlideToConfirm
                tone="lavender"
                label={
                  inDebt
                    ? "Đang âm nợ — Không thể phát loa"
                    : "Kéo để phát sóng lên Loa Toàn Web"
                }
                confirmedLabel="Đang phát sóng..."
                costLabel={
                  infiniteBalance
                    ? "Owner"
                    : `${(activePkg.cost / 1_000_000).toFixed(activePkg.cost % 1_000_000 === 0 ? 0 : 1)}M MC`
                }
                loading={submittingBroadcast}
                disabled={
                  submittingBroadcast ||
                  !message.trim() ||
                  inDebt ||
                  isEconomyBanned
                }
                onConfirm={executeBroadcast}
              />
            </form>
          </section>

          {/* 2. Server-Wide Fireworks & Heart Rain Launcher */}
          <section className="mapp-v2-glass-panel p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles size={17} strokeWidth={1.6} className="text-[#E5C158]" />
                <h2 className="m-0 text-base font-semibold tracking-[-0.02em] text-[#F4F5F7]">
                  Hiệu Ứng Toàn Màn Hình
                </h2>
              </div>
              {cooldownSec > 0 ? (
                <span className="mapp-mono rounded-full border border-amber-300/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                  Hồi chiêu server: {cooldownSec}s
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(
                Object.keys(CELEBRATION_EFFECTS) as CelebrationEffectKey[]
              ).map((eKey) => {
                const eff = CELEBRATION_EFFECTS[eKey];
                const isHearts = eKey === "heart_rain";
                return (
                  <div
                    key={eKey}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-black/25 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <strong className="text-sm text-white">
                          {eff.icon} {eff.label}
                        </strong>
                        <span className="mapp-mono text-xs font-bold text-amber-200">
                          5,000,000 MC
                        </span>
                      </div>
                      <p className="m-0 mt-1.5 text-xs leading-relaxed text-purple-200/75">
                        {eff.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={
                        Boolean(firingEffect) ||
                        cooldownSec > 0 ||
                        inDebt ||
                        isEconomyBanned
                      }
                      onClick={() => void handleTriggerEffect(eKey)}
                      className="mapp-btn w-full justify-center text-white"
                      style={{
                        minBlockSize: 42,
                        fontSize: 13,
                        fontWeight: 700,
                        background: isHearts
                          ? "linear-gradient(135deg, #db2777, #f43f5e)"
                          : "linear-gradient(135deg, #d97706, #9333ea)",
                      }}
                    >
                      {isHearts ? (
                        <Heart size={14} />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      <span>
                        {firingEffect === eKey
                          ? "Đang kích hoạt..."
                          : cooldownSec > 0
                            ? `Chờ ${cooldownSec}s`
                            : `Kích hoạt ${eff.label}`}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      {/* Active Broadcasts Feed */}
      <section className="mapp-v2-glass-panel mt-5 p-5">
        <h3 className="m-0 mb-3 text-sm font-bold uppercase tracking-wider text-purple-200/80">
          Các thông điệp đang phát sóng ({activeBroadcasts.length})
        </h3>
        {activeBroadcasts.length === 0 ? (
          <p className="muted m-0 text-xs">
            Hiện chưa có thông điệp nào trên Loa Toàn Web. Hãy là người đầu tiên
            lên sóng hôm nay!
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {activeBroadcasts.map((item) => {
              const t =
                BROADCAST_THEMES[item.theme] || BROADCAST_THEMES.cosmic;
              return (
                <div
                  key={item.broadcastId}
                  className="flex items-start gap-3 rounded-2xl border p-3"
                  style={{
                    borderColor: t.borderRgba,
                    background: "rgba(18, 9, 36, 0.72)",
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.avatarUrl}
                    alt=""
                    width={36}
                    height={36}
                    className="h-9 w-9 shrink-0 rounded-full border border-white/20 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <Link
                        href={`/moonys/u/${item.userId}`}
                        className="truncate text-xs font-bold text-white hover:underline"
                      >
                        {item.displayName}
                      </Link>
                      <span className="text-[10.5px] text-purple-200/65">
                        Gói {item.durationMin}p
                      </span>
                    </div>
                    <p className="m-0 mt-1 break-words text-xs text-purple-100">
                      {item.message}
                    </p>
                    {item.trackVibe ? (
                      <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-amber-200/90">
                        <Music2 size={11} />
                        <span className="truncate">{item.trackVibe}</span>
                      </div>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
