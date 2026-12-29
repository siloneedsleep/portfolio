import { useCallback, useEffect, useRef, useState, type MouseEvent } from "react";
import { profileConfig } from "../config/profile";

interface AudioPlayerBarProps {
  entered: boolean;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s < 10 ? "0" : ""}${s}`;
}

const BAR_HEIGHTS = ["6px", "8px", "4px", "8px", "6px"];
const BAR_FALLBACK_DELAYS = ["0ms", "140ms", "280ms", "90ms", "210ms"];
const VOLUME_STORAGE_KEY = "yui_audio_volume";

function readInitialVolume(): number {
  try {
    const saved = window.localStorage.getItem(VOLUME_STORAGE_KEY);
    if (saved !== null) {
      const parsed = parseFloat(saved);
      if (Number.isFinite(parsed)) {
        return Math.max(0, Math.min(1, parsed));
      }
    }
  } catch {}
  return profileConfig.audio.targetVolume;
}

export function AudioPlayerBar({ entered }: AudioPlayerBarProps) {
  const tracks = profileConfig.audio.tracks;
  const audioRef = useRef<HTMLAudioElement>(null);
  const barRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const eqRafRef = useRef<number>(0);
  const fadeRafRef = useRef<number>(0);
  const baseTitleRef = useRef<string>(document.title);
  const initialVol = readInitialVolume();
  const lastVolRef = useRef<number>(initialVol > 0 ? initialVol : profileConfig.audio.targetVolume);
  const volumeRef = useRef<number>(initialVol);
  const shouldAutoPlayRef = useRef<boolean>(false);
  const hasStartedOnceRef = useRef<boolean>(false);
  const consecutiveErrorsRef = useRef<number>(0);

  const [trackIndex, setTrackIndex] = useState<number>(() =>
    profileConfig.audio.shuffleOnLoad && tracks.length > 1
      ? Math.floor(Math.random() * tracks.length)
      : 0,
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState<number>(initialVol);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasAnalyser, setHasAnalyser] = useState(false);

  const currentTrack = tracks[trackIndex] ?? tracks[0];

  const persistVolume = (v: number) => {
    volumeRef.current = v;
    try {
      window.localStorage.setItem(VOLUME_STORAGE_KEY, String(v));
    } catch {}
  };

  const ensureAnalyser = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || analyserRef.current) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);
      ctxRef.current = ctx;
      analyserRef.current = analyser;
      setHasAnalyser(true);
    } catch {}
  }, []);

  const stopEqLoop = useCallback(() => {
    if (eqRafRef.current) {
      window.cancelAnimationFrame(eqRafRef.current);
      eqRafRef.current = 0;
    }
  }, []);

  const startEqLoop = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser || eqRafRef.current) return;
    const bins = new Uint8Array(analyser.frequencyBinCount);
    const sampleIndices = [1, 3, 5, 8, 11];

    const render = () => {
      if (document.hidden || !analyserRef.current) {
        eqRafRef.current = 0;
        return;
      }
      analyser.getByteFrequencyData(bins);
      for (let i = 0; i < 5; i++) {
        const el = barRefs.current[i];
        if (!el) continue;
        const val = bins[sampleIndices[i]] / 255;
        const scale = Math.max(0.35, Math.min(1.5, 0.35 + val * 1.15));
        el.style.transform = `scaleY(${scale.toFixed(3)})`;
      }
      eqRafRef.current = window.requestAnimationFrame(render);
    };

    eqRafRef.current = window.requestAnimationFrame(render);
  }, []);

  const fadeVolumeTo = useCallback((target: number, durationMs: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeRafRef.current) window.cancelAnimationFrame(fadeRafRef.current);

    if (document.hidden) {
      audio.volume = target;
      return;
    }

    const startVol = audio.volume;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      audio.volume = next;
      if (progress < 1) {
        fadeRafRef.current = window.requestAnimationFrame(step);
      } else {
        fadeRafRef.current = 0;
      }
    };

    fadeRafRef.current = window.requestAnimationFrame(step);
  }, []);

  const playAudio = useCallback(
    async (withFade = false) => {
      const audio = audioRef.current;
      if (!audio) return;
      ensureAnalyser();
      if (ctxRef.current?.state === "suspended") {
        ctxRef.current.resume().catch(() => {});
      }
      const targetVol = volumeRef.current;
      audio.muted = targetVol === 0;
      if (withFade && targetVol > 0 && !document.hidden) {
        audio.volume = 0;
      } else {
        audio.volume = targetVol;
      }
      try {
        await audio.play();
        consecutiveErrorsRef.current = 0;
        if (withFade && targetVol > 0 && !document.hidden) {
          fadeVolumeTo(targetVol, profileConfig.audio.fadeDurationMs);
        }
      } catch {
        setIsPlaying(false);
      }
    },
    [ensureAnalyser, fadeVolumeTo],
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      shouldAutoPlayRef.current = true;
      void playAudio(false);
    } else {
      shouldAutoPlayRef.current = false;
      audio.pause();
    }
  }, [playAudio]);

  const nextTrack = useCallback(() => {
    shouldAutoPlayRef.current = true;
    if (tracks.length <= 1) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        void playAudio(false);
      }
      return;
    }
    setCurrentTime(0);
    setDuration(0);
    setTrackIndex((prev) => (prev + 1) % tracks.length);
  }, [playAudio, tracks.length]);

  const previousTrack = useCallback(() => {
    const audio = audioRef.current;
    if (audio && audio.currentTime > 3) {
      audio.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    shouldAutoPlayRef.current = true;
    if (tracks.length <= 1) {
      if (audio) {
        audio.currentTime = 0;
        void playAudio(false);
      }
      return;
    }
    setCurrentTime(0);
    setDuration(0);
    setTrackIndex((prev) => (prev - 1 + tracks.length) % tracks.length);
  }, [playAudio, tracks.length]);

  const adjustVolume = useCallback((delta: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeRafRef.current) {
      window.cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = 0;
    }
    const next = Number(Math.max(0, Math.min(1, volumeRef.current + delta)).toFixed(2));
    audio.muted = next === 0;
    audio.volume = next;
    if (next > 0) lastVolRef.current = next;
    setVolume(next);
    persistVolume(next);
  }, []);

  const toggleMute = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeRafRef.current) {
      window.cancelAnimationFrame(fadeRafRef.current);
      fadeRafRef.current = 0;
    }
    if (volumeRef.current > 0 && !audio.muted) {
      lastVolRef.current = volumeRef.current;
      audio.volume = 0;
      audio.muted = true;
      setVolume(0);
      persistVolume(0);
    } else {
      const restored = lastVolRef.current || profileConfig.audio.targetVolume;
      audio.muted = false;
      audio.volume = restored;
      setVolume(restored);
      persistVolume(restored);
    }
  }, []);

  const handleSeek = (e: MouseEvent<HTMLDivElement>) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || audio.duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    setCurrentTime(audio.currentTime);
  };

  useEffect(() => {
    if (!entered || hasStartedOnceRef.current) return;
    hasStartedOnceRef.current = true;
    shouldAutoPlayRef.current = true;
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = currentTrack.src;
    audio.load();
    void playAudio(true);
  }, [entered, currentTrack.src, playAudio]);

  useEffect(() => {
    if (!hasStartedOnceRef.current) return;
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = currentTrack.src;
    audio.load();
    if (shouldAutoPlayRef.current) {
      void playAudio(false);
    }
  }, [trackIndex, currentTrack.src, playAudio]);

  const handleError = useCallback(() => {
    if (!shouldAutoPlayRef.current || tracks.length <= 1) return;
    consecutiveErrorsRef.current += 1;
    if (consecutiveErrorsRef.current >= tracks.length) {
      setIsPlaying(false);
      return;
    }
    window.setTimeout(() => {
      setTrackIndex((prev) => (prev + 1) % tracks.length);
    }, 600);
  }, [tracks.length]);

  useEffect(() => {
    document.title = isPlaying
      ? `▶ ${currentTrack.title} — ${currentTrack.artist}`
      : baseTitleRef.current;

    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: currentTrack.title,
          artist: currentTrack.artist,
          album: "yui.siloneedsleep.xyz",
          artwork: [{ src: profileConfig.avatarUrl, sizes: "256x256", type: "image/png" }],
        });
        navigator.mediaSession.playbackState = isPlaying ? "playing" : "paused";
        navigator.mediaSession.setActionHandler("play", () => {
          shouldAutoPlayRef.current = true;
          void playAudio(false);
        });
        navigator.mediaSession.setActionHandler("pause", () => {
          shouldAutoPlayRef.current = false;
          audioRef.current?.pause();
        });
        navigator.mediaSession.setActionHandler("previoustrack", previousTrack);
        navigator.mediaSession.setActionHandler("nexttrack", nextTrack);
      } catch {}
    }
  }, [currentTrack, isPlaying, nextTrack, playAudio, previousTrack]);

  useEffect(() => {
    if (isPlaying && hasAnalyser && !document.hidden) {
      startEqLoop();
    } else {
      stopEqLoop();
    }
    const onVis = () => {
      if (document.hidden) {
        stopEqLoop();
      } else if (isPlaying && hasAnalyser) {
        startEqLoop();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      stopEqLoop();
    };
  }, [isPlaying, hasAnalyser, startEqLoop, stopEqLoop]);

  useEffect(() => {
    if (!entered) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest("a, button, input, textarea, [role='slider']")) return;
      if (e.key === " ") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        nextTrack();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        previousTrack();
      } else if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        toggleMute();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [entered, nextTrack, previousTrack, toggleMute, togglePlay]);

  useEffect(() => {
    return () => {
      if (fadeRafRef.current) window.cancelAnimationFrame(fadeRafRef.current);
      if (eqRafRef.current) window.cancelAnimationFrame(eqRafRef.current);
      ctxRef.current?.close().catch(() => {});
    };
  }, []);

  const pct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const muted = volume === 0;
  const volPct = Math.round(volume * 100);

  return (
    <div className="w-full max-w-[340px] select-none font-mono text-[11px] text-[#b89b9b]">
      <audio
        ref={audioRef}
        loop={false}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={nextTrack}
        onError={handleError}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
      />

      <div className="flex items-center justify-center gap-2">
        <img
          src={profileConfig.avatarUrl}
          alt=""
          className="h-[18px] w-[18px] shrink-0 rounded-[3px] object-cover opacity-90"
        />
        <span className="max-w-[175px] truncate text-[#f5e6e6]" title={currentTrack.title}>
          {currentTrack.title}
        </span>
        <span className="max-w-[90px] truncate text-[#b89b9b]/80" title={currentTrack.artist}>
          {currentTrack.artist}
        </span>
        <div className="flex h-2 shrink-0 items-center gap-[2px]" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              ref={(el) => {
                barRefs.current[i] = el;
              }}
              className={`block w-[2px] rounded-[1px] bg-[#9F7374] transition-opacity duration-300 ${
                isPlaying ? "opacity-90" : "opacity-35"
              } ${!hasAnalyser && isPlaying ? "eq-bar-fallback" : ""}`}
              style={{
                height: BAR_HEIGHTS[i],
                transform: isPlaying ? undefined : "scaleY(0.5)",
                animationDelay: BAR_FALLBACK_DELAYS[i],
              }}
            />
          ))}
        </div>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Audio seek progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        onClick={handleSeek}
        className="relative my-1.5 flex h-3 cursor-pointer items-center"
      >
        <div className="h-[1px] w-full bg-[#9F7374]/30">
          <div
            className="h-full bg-[#f3e3e3] transition-[width] duration-150 ease-linear"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center">
        <span className="justify-self-start text-[10px] tabular-nums text-[#b89b9b]/90">
          {formatTime(currentTime)}
          <span className="mx-1 text-[#9F7374]/50">/</span>
          {formatTime(duration)}
        </span>

        <div className="flex items-center">
          <button
            type="button"
            onClick={previousTrack}
            aria-label="Previous track"
            className="grid h-8 min-w-[26px] cursor-pointer place-items-center bg-transparent text-[#b89b9b] transition-colors hover:text-[#f5e6e6] active:scale-95"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause audio" : "Play audio"}
            className="grid h-8 w-8 cursor-pointer place-items-center bg-transparent text-[10px] text-[#f5e6e6] transition-transform hover:scale-105 active:scale-95"
          >
            {isPlaying ? "❚❚" : "▶"}
          </button>
          <button
            type="button"
            onClick={nextTrack}
            aria-label="Next track"
            className="grid h-8 min-w-[26px] cursor-pointer place-items-center bg-transparent text-[#b89b9b] transition-colors hover:text-[#f5e6e6] active:scale-95"
          >
            ›
          </button>
        </div>

        <div className="flex items-center justify-self-end">
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? "Unmute audio" : "Mute audio"}
            className="grid h-8 min-w-[26px] cursor-pointer place-items-center bg-transparent text-[10.5px] lowercase text-[#b89b9b] transition-colors hover:text-[#f5e6e6]"
          >
            {muted ? "mut" : "vol"}
          </button>
          <button
            type="button"
            onClick={() => adjustVolume(-0.1)}
            disabled={volume <= 0}
            aria-label="Decrease volume"
            className="grid h-8 min-w-[20px] cursor-pointer place-items-center bg-transparent text-[#b89b9b] transition-colors hover:text-[#f5e6e6] disabled:cursor-default disabled:opacity-30"
          >
            −
          </button>
          <span className="min-w-[4ch] text-center text-[10px] tabular-nums text-[#b89b9b]/90">
            {volPct}%
          </span>
          <button
            type="button"
            onClick={() => adjustVolume(0.1)}
            disabled={volume >= 1}
            aria-label="Increase volume"
            className="grid h-8 min-w-[20px] cursor-pointer place-items-center bg-transparent text-[#b89b9b] transition-colors hover:text-[#f5e6e6] disabled:cursor-default disabled:opacity-30"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
