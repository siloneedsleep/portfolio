"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Coins,
  Compass,
  ExternalLink,
  Infinity as InfinityIcon,
  Lock,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  TransformComponent,
  TransformWrapper,
  useControls,
} from "react-zoom-pan-pinch";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "./animated-number";
import { SlideToConfirm } from "./SlideToConfirm";
import {
  CONSTELLATION_BY_ID,
  CONSTELLATION_CATALOG,
  type ConstellationId,
} from "./constellation-catalog";

type ProgressMap = Record<ConstellationId, number>;

const AMBIENT_STARS = Array.from({ length: 58 }, (_, idx) => ({
  id: idx,
  cx: (idx * 173 + 47) % 980 + 10,
  cy: (idx * 131 + 29) % 570 + 15,
  r: idx % 5 === 0 ? 1.8 : idx % 2 === 0 ? 1.2 : 0.85,
  opacity: 0.22 + ((idx * 17) % 50) / 100,
}));

function StarMapZoomControls() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0D061E]/85 p-1 shadow-lg backdrop-blur-xl">
      <button
        type="button"
        onClick={() => zoomIn(0.35)}
        aria-label="Phóng to bản đồ sao"
        className="grid h-8 w-8 place-items-center rounded-full text-purple-100 transition hover:bg-white/10"
      >
        <ZoomIn size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={() => zoomOut(0.35)}
        aria-label="Thu nhỏ bản đồ sao"
        className="grid h-8 w-8 place-items-center rounded-full text-purple-100 transition hover:bg-white/10"
      >
        <ZoomOut size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={() => resetTransform()}
        aria-label="Đặt lại khung nhìn"
        className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold text-purple-100 transition hover:bg-white/10"
      >
        <RotateCcw size={13} strokeWidth={1.8} />
        <span>Đặt lại</span>
      </button>
    </div>
  );
}

