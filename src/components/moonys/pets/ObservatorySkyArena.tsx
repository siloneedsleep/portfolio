"use client";

import confetti from "canvas-confetti";
import { motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  Coins,
  Crosshair,
  Eye,
  Flame,
  Gift,
  Loader2,
  RotateCcw,
  Sparkles,
  Star,
  Wand2,
} from "lucide-react";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import {
  ASTRAL_PET_BY_ID,
  type AstralPetId,
  METEOR_HARD_PITY,
  PET_RARITY_META,
  type PetRarity,
  PLUCK_PRICING,
  type PluckMode,
} from "@/src/lib/astral-pets-catalog";
import { AnimatedTabs } from "@/src/components/moonys/ui/AnimatedTabs";
import { HolographicFoilCard } from "@/src/components/moonys/ui/HolographicFoilCard";
import { SlideToConfirm } from "@/src/components/moonys/ui/SlideToConfirm";
import { AstralPetEmblem } from "./AstralPetEmblem";

export interface HydratedPluckResult {
  index: number;
  petId: AstralPetId;
  name: string;
  title: string;
  rarity: PetRarity;
  isNew: boolean;
  essenceGained: number;
  isPityTriggered: boolean;
}

export interface PluckSuccessPayload {
  mode: PluckMode;
  count: 1 | 5 | 10;
  usedFreeDaily: boolean;
  costPaid: number;
  wallet: number;
  infiniteBalance: boolean;
  inDebt: boolean;
  results: HydratedPluckResult[];
  state: unknown;
}

interface ObservatorySkyArenaProps {
  freePluckAvailableToday: boolean;
  meteorPity: number;
  totalPlucks: number;
  wallet: number;
  infiniteBalance: boolean;
  inDebt: boolean;
  isEconomyBanned: boolean;
  onPluckCommitted: (payload: PluckSuccessPayload) => void;
  onInspectPet: (petId: AstralPetId) => void;
}

type RevealStage = "idle" | "plucking" | "silhouette_crack" | "revealed";

interface PluckableStarNode {
  id: number;
  label: string;
  xPct: number;
  yPct: number;
  size: number;
  hueHex: string;
}

const PLUCKABLE_STARS: readonly PluckableStarNode[] = [
  { id: 1, label: "Ngôi sao Bắc Đẩu #1", xPct: 16, yPct: 26, size: 11, hueHex: "#E2E8F0" },
  { id: 2, label: "Ngôi sao Ngân Hà #2", xPct: 31, yPct: 18, size: 13, hueHex: "#7DD3FC" },
  { id: 3, label: "Ngôi sao Nguyệt Quang #3", xPct: 49, yPct: 24, size: 15, hueHex: "#B8A9FF" },
  { id: 4, label: "Ngôi sao Thiên Lang #4", xPct: 68, yPct: 19, size: 13, hueHex: "#FDE047" },
  { id: 5, label: "Ngôi sao Sương Đêm #5", xPct: 83, yPct: 30, size: 11, hueHex: "#BAE6FD" },
  { id: 6, label: "Ngôi sao Tinh Vân #6", xPct: 23, yPct: 54, size: 12, hueHex: "#C4B5FD" },
  { id: 7, label: "Ngôi sao Tâm Kính #7", xPct: 50, yPct: 49, size: 16, hueHex: "#E5C158" },
  { id: 8, label: "Ngôi sao Cực Quang #8", xPct: 75, yPct: 56, size: 12, hueHex: "#38BDF8" },
  { id: 9, label: "Ngôi sao Viễn Tinh #9", xPct: 38, yPct: 70, size: 11, hueHex: "#E9D5FF" },
] as const;

const METEOR_STREAKS = Array.from({ length: 9 }, (_, i) => ({
  id: i,
  topPct: 4 + ((i * 11) % 45),
  leftPct: 18 + ((i * 13) % 76),
  delay: (i % 5) * 0.11,
  widthPx: 90 + (i % 3) * 34,
}));

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

