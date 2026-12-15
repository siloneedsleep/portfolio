"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Music2, Radio, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Marquee from "react-fast-marquee";
import {
  type ActiveBroadcastItem,
  type ActiveCelebrationItem,
  BROADCAST_THEMES,
} from "./jukebox-catalog";

const SEEN_EFFECTS_STORAGE_KEY = "moonys_seen_jukebox_effects_v1";

function readSeenEffects(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(SEEN_EFFECTS_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr)
      ? new Set(arr.filter((v): v is string => typeof v === "string"))
      : new Set();
  } catch {
    return new Set();
  }
}

function markEffectSeen(eventId: string): void {
  if (typeof window === "undefined") return;
  try {
    const seen = Array.from(readSeenEffects());
    seen.push(eventId);
    const trimmed = seen.slice(-40);
    window.localStorage.setItem(
      SEEN_EFFECTS_STORAGE_KEY,
      JSON.stringify(trimmed),
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function MoonysBroadcastOverlay() {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();

  const [broadcasts, setBroadcasts] = useState<ActiveBroadcastItem[]>([]);
  const [dismissedHeadId, setDismissedHeadId] = useState<string | null>(null);
  const [toastEffect, setToastEffect] = useState<ActiveCelebrationItem | null>(
    null,
  );

  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
      timersRef.current = [];
    };
  }, []);

  const playCelebrationBurst = useCallback(
    (effect: ActiveCelebrationItem) => {
      setToastEffect(effect);
      const hideToastTimer = window.setTimeout(() => {
        setToastEffect((curr) =>
          curr?.eventId === effect.eventId ? null : curr,
        );
      }, 4600);
      timersRef.current.push(hideToastTimer);

      if (prefersReduced) return;

      try {
        const launch = confetti.create(undefined, {
          resize: true,
          useWorker: true,
        });

        const shapeFactory = (
          confetti as unknown as {
            shapeFromText?: (opts: {
              text: string;
              scalar?: number;
            }) => confetti.Shape;
          }
        ).shapeFromText;

        const isHearts = effect.effectType === "heart_rain";
        const shapes: confetti.Shape[] | undefined = shapeFactory
          ? isHearts
            ? [
                shapeFactory({ text: "❤️", scalar: 2 }),
                shapeFactory({ text: "✨", scalar: 1.8 }),
              ]
            : [
                shapeFactory({ text: "🎆", scalar: 2 }),
                shapeFactory({ text: "🌙", scalar: 1.9 }),
                shapeFactory({ text: "✨", scalar: 1.8 }),
              ]
          : undefined;

        const colors = isHearts
          ? ["#FB7185", "#F472B6", "#F9A8D4", "#FEF08A"]
          : ["#FDE047", "#C084FC", "#38BDF8", "#34D399"];

        const fireWave = (originX: number, originY: number, count: number) => {
          void launch({
            particleCount: count,
            spread: 82,
            startVelocity: isHearts ? 28 : 38,
            scalar: shapes ? 1.55 : 1.05,
            shapes,
            colors,
            origin: { x: originX, y: originY },
            disableForReducedMotion: true,
          });
        };

        // Crisp 3-second multi-wave burst (auto-stops cleanly after 2.4s launch)
        fireWave(0.25, 0.55, 36);
        fireWave(0.75, 0.55, 36);

        const t1 = window.setTimeout(() => {
          fireWave(0.5, 0.42, 46);
        }, 900);
        const t2 = window.setTimeout(() => {
          fireWave(0.32, 0.48, 32);
          fireWave(0.68, 0.48, 32);
        }, 1900);

        timersRef.current.push(t1, t2);
      } catch {
        // Ignore worker limitations
      }
    },
    [prefersReduced],
  );

  const pollActiveJukebox = useCallback(async () => {
    if (typeof document !== "undefined" && document.hidden) return;
    if (pathname === "/moonys/login") return;

    try {
      const res = await fetch("/moonys/api/jukebox/active", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        broadcasts?: ActiveBroadcastItem[];
        latestEffect?: ActiveCelebrationItem | null;
      };
      if (!data.ok) return;

      if (Array.isArray(data.broadcasts)) {
        setBroadcasts(data.broadcasts);
      }

      if (data.latestEffect && data.latestEffect.eventId) {
        const seen = readSeenEffects();
        if (!seen.has(data.latestEffect.eventId)) {
          markEffectSeen(data.latestEffect.eventId);
          playCelebrationBurst(data.latestEffect);
        }
      }
    } catch {
      // Silent network poll fallback
    }
  }, [pathname, playCelebrationBurst]);

  useEffect(() => {
    if (pathname === "/moonys/login") return;
    void pollActiveJukebox();

    const intervalId = window.setInterval(() => {
      void pollActiveJukebox();
    }, 10_000);

    const onCustomRefresh = () => {
      void pollActiveJukebox();
    };
    window.addEventListener("moonys:jukebox-refresh", onCustomRefresh);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("moonys:jukebox-refresh", onCustomRefresh);
    };
  }, [pathname, pollActiveJukebox]);

  if (pathname === "/moonys/login") {
    return null;
  }

  const headBroadcast = broadcasts[0] ?? null;
  const showTicker =
    Boolean(headBroadcast) && dismissedHeadId !== headBroadcast?.broadcastId;
  const leadTheme = headBroadcast
    ? BROADCAST_THEMES[headBroadcast.theme] || BROADCAST_THEMES.cosmic
    : BROADCAST_THEMES.cosmic;

  if (!showTicker && !toastEffect) {
    return null;
  }

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[72px] z-[25] flex flex-col items-center gap-2 px-3"
      aria-live="polite"
    >
      {/* Server-Wide Celebration Toast */}
      <AnimatePresence>
        {toastEffect ? (
          <motion.div
            key={`toast-${toastEffect.eventId}`}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto inline-flex max-w-[94vw] items-center gap-2.5 rounded-full border border-amber-300/45 bg-[#150A2C]/90 px-4 py-2 text-xs text-white shadow-[0_14px_36px_rgba(0,0,0,0.6)] backdrop-blur-2xl"
          >
            <span className="text-base leading-none">
              {toastEffect.effectType === "heart_rain" ? "❤️" : "🎆"}
            </span>
            <span className="truncate">
              <strong className="text-amber-200">
                {toastEffect.displayName}
              </strong>{" "}
              {toastEffect.effectType === "heart_rain"
                ? "vừa rải Mưa Tim Lãng Mạn toàn server!"
                : "vừa bắn Pháo Hoa Đêm Trăng toàn server!"}
            </span>
            <Sparkles size={13} className="shrink-0 text-amber-300" />
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Active Paid Broadcast Marquee Ribbon */}
      <AnimatePresence>
        {showTicker && headBroadcast ? (
          <motion.div
            key={`ticker-${headBroadcast.broadcastId}`}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-auto flex w-full max-w-[620px] items-center gap-2 overflow-hidden rounded-full border px-3 py-1.5 shadow-[0_14px_34px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
            style={{
              borderColor: leadTheme.borderRgba,
              background: leadTheme.bgGradient,
              color: leadTheme.textHex,
            }}
          >
            <Link
              href="/moonys/jukebox"
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-black/35 px-2.5 py-0.5 text-[11px] font-bold text-white transition hover:bg-black/50"
              title="Mở Phòng Đĩa Than Moonys"
            >
              <Radio size={12} className="text-amber-300" />
              <span className="hidden sm:inline">Đài Moonys</span>
            </Link>

            <div className="min-w-0 flex-1 overflow-hidden text-xs">
              <Marquee pauseOnHover gradient={false} speed={42}>
                {broadcasts.map((item) => (
                  <span
                    key={item.broadcastId}
                    className="mx-6 inline-flex items-center gap-2"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.avatarUrl}
                      alt=""
                      width={18}
                      height={18}
                      className="h-[18px] w-[18px] rounded-full border border-white/25 object-cover"
                    />
                    <strong className="font-bold text-white">
                      {item.displayName}:
                    </strong>
                    <span>{item.message}</span>
                    {item.trackVibe ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] text-amber-200">
                        <Music2 size={10.5} />
                        <span>{item.trackVibe}</span>
                      </span>
                    ) : null}
                  </span>
                ))}
              </Marquee>
            </div>

            <button
              type="button"
              onClick={() => setDismissedHeadId(headBroadcast.broadcastId)}
              aria-label="Ẩn thanh phát thanh hiện tại"
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-black/30 text-white/80 transition hover:bg-black/50 hover:text-white"
            >
              <X size={12.5} strokeWidth={2} />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