export function ConstellationStarMapHub({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = useReducedMotion();
  const [selectedId, setSelectedId] = useState<ConstellationId>("lunar_soul");
  const [inspectedStarIdx, setInspectedStarIdx] = useState<number>(0);

  const [wallet, setWallet] = useState<number>(initialProfile.wallet);
  const [infiniteBalance, setInfiniteBalance] = useState<boolean>(
    initialProfile.infiniteBalance,
  );
  const [inDebt, setInDebt] = useState<boolean>(initialProfile.inDebt);

  const [progress, setProgress] = useState<ProgressMap>({
    lunar_soul: 0,
    cosmic_fox: 0,
    frost_dragon: 0,
    eternal_crown: 0,
  });
  const [completed, setCompleted] = useState<ConstellationId[]>([]);
  const [equippedBadge, setEquippedBadge] = useState<ConstellationId | null>(
    null,
  );
  const [totalSpent, setTotalSpent] = useState<number>(0);
  const [serverStats, setServerStats] = useState<{
    totalMoonCoinIgnited: number;
    totalCompletedEmblems: number;
  }>({ totalMoonCoinIgnited: 0, totalCompletedEmblems: 0 });

  const [loading, setLoading] = useState<boolean>(true);
  const [igniting, setIgniting] = useState<boolean>(false);
  const [equipping, setEquipping] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  const activeConstellation = CONSTELLATION_BY_ID[selectedId];
  const litCount = progress[selectedId] ?? 0;
  const totalStars = activeConstellation.stars.length;
  const isConstellationCompleted =
    litCount >= totalStars || completed.includes(selectedId);

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/moonys/api/constellation", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        wallet?: number;
        infiniteBalance?: boolean;
        inDebt?: boolean;
        progress?: ProgressMap;
        completedConstellations?: ConstellationId[];
        equippedBadge?: ConstellationId | null;
        totalSpent?: number;
        serverStats?: {
          totalMoonCoinIgnited: number;
          totalCompletedEmblems: number;
        };
      };
      if (!data.ok) return;
      if (typeof data.wallet === "number") setWallet(data.wallet);
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") setInDebt(data.inDebt);
      if (data.progress) {
        setProgress(data.progress);
      }
      if (Array.isArray(data.completedConstellations)) {
        setCompleted(data.completedConstellations);
      }
      setEquippedBadge(data.equippedBadge ?? null);
      if (typeof data.totalSpent === "number") setTotalSpent(data.totalSpent);
      if (data.serverStats) setServerStats(data.serverStats);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchState();
  }, [fetchState]);

  // Keep inspectedStarIdx pointing to the next unlockable star (or apex star when completed) when switching constellation
  useEffect(() => {
    const count = progress[selectedId] ?? 0;
    const maxIdx = CONSTELLATION_BY_ID[selectedId].stars.length - 1;
    setInspectedStarIdx(Math.min(maxIdx, count));
    setError("");
    setNotice("");
  }, [selectedId, progress]);

  const fireCompletionBurst = useCallback(
    (accentHex: string, secondaryHex: string) => {
      if (prefersReduced) return;
      try {
        const launch = confetti.create(undefined, {
          resize: true,
          useWorker: true,
        });
        void launch({
          particleCount: 85,
          spread: 80,
          origin: { y: 0.58 },
          colors: [accentHex, secondaryHex, "#FDE047", "#FFFFFF"],
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore worker limitations
      }
    },
    [prefersReduced],
  );

  async function handleIgniteNextStar() {
    if (igniting || isConstellationCompleted) return;
    setIgniting(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/constellation/ignite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ constellationId: selectedId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        justCompleted?: boolean;
        ignitedStar?: { number: number; name: string };
        wallet?: number;
        infiniteBalance?: boolean;
        progress?: ProgressMap;
        completedConstellations?: ConstellationId[];
        equippedBadge?: ConstellationId | null;
        totalSpent?: number;
      };

      if (!res.ok || !data.ok) {
        const msg = data.error || "Chưa thể thắp sáng ngôi sao này.";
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
      if (data.progress) setProgress(data.progress);
      if (Array.isArray(data.completedConstellations)) {
        setCompleted(data.completedConstellations);
      }
      if (data.equippedBadge !== undefined) {
        setEquippedBadge(data.equippedBadge);
      }
      if (typeof data.totalSpent === "number") {
        setTotalSpent(data.totalSpent);
      }

      if (data.justCompleted) {
        fireCompletionBurst(
          activeConstellation.accentHex,
          activeConstellation.secondaryHex,
        );
        const msg = `Hoàn tất 100% chòm sao ${activeConstellation.name} — đã mở khóa ${activeConstellation.badgeLabel}.`;
        setNotice(msg);
        toast.success(msg);
      } else if (data.ignitedStar) {
        const msg = `Đã thắp sáng Sao #${data.ignitedStar.number} — ${data.ignitedStar.name}.`;
        setNotice(msg);
        toast.success(msg);
      }
    } catch {
      const msg = "Không thể kết nối máy chủ Moonys. Vui lòng thử lại.";
      setError(msg);
      toast.error(msg);
    } finally {
      setIgniting(false);
    }
  }

  async function handleEquipBadge(target: ConstellationId | null) {
    if (equipping) return;
    setEquipping(true);
    setError("");
    try {
      const res = await fetch("/moonys/api/constellation/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ constellationId: target }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        equippedBadge?: ConstellationId | null;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể trang bị Tinh Ấn.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setEquippedBadge(data.equippedBadge ?? null);
      const okMsg = data.equippedBadge
        ? `Đã trang bị ${CONSTELLATION_BY_ID[data.equippedBadge].badgeLabel} lên Hồ sơ.`
        : "Đã tháo Tinh Ấn khỏi Hồ sơ.";
      setNotice(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối khi trang bị Tinh Ấn.";
      setError(msg);
      toast.error(msg);
    } finally {
      setEquipping(false);
    }
  }

  const nextStarToIgnite =
    litCount < totalStars ? activeConstellation.stars[litCount] : null;
  const inspectedStar =
    activeConstellation.stars[
      Math.max(0, Math.min(totalStars - 1, inspectedStarIdx))
    ];

  const connections = useMemo(() => {
    const stars = activeConstellation.stars;
    return stars.slice(1).map((star) => {
      const fromIdx =
        typeof star.connectFrom === "number" ? star.connectFrom : star.index - 1;
      const fromStar = stars[Math.max(0, Math.min(stars.length - 1, fromIdx))];
      const isLit = litCount > star.index && litCount > fromStar.index;
      return {
        id: `${fromStar.index}-${star.index}`,
        x1: fromStar.x,
        y1: fromStar.y,
        x2: star.x,
        y2: star.y,
        isLit,
      };
    });
  }, [activeConstellation.stars, litCount]);

  const isEconomyBanned = initialProfile.botBan?.scope === "economy";

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-8">
      {/* Header & Live Wallet Strip */}
      <header className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="eyebrow">ĐÀI THIÊN VĂN DANH VỌNG MOONYS</span>
          <h1 className="m-0 mt-1.5 text-2xl font-extrabold text-white sm:text-3xl">
            Bản Đồ Chòm Sao Tinh Tú
          </h1>
          <p className="muted m-0 mt-1.5 max-w-[660px] text-sm">
            Thắp sáng từng ngôi sao cổ đại bằng MoonCoin để kết nối tia năng
            lượng thiên hà và mở khóa <strong>Tinh Ấn Danh Vọng</strong> hiển
            thị trực tiếp cạnh tên bạn trên Hồ sơ công khai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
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

          <Link
            href={`/moonys/u/${initialProfile.userId}`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-purple-100 transition hover:bg-white/[0.12]"
          >
            <span>Xem Hồ sơ</span>
            <ExternalLink size={13.5} strokeWidth={1.7} />
          </Link>
        </div>
      </header>

      {/* 4 Constellation Selector Tabs */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {CONSTELLATION_CATALOG.map((item) => {
          const itemLit = progress[item.id] ?? 0;
          const itemTotal = item.stars.length;
          const isSelected = selectedId === item.id;
          const itemDone =
            itemLit >= itemTotal || completed.includes(item.id);
          const isEquipped = equippedBadge === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedId(item.id)}
              className="group relative overflow-hidden rounded-2xl border p-3.5 text-left transition"
              style={{
                borderColor: isSelected
                  ? item.accentHex
                  : "rgba(216, 180, 254, 0.2)",
                background: isSelected
                  ? "linear-gradient(145deg, rgba(35, 16, 68, 0.92), rgba(16, 8, 34, 0.92))"
                  : "rgba(18, 9, 36, 0.68)",
                boxShadow: isSelected
                  ? `0 0 26px ${item.glowRgba.replace("0.65", "0.24")}`
                  : undefined,
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl leading-none">{item.symbol}</span>
                  <div>
                    <div className="text-sm font-bold text-white">
                      {item.name}
                    </div>
                    <div className="text-[11px] text-purple-200/65">
                      {item.stars.length} ngôi sao ·{" "}
                      {(item.totalCost / 1_000_000).toFixed(0)}M MC
                    </div>
                  </div>
                </div>

                <span
                  className="mapp-mono rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{
                    background: itemDone
                      ? "rgba(16, 185, 129, 0.22)"
                      : "rgba(255, 255, 255, 0.08)",
                    color: itemDone ? "#6EE7B7" : "#E9D5FF",
                  }}
                >
                  {itemLit}/{itemTotal}
                </span>
              </div>

              {/* Mini Progress Bar */}
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${Math.round((itemLit / itemTotal) * 100)}%`,
                    background: `linear-gradient(90deg, ${item.accentHex}, ${item.secondaryHex})`,
                  }}
                />
              </div>

              {isEquipped ? (
                <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-200">
                  <Award size={12} strokeWidth={1.8} />
                  <span>Đang đeo Tinh Ấn</span>
                </div>
              ) : itemDone ? (
                <div className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
                  <CheckCircle2 size={12} strokeWidth={1.8} />
                  <span>Đã mở khóa Tinh Ấn</span>
                </div>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Main Interactive SVG Viewport + Inspector Drawer */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_350px]">
        {/* Zoomable / Pannable SVG Starfield Canvas */}
        <section
          data-lenis-prevent
          className="relative min-h-[360px] overflow-hidden rounded-2xl border border-white/[0.07] border-t-white/[0.15] bg-[#0F111A]/90 p-0 shadow-xl backdrop-blur-xl sm:min-h-[480px]"
        >
          <div className="pointer-events-none absolute left-3.5 top-3 z-20 flex flex-wrap items-center gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold backdrop-blur-xl"
              style={{
                borderColor: `${activeConstellation.accentHex}66`,
                background: "rgba(13, 6, 30, 0.82)",
                color: "#FFFFFF",
              }}
            >
              <span>{activeConstellation.symbol}</span>
              <span>{activeConstellation.name}</span>
            </span>
            <span className="hidden rounded-full border border-white/10 bg-[#0D061E]/75 px-2.5 py-1 text-[11px] text-purple-200/75 backdrop-blur-md sm:inline-flex">
              Lăn chuột hoặc chạm 2 ngón để thu phóng · Kéo để di chuyển
            </span>
          </div>

          <TransformWrapper
            key={selectedId}
            initialScale={1}
            minScale={0.75}
            maxScale={2.6}
            centerOnInit
            wheel={{ step: 0.12 }}
            pinch={{ step: 5 }}
          >
            <StarMapZoomControls />
            <TransformComponent
              wrapperStyle={{
                width: "100%",
                height: "100%",
                minHeight: "380px",
                cursor: "grab",
              }}
              contentStyle={{
                width: "100%",
                height: "100%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg
                viewBox="0 0 1000 600"
                className="h-auto w-full select-none"
                style={{ minHeight: 360, maxHeight: 540 }}
                role="img"
                aria-label={`Bản đồ chòm sao ${activeConstellation.name}`}
              >
                <defs>
                  <radialGradient id="mny-cosmos-nebula" cx="50%" cy="48%" r="58%">
                    <stop
                      offset="0%"
                      stopColor={activeConstellation.accentHex}
                      stopOpacity="0.20"
                    />
                    <stop
                      offset="48%"
                      stopColor={activeConstellation.secondaryHex}
                      stopOpacity="0.07"
                    />
                    <stop offset="100%" stopColor="#070312" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient
                    id="mny-laser-beam"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor={activeConstellation.accentHex} />
                    <stop offset="50%" stopColor="#FFFFFF" />
                    <stop
                      offset="100%"
                      stopColor={activeConstellation.secondaryHex}
                    />
                  </linearGradient>
                  <filter
                    id="mny-star-glow"
                    x="-60%"
                    y="-60%"
                    width="220%"
                    height="220%"
                  >
                    <feGaussianBlur stdDeviation="5.5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Deep Cosmic Nebula Glow */}
                <rect width="1000" height="600" fill="#070312" fillOpacity="0.65" />
                <ellipse
                  cx="500"
                  cy="300"
                  rx="460"
                  ry="265"
                  fill="url(#mny-cosmos-nebula)"
                />

                {/* Subtle Celestial Coordinate Rings */}
                <circle
                  cx="500"
                  cy="300"
                  r="230"
                  fill="none"
                  stroke="rgba(216, 180, 254, 0.07)"
                  strokeWidth="1"
                  strokeDasharray="4 8"
                />
                <circle
                  cx="500"
                  cy="300"
                  r="355"
                  fill="none"
                  stroke="rgba(216, 180, 254, 0.05)"
                  strokeWidth="1"
                />

                {/* Ambient Background Twinkling Stars */}
                {AMBIENT_STARS.map((st) => (
                  <circle
                    key={st.id}
                    cx={st.cx}
                    cy={st.cy}
                    r={st.r}
                    fill="#F8FAFC"
                    opacity={st.opacity}
                  />
                ))}

                {/* Unlit Dormant Constellation Guide Lines */}
                {connections.map((conn) => (
                  <line
                    key={`guide-${conn.id}`}
                    x1={conn.x1}
                    y1={conn.y1}
                    x2={conn.x2}
                    y2={conn.y2}
                    stroke="rgba(226, 232, 240, 0.16)"
                    strokeWidth="1.6"
                    strokeDasharray="5 6"
                  />
                ))}

                {/* Ignited Laser Energy Beams (pathLength: 0 -> 1) */}
                {connections.map((conn) =>
                  conn.isLit ? (
                    <g key={`beam-${conn.id}`}>
                      <motion.line
                        x1={conn.x1}
                        y1={conn.y1}
                        x2={conn.x2}
                        y2={conn.y2}
                        stroke={activeConstellation.accentHex}
                        strokeOpacity="0.38"
                        strokeWidth="7"
                        strokeLinecap="round"
                        initial={prefersReduced ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                      />
                      <motion.line
                        x1={conn.x1}
                        y1={conn.y1}
                        x2={conn.x2}
                        y2={conn.y2}
                        stroke="url(#mny-laser-beam)"
                        strokeWidth="2.8"
                        strokeLinecap="round"
                        filter="url(#mny-star-glow)"
                        initial={prefersReduced ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </g>
                  ) : null,
                )}

                {/* Star Nodes */}
                {activeConstellation.stars.map((star) => {
                  const isLit = litCount > star.index;
                  const isNext = litCount === star.index;
                  const isInspected = inspectedStarIdx === star.index;
                  const coreRadius = star.isApex ? 10 : isLit ? 7.5 : 5.5;

                  return (
                    <g
                      key={star.index}
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectedStarIdx(star.index);
                      }}
                      style={{ cursor: "pointer" }}
                    >
                      {/* Invisible Large Hit Target for Mobile Touch */}
                      <circle
                        cx={star.x}
                        cy={star.y}
                        r="24"
                        fill="transparent"
                      />

                      {/* Selection Ring */}
                      {isInspected ? (
                        <circle
                          cx={star.x}
                          cy={star.y}
                          r={star.isApex ? 22 : 18}
                          fill="none"
                          stroke="#FDE047"
                          strokeWidth="1.6"
                          strokeDasharray="4 3"
                        />
                      ) : null}

                      {/* Next Unlockable Pulse Halo */}
                      {isNext && !prefersReduced ? (
                        <motion.circle
                          cx={star.x}
                          cy={star.y}
                          r={16}
                          fill="none"
                          stroke={activeConstellation.accentHex}
                          strokeWidth="2"
                          animate={{
                            scale: [0.85, 1.35, 0.85],
                            opacity: [0.85, 0.15, 0.85],
                          }}
                          transition={{
                            duration: 2.1,
                            repeat: Infinity,
                            ease: "easeInOut",
                          }}
                          style={{
                            originX: `${star.x}px`,
                            originY: `${star.y}px`,
                          }}
                        />
                      ) : null}

                      {/* Lit Outer Glow */}
                      {isLit ? (
                        <circle
                          cx={star.x}
                          cy={star.y}
                          r={star.isApex ? 17 : 13}
                          fill={activeConstellation.accentHex}
                          fillOpacity="0.28"
                          filter="url(#mny-star-glow)"
                        />
                      ) : null}

                      {/* Star Core */}
                      <circle
                        cx={star.x}
                        cy={star.y}
                        r={coreRadius}
                        fill={
                          isLit
                            ? "#FFFFFF"
                            : isNext
                              ? activeConstellation.accentHex
                              : "rgba(148, 163, 184, 0.45)"
                        }
                        stroke={
                          isLit
                            ? activeConstellation.accentHex
                            : "rgba(255, 255, 255, 0.35)"
                        }
                        strokeWidth={isLit ? "2.5" : "1.2"}
                      />

                      {/* Star Number + Name Label */}
                      <text
                        x={star.x}
                        y={star.y + (star.isApex ? 28 : 23)}
                        textAnchor="middle"
                        fill={
                          isLit
                            ? "#FFFFFF"
                            : isNext
                              ? "#FDE047"
                              : "rgba(203, 213, 225, 0.62)"
                        }
                        fontSize="11.5"
                        fontWeight={isLit || isNext ? "700" : "500"}
                        style={{
                          paintOrder: "stroke",
                          stroke: "rgba(7, 3, 18, 0.9)",
                          strokeWidth: "3px",
                        }}
                      >
                        #{star.number} {star.name}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </TransformComponent>
          </TransformWrapper>

          {/* Bottom Server Prestige Footer Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0D061D]/85 px-4 py-2.5 text-xs text-purple-200/75">
            <span className="inline-flex items-center gap-1.5">
              <Compass size={13.5} className="text-purple-300" />
              <span>
                Bạn đã dâng hiến:{" "}
                <strong className="mapp-mono text-white">
                  {totalSpent.toLocaleString("vi-VN")} MC
                </strong>
              </span>
            </span>
            <span>
              Toàn server đã thắp:{" "}
              <strong className="mapp-mono text-amber-200">
                {serverStats.totalMoonCoinIgnited.toLocaleString("vi-VN")} MC
              </strong>{" "}
              ·{" "}
              <strong className="mapp-mono text-emerald-300">
                {serverStats.totalCompletedEmblems}
              </strong>{" "}
              Tinh Ấn
            </span>
          </div>
        </section>

        {/* Frosted Inspector Drawer */}
        <aside className="mapp-v2-glass-panel flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/70">
                  Chi tiết tinh tú
                </span>
                <h2 className="m-0 mt-0.5 text-lg font-bold text-white">
                  #{inspectedStar.number}. {inspectedStar.name}
                </h2>
              </div>

              {litCount > inspectedStar.index ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-300/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
                  <CheckCircle2 size={12} />
                  <span>Đã sáng</span>
                </span>
              ) : litCount === inspectedStar.index ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200">
                  <Sparkles size={12} />
                  <span>Kế tiếp</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-purple-200/75">
                  <Lock size={11.5} />
                  <span>Chưa mở</span>
                </span>
              )}
            </div>

            <p className="mt-3 text-xs leading-relaxed text-purple-100/85">
              {inspectedStar.lore}
            </p>

            <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-purple-200/70">Chi phí ngôi sao này:</span>
                <strong className="mapp-mono text-sm text-amber-200">
                  {inspectedStar.cost.toLocaleString("vi-VN")} MC
                </strong>
              </div>
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-purple-200/70">Tiến độ chòm sao:</span>
                <strong className="mapp-mono text-white">
                  {litCount} / {totalStars} sao (
                  {Math.round((litCount / totalStars) * 100)}%)
                </strong>
              </div>
            </div>

            {/* Constellation Emblem Reward Showcase */}
            <div
              className="mt-4 rounded-2xl border p-3.5"
              style={{
                borderColor: `${activeConstellation.accentHex}55`,
                background:
                  "linear-gradient(140deg, rgba(28, 12, 56, 0.78), rgba(12, 6, 26, 0.85))",
              }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/70">
                Phần thưởng hoàn tất 100%
              </div>
              <div className="mt-2 flex items-center gap-2.5">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
                  style={{
                    borderColor: `${activeConstellation.accentHex}88`,
                    background: `${activeConstellation.accentHex}24`,
                    color: "#FFFFFF",
                    boxShadow: `0 0 16px ${activeConstellation.glowRgba.replace("0.65", "0.35")}`,
                  }}
                >
                  <span>{activeConstellation.symbol}</span>
                  <span>{activeConstellation.badgeLabel}</span>
                </span>
              </div>
              <p className="m-0 mt-2 text-[11.5px] leading-relaxed text-purple-200/75">
                Hiển thị huy hiệu phát sáng vĩnh viễn bên cạnh tên của bạn tại{" "}
                <code>/moonys/u/{initialProfile.userId}</code>.
              </p>
            </div>
          </div>

          {/* Action CTA Block */}
          <div className="grid gap-2.5 border-t border-white/10 pt-3">
            <AnimatePresence>
              {error ? (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 p-2.5 text-xs text-rose-100"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </motion.div>
              ) : null}

              {notice ? (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-2.5 text-xs text-emerald-100"
                >
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-emerald-300"
                  />
                  <span>{notice}</span>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {nextStarToIgnite ? (
              <div className="grid gap-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-purple-200/75">
                    Sao tiếp theo:{" "}
                    <strong className="text-white">
                      #{nextStarToIgnite.number} {nextStarToIgnite.name}
                    </strong>
                  </span>
                  <span className="mapp-mono font-bold text-amber-200">
                    {nextStarToIgnite.cost.toLocaleString("vi-VN")} MC
                  </span>
                </div>

                {nextStarToIgnite.cost >= 2_000_000 && !infiniteBalance ? (
                  <SlideToConfirm
                    tone="gold"
                    label={`Kéo để thắp Sao #${nextStarToIgnite.number}`}
                    confirmedLabel="Đang truyền năng lượng..."
                    costLabel={`${(nextStarToIgnite.cost / 1_000_000).toFixed(1).replace(/\.0$/, "")}M MC`}
                    loading={igniting}
                    disabled={loading || igniting || inDebt || isEconomyBanned}
                    onConfirm={handleIgniteNextStar}
                  />
                ) : (
                  <button
                    type="button"
                    disabled={
                      loading || igniting || inDebt || isEconomyBanned
                    }
                    onClick={handleIgniteNextStar}
                    className="inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-[#B8A9FF]/35 bg-[#B8A9FF] px-4 text-sm font-semibold text-[#090A0F] transition duration-150 hover:bg-[#c8bcff] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {inDebt ? (
                      <>
                        <Coins size={15} strokeWidth={1.7} />
                        <span>Đang âm nợ — Không thể thắp sao</span>
                      </>
                    ) : (
                      <>
                        <Sparkles size={16} strokeWidth={1.7} />
                        <span>
                          {igniting
                            ? "Đang truyền năng lượng..."
                            : "Thắp Sáng Ngôi Sao"}
                        </span>
                      </>
                    )}
                  </button>
                )}
              </div>
            ) : (
              <div className="grid gap-2">
                {equippedBadge === selectedId ? (
                  <button
                    type="button"
                    disabled={equipping}
                    onClick={() => handleEquipBadge(null)}
                    className="mapp-btn w-full justify-center border border-amber-300/40 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
                    style={{ minBlockSize: 48, fontSize: 13.5, fontWeight: 700 }}
                  >
                    <Award size={16} />
                    <span>Đang Đeo Tinh Ấn (Bấm để tháo)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={equipping}
                    onClick={() => handleEquipBadge(selectedId)}
                    className="mapp-btn w-full justify-center text-white"
                    style={{
                      minBlockSize: 48,
                      fontSize: 14,
                      fontWeight: 700,
                      background: `linear-gradient(135deg, ${activeConstellation.accentHex}, ${activeConstellation.secondaryHex})`,
                    }}
                  >
                    <Award size={16} />
                    <span>
                      {equipping
                        ? "Đang trang bị..."
                        : `Trang Bị ${activeConstellation.badgeLabel}`}
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