function ObservatoryStarfieldCanvas({
  reducedMotion,
  activeMode,
}: {
  reducedMotion: boolean;
  activeMode: PluckMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ nx: number; ny: number }>({ nx: 0, ny: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let paused = false;
    let width = 1;
    let height = 1;

    const stars = Array.from({ length: 76 }, (_, idx) => ({
      rx: ((idx * 197 + 31) % 1000) / 1000,
      ry: ((idx * 149 + 67) % 1000) / 1000,
      r: idx % 9 === 0 ? 1.7 : idx % 3 === 0 ? 1.15 : 0.75,
      depth: 0.25 + (idx % 5) * 0.16,
      phase: idx * 0.85,
      tint:
        idx % 11 === 0
          ? "229, 193, 88"
          : idx % 5 === 0
            ? "184, 169, 255"
            : idx % 4 === 0
              ? "125, 211, 252"
              : "241, 245, 249",
    }));

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const renderFrame = (timeMs: number) => {
      ctx.clearRect(0, 0, width, height);

      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.42,
        12,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.7,
      );
      if (activeMode === "meteor") {
        grad.addColorStop(0, "rgba(48, 28, 88, 0.42)");
        grad.addColorStop(0.55, "rgba(15, 17, 32, 0.55)");
        grad.addColorStop(1, "rgba(7, 8, 13, 0.82)");
      } else {
        grad.addColorStop(0, "rgba(26, 32, 68, 0.36)");
        grad.addColorStop(0.55, "rgba(12, 15, 28, 0.54)");
        grad.addColorStop(1, "rgba(7, 8, 13, 0.82)");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      const t = timeMs * 0.0014;
      const px = pointerRef.current.nx * 10;
      const py = pointerRef.current.ny * 7;

      for (const st of stars) {
        const driftX = reducedMotion ? 0 : Math.sin(t * 0.45 + st.phase) * 2.2;
        const x =
          (st.rx * width + px * st.depth + driftX + width) % Math.max(1, width);
        const y =
          (st.ry * height + py * st.depth + height) % Math.max(1, height);
        const twinkle = reducedMotion
          ? 0.55
          : 0.3 + 0.52 * (0.5 + 0.5 * Math.sin(t + st.phase));

        ctx.beginPath();
        ctx.arc(x, y, st.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${st.tint}, ${twinkle.toFixed(3)})`;
        ctx.fill();
      }
    };

    resize();

    if (reducedMotion) {
      renderFrame(0);
    } else {
      const tick = (now: number) => {
        if (!paused) {
          renderFrame(now);
        }
        rafId = window.requestAnimationFrame(tick);
      };
      rafId = window.requestAnimationFrame(tick);
    }

    const onVisibility = () => {
      paused = document.visibilityState === "hidden";
    };
    const onPointerMove = (e: PointerEvent) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerRef.current = {
        nx: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
        ny: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
      };
    };

    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", onVisibility);
    canvas.parentElement?.addEventListener("pointermove", onPointerMove);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", onVisibility);
      canvas.parentElement?.removeEventListener("pointermove", onPointerMove);
    };
  }, [activeMode, reducedMotion]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

export function ObservatorySkyArena({
  freePluckAvailableToday,
  meteorPity,
  totalPlucks,
  wallet,
  infiniteBalance,
  inDebt,
  isEconomyBanned,
  onPluckCommitted,
  onInspectPet,
}: ObservatorySkyArenaProps) {
  const prefersReduced = Boolean(useReducedMotion());
  const [mode, setMode] = useState<PluckMode>("standard");
  const [meteorBatchCount, setMeteorBatchCount] = useState<1 | 10>(1);
  const [lockedStarId, setLockedStarId] = useState<number>(7);
  const [stage, setStage] = useState<RevealStage>("idle");
  const [activeResults, setActiveResults] = useState<HydratedPluckResult[]>([]);
  const [lastUsedFree, setLastUsedFree] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const lockedStar = useMemo(
    () =>
      PLUCKABLE_STARS.find((s) => s.id === lockedStarId) ?? PLUCKABLE_STARS[6],
    [lockedStarId],
  );

  const fireCelebrationConfetti = useCallback(
    (hasLegendary: boolean) => {
      if (prefersReduced) return;
      try {
        const launch = confetti.create(undefined, {
          resize: true,
          useWorker: true,
        });
        void launch({
          particleCount: hasLegendary ? 95 : 58,
          spread: hasLegendary ? 82 : 66,
          origin: { y: 0.56 },
          colors: hasLegendary
            ? ["#E5C158", "#FDE047", "#B8A9FF", "#FFFFFF"]
            : ["#B8A9FF", "#38BDF8", "#E9D5FF", "#FFFFFF"],
          disableForReducedMotion: true,
        });
      } catch {
        // Worker fallback safe
      }
    },
    [prefersReduced],
  );

  const executePluck = useCallback(
    async (pluckMode: PluckMode, count: 1 | 5 | 10, starId?: number) => {
      if (stage === "plucking" || stage === "silhouette_crack") return;
      if (starId !== undefined) {
        setLockedStarId(starId);
      }

      const isFreeAttempt =
        pluckMode === "standard" && count === 1 && freePluckAvailableToday;

      if (isEconomyBanned) {
        toast.error("Tài khoản của bạn đang bị hạn chế tính năng kinh tế.");
        return;
      }

      if (!isFreeAttempt && inDebt && !infiniteBalance) {
        toast.error(
          "Tài khoản đang âm số dư MoonCoin — bạn chỉ có thể nhận lượt Hái Sao Miễn Phí mỗi ngày.",
        );
        return;
      }

      setStage("plucking");

      try {
        const [res] = await Promise.all([
          fetch("/moonys/api/pets/pluck", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ mode: pluckMode, count }),
          }),
          waitMs(prefersReduced ? 180 : 700),
        ]);

        const data = (await res.json().catch(() => null)) as
          | ({
              ok?: boolean;
              error?: string;
            } & Partial<PluckSuccessPayload>)
          | null;

        if (!res.ok || !data?.ok || !Array.isArray(data.results) || data.results.length === 0) {
          if (mountedRef.current) {
            setStage("idle");
          }
          toast.error(data?.error || "Không thể hái sao lúc này. Vui lòng thử lại.");
          return;
        }

        const results = data.results;
        if (!mountedRef.current) return;

        setActiveResults(results);
        setLastUsedFree(Boolean(data.usedFreeDaily));

        onPluckCommitted({
          mode: pluckMode,
          count,
          usedFreeDaily: Boolean(data.usedFreeDaily),
          costPaid: Number(data.costPaid ?? 0),
          wallet: typeof data.wallet === "number" ? data.wallet : wallet,
          infiniteBalance:
            typeof data.infiniteBalance === "boolean"
              ? data.infiniteBalance
              : infiniteBalance,
          inDebt:
            typeof data.inDebt === "boolean" ? data.inDebt : inDebt,
          results,
          state: data.state,
        });

        if (!prefersReduced) {
          setStage("silhouette_crack");
          await waitMs(500);
        }

        if (!mountedRef.current) return;
        setStage("revealed");

        const hasLegendary = results.some((r) => r.rarity === "legendary");
        const hasEpic = results.some((r) => r.rarity === "epic");
        if (hasLegendary || hasEpic) {
          fireCelebrationConfetti(hasLegendary);
        }

        if (results.length === 1) {
          const single = results[0];
          toast.success(
            single.isNew
              ? `Mở khóa Linh Thú mới: ${single.name} (${PET_RARITY_META[single.rarity].label})`
              : `Nhận +${single.essenceGained} Tinh Hoa Sao của ${single.name}`,
          );
        } else {
          const newCount = results.filter((r) => r.isNew).length;
          const totalEssence = results.reduce((s, r) => s + r.essenceGained, 0);
          toast.success(
            `Đã hái ${results.length} ngôi sao · ${newCount} Linh Thú mới · +${totalEssence} Tinh Hoa Sao`,
          );
        }
      } catch {
        if (mountedRef.current) {
          setStage("idle");
        }
        toast.error("Mất kết nối tới Đài Thiên Văn Moonys. Vui lòng thử lại.");
      }
    },
    [
      fireCelebrationConfetti,
      freePluckAvailableToday,
      inDebt,
      infiniteBalance,
      isEconomyBanned,
      onPluckCommitted,
      prefersReduced,
      stage,
      wallet,
    ],
  );

  const handleStarNodeClick = (starId: number) => {
    setLockedStarId(starId);
    if (stage !== "idle") return;
    if (mode === "standard") {
      void executePluck("standard", 1, starId);
    } else {
      toast.message(
        `Đã khóa kính viễn vọng vào ${
          PLUCKABLE_STARS.find((s) => s.id === starId)?.label ?? "ngôi sao"
        } — trượt thanh xác nhận bên dưới để khai hỏa Mưa Sao Băng.`,
      );
    }
  };

  const standardSingleCost = freePluckAvailableToday
    ? 0
    : PLUCK_PRICING.standardSingle;
  const meteorActiveCost =
    meteorBatchCount === 10
      ? PLUCK_PRICING.meteorTen
      : PLUCK_PRICING.meteorSingle;

  const canAfford = (cost: number) =>
    cost === 0 || infiniteBalance || (!inDebt && wallet >= cost);

  const isBusy = stage === "plucking" || stage === "silhouette_crack";
  const heroPreviewResult = useMemo(() => {
    if (activeResults.length === 0) return null;
    const rankOrder: Record<PetRarity, number> = {
      common: 1,
      rare: 2,
      epic: 3,
      legendary: 4,
    };
    return [...activeResults].sort(
      (a, b) => rankOrder[b.rarity] - rankOrder[a.rarity],
    )[0];
  }, [activeResults]);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
      <section
        data-lenis-prevent
        aria-label="Vòm kính thiên văn hái sao"
        className="liquid-glass relative flex min-h-[400px] flex-col justify-between overflow-hidden rounded-2xl sm:min-h-[480px]"
      >
        <ObservatoryStarfieldCanvas
          reducedMotion={prefersReduced}
          activeMode={mode}
        />

        {mode === "meteor" &&
        (stage === "plucking" || stage === "silhouette_crack") &&
        !prefersReduced ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 overflow-hidden"
          >
            {METEOR_STREAKS.map((m) => (
              <motion.span
                key={m.id}
                initial={{ opacity: 0, x: 120, y: -120 }}
                animate={{ opacity: [0, 1, 0], x: -240, y: 240 }}
                transition={{
                  duration: 0.72,
                  delay: m.delay,
                  repeat: 1,
                  ease: "easeOut",
                }}
                style={{
                  top: `${m.topPct}%`,
                  left: `${m.leftPct}%`,
                  width: m.widthPx,
                }}
                className="absolute h-[2px] -rotate-45 rounded-full bg-gradient-to-r from-amber-200 via-[#B8A9FF] to-transparent shadow-[0_0_12px_rgba(229,193,88,0.65)]"
              />
            ))}
          </div>
        ) : null}

        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[#F4F5F7]">
              <Crosshair
                size={13.5}
                strokeWidth={1.7}
                className={mode === "meteor" ? "text-[#E5C158]" : "text-[#B8A9FF]"}
              />
              <span>
                {mode === "meteor"
                  ? "Vòm Mưa Sao Băng · Bảo đảm Hiếm+"
                  : "Vòm Tinh Tú Thường · Nhấn sao để hái"}
              </span>
            </span>

            {freePluckAvailableToday ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                <Gift size={12} strokeWidth={1.7} />
                <span>1 lượt Miễn Phí hôm nay</span>
              </span>
            ) : null}
          </div>

          <div className="liquid-glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-[11px] tabular-nums text-[#E5C158]">
            <Flame size={12.5} strokeWidth={1.7} />
            <span>
              Bảo hiểm Huyền Thoại: {meteorPity}/{METEOR_HARD_PITY}
            </span>
          </div>
        </div>

        <div className="relative z-20 flex flex-1 items-center justify-center p-4 sm:p-6">
          {stage === "idle" ? (
            <div className="relative h-[280px] w-full max-w-[680px] sm:h-[330px]">
              <svg
                aria-hidden="true"
                viewBox="0 0 600 320"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <circle
                  cx="300"
                  cy="160"
                  r="118"
                  fill="none"
                  stroke="rgba(184, 169, 255, 0.11)"
                  strokeWidth="1"
                  strokeDasharray="4 7"
                />
                <circle
                  cx="300"
                  cy="160"
                  r="182"
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.06)"
                  strokeWidth="1"
                />
                <line
                  x1="300"
                  y1="24"
                  x2="300"
                  y2="296"
                  stroke="rgba(255, 255, 255, 0.04)"
                  strokeWidth="1"
                />
                <line
                  x1="60"
                  y1="160"
                  x2="540"
                  y2="160"
                  stroke="rgba(255, 255, 255, 0.04)"
                  strokeWidth="1"
                />
              </svg>

              {PLUCKABLE_STARS.map((star) => {
                const isTargeted = lockedStarId === star.id;
                return (
                  <button
                    key={star.id}
                    type="button"
                    aria-label={`Hái ${star.label}`}
                    onClick={() => handleStarNodeClick(star.id)}
                    style={{
                      left: `${star.xPct}%`,
                      top: `${star.yPct}%`,
                    }}
                    className="group absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8A9FF]"
                  >
                    {isTargeted ? (
                      <motion.span
                        layoutId={
                          prefersReduced ? undefined : "observatory-reticle"
                        }
                        className="pointer-events-none absolute inset-1 rounded-full border border-dashed border-[#E5C158]/75"
                      />
                    ) : null}
                    <motion.span
                      animate={
                        prefersReduced
                          ? undefined
                          : {
                              scale: isTargeted ? [1, 1.24, 1] : [0.92, 1.12, 0.92],
                              opacity: isTargeted ? [0.9, 1, 0.9] : [0.7, 0.95, 0.7],
                            }
                      }
                      transition={{
                        duration: 2.2 + (star.id % 3) * 0.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      style={{
                        width: star.size,
                        height: star.size,
                        backgroundColor:
                          mode === "meteor" && isTargeted
                            ? "#FDE047"
                            : star.hueHex,
                        boxShadow: `0 0 16px ${star.hueHex}`,
                      }}
                      className="block rounded-full transition-transform duration-150 group-hover:scale-125"
                    />
                  </button>
                );
              })}

              <div className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center">
                <span className="liquid-glass-pill rounded-full px-3 py-1 text-[11.5px] text-[#D5D7DE]">
                  {mode === "standard"
                    ? "Chạm trực tiếp vào bất kỳ ngôi sao nào trên bầu trời để hái ngay"
                    : `Đang ngắm ${lockedStar.label} · Trượt thanh bên phải để triệu hồi Mưa Sao Băng`}
                </span>
              </div>
            </div>
          ) : null}

          {stage === "plucking" ? (
            <div className="flex flex-col items-center justify-center gap-4 py-10 text-center">
              <div className="relative flex h-28 w-28 items-center justify-center">
                <motion.span
                  animate={
                    prefersReduced
                      ? undefined
                      : { scale: [0.85, 1.35, 0.95], opacity: [0.4, 0.9, 0.35] }
                  }
                  transition={{ duration: 0.7, repeat: Infinity }}
                  className="absolute inset-0 rounded-full border border-[#B8A9FF]/45 bg-[#B8A9FF]/10"
                />
                <motion.div
                  initial={
                    prefersReduced ? false : { y: -90, x: 40, scale: 0.45, opacity: 0.3 }
                  }
                  animate={{ y: 0, x: 0, scale: 1.15, opacity: 1 }}
                  transition={{ duration: 0.58, ease: [0.16, 1, 0.3, 1] }}
                  className="flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-white/15 text-[#FEF08A] shadow-[0_0_32px_rgba(229,193,88,0.55)]"
                >
                  <Sparkles size={24} strokeWidth={1.8} />
                </motion.div>
              </div>
              <div>
                <div className="text-sm font-semibold text-[#F4F5F7]">
                  {mode === "meteor"
                    ? "Đang hội tụ Mưa Sao Băng vào thấu kính thiên văn..."
                    : "Đang kéo tinh quang xuống thấu kính..."}
                </div>
                <div className="mt-1 text-xs text-[#8A8F98]">
                  Xác thực CSPRNG trực tiếp từ máy chủ Moonys
                </div>
              </div>
            </div>
          ) : null}

          {stage === "silhouette_crack" ? (
            <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
              <motion.div
                initial={{ scale: 0.88, opacity: 0.7 }}
                animate={{ scale: [0.94, 1.08, 1], opacity: 1 }}
                transition={{ duration: 0.46, ease: "easeOut" }}
                className="relative flex h-36 w-36 items-center justify-center rounded-full border border-white/25 bg-white/[0.06] shadow-[0_0_44px_rgba(184,169,255,0.45)]"
              >
                {heroPreviewResult ? (
                  <AstralPetEmblem
                    petId={heroPreviewResult.petId}
                    size="lg"
                    silhouetteOnly
                  />
                ) : (
                  <Sparkles size={34} className="text-white" />
                )}
              </motion.div>
              <span className="font-mono text-xs uppercase tracking-widest text-[#B8A9FF]">
                Tinh Thạch Đang Nứt Mở...
              </span>
            </div>
          ) : null}

          {stage === "revealed" && activeResults.length === 1 ? (() => {
            const item = activeResults[0];
            const petDef = ASTRAL_PET_BY_ID[item.petId];
            const rMeta = PET_RARITY_META[item.rarity];

            const cardBody = (
              <div className="flex flex-col items-center p-5 text-center sm:p-6">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span
                    className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      borderColor: `${rMeta.borderHex}66`,
                      backgroundColor: rMeta.badgeBgRgba,
                      color: rMeta.textHex,
                    }}
                  >
                    {rMeta.label}
                  </span>
                  {item.isNew ? (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-200">
                      MỚI · Lv.1
                    </span>
                  ) : (
                    <span className="rounded-full border border-[#B8A9FF]/40 bg-[#B8A9FF]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#EDE9FE]">
                      +{item.essenceGained} Tinh Hoa Sao
                    </span>
                  )}
                  {item.isPityTriggered ? (
                    <span className="rounded-full border border-[#E5C158]/45 bg-[#E5C158]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#FEF08A]">
                      Bảo Hiểm 40 Lượt
                    </span>
                  ) : null}
                </div>

                <div className="my-3">
                  <AstralPetEmblem petId={item.petId} level={1} size="xl" />
                </div>

                <h3 className="m-0 text-lg font-bold tracking-tight text-[#F4F5F7]">
                  {petDef.name}
                </h3>
                <span className="mt-0.5 text-xs text-[#8A8F98]">
                  {petDef.title} · {petDef.constellationTag}
                </span>

                <div className="liquid-glass-subtle mt-3 w-full rounded-xl px-3.5 py-2.5 text-xs text-[#D5D7DE]">
                  {petDef.passive.formatAtLevel(1, petDef.passive.minPct)}
                </div>

                <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStage("idle")}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-3.5 text-xs font-semibold text-[#F4F5F7] transition hover:bg-white/[0.13] active:scale-[0.98]"
                  >
                    <RotateCcw size={13.5} strokeWidth={1.7} />
                    <span>Hái Tiếp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onInspectPet(item.petId)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#B8A9FF] px-3.5 text-xs font-semibold text-[#090A0F] transition hover:bg-[#c9bdff] active:scale-[0.98]"
                  >
                    <Eye size={13.5} strokeWidth={1.8} />
                    <span>Xem Linh Thú</span>
                  </button>
                </div>
              </div>
            );

            return (
              <motion.div
                initial={prefersReduced ? false : { opacity: 0, scale: 0.94, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="w-full max-w-[350px]"
              >
                {rMeta.holoVariant ? (
                  <HolographicFoilCard
                    variant={rMeta.holoVariant}
                    className="liquid-glass"
                  >
                    {cardBody}
                  </HolographicFoilCard>
                ) : (
                  <div
                    className="liquid-glass rounded-2xl border"
                    style={{ borderColor: `${rMeta.borderHex}55` }}
                  >
                    {cardBody}
                  </div>
                )}
              </motion.div>
            );
          })() : null}

          {stage === "revealed" && activeResults.length > 1 ? (
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className="w-full"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#F4F5F7]">
                  Kết quả thu hoạch ({activeResults.length} ngôi sao)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStage("idle")}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.07] px-3 text-xs font-semibold text-[#F4F5F7] transition hover:bg-white/[0.13]"
                  >
                    <RotateCcw size={13} strokeWidth={1.7} />
                    <span>Hái Tiếp</span>
                  </button>
                  {heroPreviewResult ? (
                    <button
                      type="button"
                      onClick={() => onInspectPet(heroPreviewResult.petId)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#B8A9FF] px-3 text-xs font-semibold text-[#090A0F] transition hover:bg-[#c9bdff]"
                    >
                      <Eye size={13} strokeWidth={1.8} />
                      <span>Xem Linh Thú</span>
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {activeResults.map((item) => {
                  const rMeta = PET_RARITY_META[item.rarity];
                  return (
                    <button
                      key={item.index}
                      type="button"
                      onClick={() => onInspectPet(item.petId)}
                      style={{ borderColor: `${rMeta.borderHex}55` }}
                      className="liquid-glass-subtle flex flex-col items-center rounded-xl border p-2.5 text-center transition hover:bg-white/[0.09]"
                    >
                      <AstralPetEmblem petId={item.petId} level={1} size="sm" />
                      <span className="mt-1.5 line-clamp-1 text-[11.5px] font-semibold text-[#F4F5F7]">
                        {item.name}
                      </span>
                      <span
                        className="mt-0.5 text-[10px] font-medium"
                        style={{ color: rMeta.textHex }}
                      >
                        {rMeta.label}
                      </span>
                      <span
                        className={`mt-1 rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                          item.isNew
                            ? "bg-emerald-500/20 text-emerald-200"
                            : "bg-white/[0.07] text-[#B8A9FF]"
                        }`}
                      >
                        {item.isNew ? "MỚI" : `+${item.essenceGained} TH`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          ) : null}
        </div>

        <div className="relative z-20 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-white/[0.03] px-4 py-2.5 text-[11.5px] text-[#8A8F98] backdrop-blur-md">
          <span className="inline-flex items-center gap-1.5">
            <Star size={13} className="text-[#B8A9FF]" />
            <span>
              Tổng sao đã hái:{" "}
              <strong className="font-mono tabular-nums text-[#F4F5F7]">
                {totalPlucks.toLocaleString("vi-VN")}
              </strong>
            </span>
          </span>
          <span className="font-mono tabular-nums">
            {mode === "standard"
              ? "Tỉ lệ: Thường 60% · Hiếm 28% · Sử Thi 10% · Huyền Thoại 2%"
              : "Tỉ lệ: Hiếm 72% · Sử Thi 22% · Huyền Thoại 6% (Bảo hiểm 40)"}
          </span>
        </div>
      </section>

      <aside className="liquid-glass flex flex-col justify-between gap-4 rounded-2xl p-5">
        <div className="grid gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8A9FF]">
              Đài Quan Tinh
            </span>
            <h2 className="m-0 mt-1 text-lg font-bold tracking-tight text-[#F4F5F7]">
              Chọn Chế Độ Hái Sao
            </h2>
          </div>

          <AnimatedTabs
            layoutId="astral-pluck-mode-tabs"
            activeId={mode}
            onChange={(next) => {
              if (!isBusy) setMode(next);
            }}
            items={[
              {
                id: "standard",
                label: "Hái Sao Thường",
                icon: <Star size={13} strokeWidth={1.7} />,
              },
              {
                id: "meteor",
                label: "Mưa Sao Băng",
                icon: <Wand2 size={13} strokeWidth={1.7} />,
              },
            ]}
            className="w-full justify-center"
          />

          {mode === "standard" ? (
            <div className="grid gap-3">
              <div className="liquid-glass-subtle rounded-xl p-3.5 text-xs leading-relaxed text-[#D5D7DE]">
                <div className="flex items-center justify-between font-semibold text-[#F4F5F7]">
                  <span>Lượt miễn phí hằng ngày</span>
                  <span className="font-mono text-[11px] tabular-nums text-emerald-300">
                    {freePluckAvailableToday ? "Sẵn sàng (1/1)" : "Đã nhận (0/1)"}
                  </span>
                </div>
                <p className="m-0 mt-1 text-[11.5px] text-[#8A8F98]">
                  Đặt lại lúc 00:00 giờ Việt Nam. Linh thú trùng tự động chuyển
                  hóa thành <strong className="text-[#EDEDEF]">+1 Tinh Hoa Sao</strong>{" "}
                  để nâng cấp tiến hóa.
                </p>
              </div>

              <button
                type="button"
                disabled={
                  isBusy ||
                  isEconomyBanned ||
                  !canAfford(standardSingleCost)
                }
                onClick={() => void executePluck("standard", 1)}
                className="flex h-11 w-full items-center justify-between rounded-xl bg-[#B8A9FF] px-4 text-xs font-semibold text-[#090A0F] transition hover:bg-[#c9bdff] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="inline-flex items-center gap-2">
                  {isBusy ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Sparkles size={15} strokeWidth={1.9} />
                  )}
                  <span>
                    {freePluckAvailableToday
                      ? "Hái 1 Ngôi Sao Miễn Phí"
                      : "Hái 1 Ngôi Sao"}
                  </span>
                </span>
                <span className="rounded-md bg-black/15 px-2 py-0.5 font-mono text-[11px] tabular-nums">
                  {freePluckAvailableToday
                    ? "0 MC"
                    : `${PLUCK_PRICING.standardSingle.toLocaleString("vi-VN")} MC`}
                </span>
              </button>

              <button
                type="button"
                disabled={
                  isBusy ||
                  isEconomyBanned ||
                  !canAfford(PLUCK_PRICING.standardFive)
                }
                onClick={() => void executePluck("standard", 5)}
                className="liquid-glass-subtle flex h-11 w-full items-center justify-between rounded-xl border border-white/15 px-4 text-xs font-semibold text-[#F4F5F7] transition hover:bg-white/[0.09] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <span className="inline-flex items-center gap-2">
                  <Coins size={14.5} strokeWidth={1.7} className="text-[#B8A9FF]" />
                  <span>Hái Chùm 5 Ngôi Sao</span>
                </span>
                <span className="font-mono text-[11px] tabular-nums text-[#B8A9FF]">
                  {PLUCK_PRICING.standardFive.toLocaleString("vi-VN")} MC
                </span>
              </button>
            </div>
          ) : (
            <div className="grid gap-3">
              <div className="liquid-glass-subtle rounded-xl border border-[#E5C158]/25 p-3.5 text-xs leading-relaxed text-[#D5D7DE]">
                <div className="flex items-center justify-between font-semibold text-[#FEF08A]">
                  <span>Đặc quyền Mưa Sao Băng</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    Pity {meteorPity}/{METEOR_HARD_PITY}
                  </span>
                </div>
                <ul className="m-0 mt-1.5 grid gap-1 pl-4 text-[11.5px] text-[#D5D7DE]">
                  <li>Loại bỏ 100% bậc Thường — bảo đảm từ Hiếm trở lên.</li>
                  <li>Tỉ lệ Huyền Thoại tăng gấp 3 lần (6%) + Bảo hiểm ở lượt 40.</li>
                  <li>Linh thú trùng nhận gấp đôi (+2 Tinh Hoa Sao).</li>
                </ul>
                <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#B8A9FF] to-[#E5C158] transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((meteorPity / METEOR_HARD_PITY) * 100))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setMeteorBatchCount(1)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    meteorBatchCount === 1
                      ? "border-[#E5C158]/60 bg-[#E5C158]/15 text-[#F4F5F7]"
                      : "border-white/10 bg-white/[0.03] text-[#8A8F98] hover:text-[#EDEDEF]"
                  }`}
                >
                  <div className="text-xs font-semibold">1 Sao Băng</div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#E5C158]">
                    5.000.000 MC
                  </div>
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => setMeteorBatchCount(10)}
                  className={`rounded-xl border px-3 py-2.5 text-left transition ${
                    meteorBatchCount === 10
                      ? "border-[#E5C158]/60 bg-[#E5C158]/15 text-[#F4F5F7]"
                      : "border-white/10 bg-white/[0.03] text-[#8A8F98] hover:text-[#EDEDEF]"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>10 Sao Băng</span>
                    <span className="rounded bg-[#E5C158]/20 px-1 font-mono text-[10px] text-[#FEF08A]">
                      -10%
                    </span>
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#E5C158]">
                    45.000.000 MC
                  </div>
                </button>
              </div>

              <SlideToConfirm
                tone="gold"
                disabled={
                  isBusy ||
                  isEconomyBanned ||
                  !canAfford(meteorActiveCost)
                }
                loading={isBusy}
                label={
                  meteorBatchCount === 10
                    ? "Trượt để Hái 10 Sao Băng"
                    : "Trượt để Hái 1 Sao Băng"
                }
                confirmedLabel="Đang khai hỏa Mưa Sao Băng..."
                costLabel={`${(meteorActiveCost / 1_000_000).toFixed(0)}M MC`}
                onConfirm={() => executePluck("meteor", meteorBatchCount)}
              />
            </div>
          )}
        </div>

        <div className="border-t border-white/[0.07] pt-3 text-[11px] text-[#8A8F98]">
          {inDebt && !infiniteBalance ? (
            <span className="text-rose-300">
              Tài khoản đang âm số dư: tạm khóa chi tiêu MoonCoin (vẫn được nhận
              1 lượt Hái Sao Miễn Phí mỗi ngày).
            </span>
          ) : lastUsedFree ? (
            <span className="inline-flex items-center gap-1 text-emerald-300">
              <CheckCircle2 size={12.5} />
              <span>Đã nhận lượt Hái Sao Miễn Phí hôm nay.</span>
            </span>
          ) : (
            <span>
              Chỉ 1 Linh Thú đồng hành kích hoạt kỹ năng nội tại tại một thời điểm.
            </span>
          )}
        </div>
      </aside>
    </div>
  );
}
