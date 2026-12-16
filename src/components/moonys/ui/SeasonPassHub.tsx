"use client";

import confetti from "canvas-confetti";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coins,
  Crown,
  ExternalLink,
  FastForward,
  Gift,
  Infinity as InfinityIcon,
  Lock,
  Snowflake,
  Sparkles,
  Zap,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import {
  getActiveSeason,
  type PassRewardItem,
  type SeasonDefinition,
} from "@/src/lib/season-pass-catalog";
import { AnimatedNumber } from "./animated-number";
import { BorderBeam } from "./border-beam";
import { EditorialHeadline } from "./EditorialHeadline";
import { MoonysShaderBackdrop } from "./MoonysShaderBackdrop";
import { SlideToConfirm } from "./SlideToConfirm";

function formatCountdownVi(endsAtIso: string, nowMs: number): string {
  const endMs = new Date(endsAtIso).getTime();
  const diffSec = Math.max(0, Math.floor((endMs - nowMs) / 1000));
  const days = Math.floor(diffSec / 86400);
  const hours = Math.floor((diffSec % 86400) / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  return `Còn ${days} ngày ${hours} giờ ${mins} phút`;
}

export function SeasonPassHub({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = useReducedMotion();
  const [season, setSeason] = useState<SeasonDefinition>(() =>
    getActiveSeason(),
  );

  const [wallet, setWallet] = useState<number>(initialProfile.wallet);
  const [infiniteBalance, setInfiniteBalance] = useState<boolean>(
    initialProfile.infiniteBalance,
  );
  const [inDebt, setInDebt] = useState<boolean>(initialProfile.inDebt);

  const [passXp, setPassXp] = useState<number>(0);
  const [currentTier, setCurrentTier] = useState<number>(0);
  const [isVip, setIsVip] = useState<boolean>(false);
  const [claimedFree, setClaimedFree] = useState<number[]>([]);
  const [claimedVip, setClaimedVip] = useState<number[]>([]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [flippedClaimKeys, setFlippedClaimKeys] = useState<Record<string, boolean>>({});
  const [error, setError] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  const trackScrollRef = useRef<HTMLDivElement | null>(null);
  const isEconomyBanned = initialProfile.botBan?.scope === "economy";

  // GPU-composited spring progress bar
  const maxXp = season.maxTier * season.xpPerTier;
  const springRatio = useSpring(0, { stiffness: 140, damping: 24 });
  const springWidthPct = useTransform(
    springRatio,
    (v) => `${Math.max(0, Math.min(100, v * 100)).toFixed(2)}%`,
  );

  useEffect(() => {
    springRatio.set(maxXp > 0 ? Math.min(1, passXp / maxXp) : 0);
  }, [maxXp, passXp, springRatio]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const fetchPass = useCallback(async () => {
    try {
      const res = await fetch("/moonys/api/pass", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        season?: SeasonDefinition;
        wallet?: number;
        infiniteBalance?: boolean;
        inDebt?: boolean;
        progress?: {
          passXp: number;
          currentTier: number;
          isVip: boolean;
          claimedFreeTiers: number[];
          claimedVipTiers: number[];
        };
      };
      if (!data.ok) return;
      if (data.season) setSeason(data.season);
      if (typeof data.wallet === "number") setWallet(data.wallet);
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") setInDebt(data.inDebt);
      if (data.progress) {
        setPassXp(data.progress.passXp);
        setCurrentTier(data.progress.currentTier);
        setIsVip(data.progress.isVip);
        setClaimedFree(data.progress.claimedFreeTiers);
        setClaimedVip(data.progress.claimedVipTiers);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPass();
  }, [fetchPass]);

  const fireGoldConfetti = useCallback(() => {
    if (prefersReduced) return;
    try {
      const launch = confetti.create(undefined, {
        resize: true,
        useWorker: true,
      });
      void launch({
        particleCount: 80,
        spread: 76,
        origin: { y: 0.58 },
        colors: ["#FDE047", "#F59E0B", "#38BDF8", "#C084FC", "#FFFFFF"],
        disableForReducedMotion: true,
      });
    } catch {
      // Ignore worker errors
    }
  }, [prefersReduced]);

  const jumpToCurrentTier = useCallback(() => {
    const container = trackScrollRef.current;
    if (!container) return;
    const targetTier = Math.max(1, Math.min(season.maxTier, currentTier || 1));
    const el = container.querySelector<HTMLElement>(
      `[data-pass-tier="${targetTier}"]`,
    );
    if (el) {
      el.scrollIntoView({
        behavior: prefersReduced ? "auto" : "smooth",
        inline: "center",
        block: "nearest",
      });
    }
  }, [currentTier, prefersReduced, season.maxTier]);

  const scrollTrackBy = (deltaPx: number) => {
    trackScrollRef.current?.scrollBy({
      left: deltaPx,
      behavior: prefersReduced ? "auto" : "smooth",
    });
  };

  async function handleUnlockVip() {
    if (busyAction || isVip || inDebt || isEconomyBanned) return;
    setBusyAction("vip");
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/pass/unlock-vip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        wallet?: number;
        infiniteBalance?: boolean;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể mở khóa VIP Cosmic Pass.";
        setError(msg);
        toast.error(msg);
        return;
      }
      setIsVip(true);
      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      fireGoldConfetti();
      const okMsg = "Đã kích hoạt nhánh VIP Cosmic Pass Mùa 1.";
      setNotice(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối máy chủ Moonys.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleBuyTiers(count: 1 | 5) {
    if (busyAction || currentTier >= season.maxTier || inDebt || isEconomyBanned) {
      return;
    }
    setBusyAction(`skip-${count}`);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/pass/buy-tier", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ count }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        passXp?: number;
        currentTier?: number;
        wallet?: number;
        infiniteBalance?: boolean;
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể mua cấp Season Pass.";
        setError(msg);
        toast.error(msg);
        return;
      }
      if (typeof data.passXp === "number") setPassXp(data.passXp);
      if (typeof data.currentTier === "number") {
        setCurrentTier(data.currentTier);
      }
      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      const okMsg = `Đã tăng +${count} cấp Season Pass.`;
      setNotice(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối khi mua cấp Season Pass.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleClaimReward(tier: number, track: "free" | "vip") {
    const claimKey = `${track}-${tier}`;
    if (busyAction) return;
    setBusyAction(claimKey);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/pass/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tier, track }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        message?: string;
        wallet?: number;
        infiniteBalance?: boolean;
        claimedFreeTiers?: number[];
        claimedVipTiers?: number[];
      };
      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể nhận mốc thưởng này.";
        setError(msg);
        toast.error(msg);
        return;
      }
      if (Array.isArray(data.claimedFreeTiers)) {
        setClaimedFree(data.claimedFreeTiers);
      }
      if (Array.isArray(data.claimedVipTiers)) {
        setClaimedVip(data.claimedVipTiers);
      }
      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      setFlippedClaimKeys((prev) => ({ ...prev, [claimKey]: true }));
      if (tier === 30) {
        fireGoldConfetti();
      }
      const okMsg = data.message || `Đã nhận thưởng Cấp ${tier}.`;
      setNotice(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối khi nhận thưởng.";
      setError(msg);
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  const claimedFreeSet = useMemo(() => new Set(claimedFree), [claimedFree]);
  const claimedVipSet = useMemo(() => new Set(claimedVip), [claimedVip]);
  const countdownLabel = useMemo(
    () => formatCountdownVi(season.endsAtIso, nowMs),
    [nowMs, season.endsAtIso],
  );
  const tierRemainderXp = passXp % season.xpPerTier;

  function renderRewardSlot(
    tier: number,
    track: "free" | "vip",
    reward: PassRewardItem,
  ) {
    const isClaimed =
      track === "vip" ? claimedVipSet.has(tier) : claimedFreeSet.has(tier);
    const tierUnlocked = currentTier >= tier;
    const canClaim =
      tierUnlocked && !isClaimed && (track === "free" || isVip);
    const claimKey = `${track}-${tier}`;
    const justFlipped = Boolean(flippedClaimKeys[claimKey]);

    return (
      <motion.div
        animate={
          justFlipped && !prefersReduced
            ? { rotateY: [180, 0], scale: [0.95, 1] }
            : { rotateY: 0, scale: 1 }
        }
        transition={{ duration: 0.48, ease: [0.16, 1, 0.3, 1] }}
        className="relative flex min-h-[126px] flex-col justify-between rounded-2xl border p-3"
        style={{
          borderColor: isClaimed
            ? "rgba(52, 211, 153, 0.45)"
            : canClaim
              ? reward.accentHex
              : track === "vip"
                ? "rgba(250, 204, 21, 0.25)"
                : "rgba(255, 255, 255, 0.12)",
          background:
            track === "vip"
              ? "linear-gradient(155deg, rgba(42, 24, 12, 0.65), rgba(20, 10, 42, 0.85))"
              : "rgba(17, 9, 36, 0.75)",
          boxShadow: canClaim
            ? `0 0 18px ${reward.accentHex}38`
            : undefined,
        }}
      >
        <div>
          <div className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wider">
            <span
              className="inline-flex items-center gap-1 leading-none"
              style={{
                color: track === "vip" ? "#E5C158" : "#B8A9FF",
              }}
            >
              {track === "vip" ? (
                <Crown size={11} strokeWidth={1.6} />
              ) : (
                <Snowflake size={11} strokeWidth={1.6} />
              )}
              <span>{track === "vip" ? "VIP Cosmic" : "Miễn Phí"}</span>
            </span>
            {track === "vip" && !isVip ? (
              <Lock size={11} strokeWidth={1.6} className="text-[#E5C158]/70" />
            ) : null}
          </div>

          <div
            className="mt-1.5 text-xs font-extrabold leading-snug"
            style={{ color: reward.isGrandPrize ? "#FEF08A" : "#FFFFFF" }}
          >
            {reward.shortLabel}
          </div>
          <div className="mt-0.5 line-clamp-2 text-[10.5px] leading-tight text-purple-200/70">
            {reward.label}
          </div>
        </div>

        <div className="mt-2.5">
          {isClaimed ? (
            <span className="inline-flex w-full items-center justify-center gap-1 rounded-xl border border-emerald-300/35 bg-emerald-500/15 py-1.5 text-[11px] font-bold text-emerald-200">
              <CheckCircle2 size={12} />
              <span>Đã nhận</span>
            </span>
          ) : canClaim ? (
            <button
              type="button"
              disabled={Boolean(busyAction)}
              onClick={() => void handleClaimReward(tier, track)}
              className="w-full rounded-xl py-1.5 text-[11.5px] font-extrabold text-white transition hover:brightness-110"
              style={{
                background:
                  track === "vip"
                    ? "linear-gradient(135deg, #d97706, #f59e0b)"
                    : "linear-gradient(135deg, #7c3aed, #0ea5e9)",
              }}
            >
              {busyAction === claimKey ? "Đang nhận..." : "Nhận ngay"}
            </button>
          ) : (
            <span className="inline-flex w-full items-center justify-center gap-1 rounded-xl bg-white/[0.05] py-1.5 text-[10.5px] text-purple-200/55">
              <Lock size={10.5} />
              <span>
                {track === "vip" && !isVip
                  ? "Cần VIP Pass"
                  : `Cấp ${tier}`}
              </span>
            </span>
          )}
        </div>
      </motion.div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1200px] pb-8">
      {/* Season 1 Winter / Noel Cosmic Hero Banner */}
      <section
        className="relative mb-5 overflow-hidden rounded-2xl border border-white/[0.07] border-t-white/[0.15] bg-[#0F111A]/90 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.45)] backdrop-blur-xl sm:p-7"
      >
        <MoonysShaderBackdrop speed={0.14} opacity={0.62} />
        {!isVip ? <BorderBeam tone="gold" durationSeconds={11} /> : null}
        <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="max-w-[680px]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#D5D7DE]">
                <Snowflake size={12.5} strokeWidth={1.6} className="text-[#B8A9FF]" />
                <span>SEASON {season.seasonNumber} · {season.seasonId}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5C158]/25 bg-[#E5C158]/10 px-3 py-1 font-mono text-[11.5px] font-medium tabular-nums text-[#E5C158]">
                <Clock size={12.5} strokeWidth={1.6} />
                <span>{countdownLabel}</span>
              </span>

              {isVip ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E5C158]/40 bg-[#E5C158]/15 px-3 py-1 text-[11.5px] font-semibold text-[#E5C158]">
                  <Crown size={12.5} strokeWidth={1.6} />
                  <span>ĐÃ KÍCH HOẠT VIP PASS</span>
                </span>
              ) : null}
            </div>

            <EditorialHeadline
              className="mt-2.5"
              title={season.title}
              subtitle={season.subtitle}
              titleClassName="text-2xl sm:text-3xl"
            />
          </div>

          {/* Live Wallet & Quick Album Link */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-xl border border-white/[0.07] border-t-white/[0.15] bg-[#0B0C12]/90 px-4 py-2.5">
              <span className="block text-[11px] text-[#8A8F98]">
                Số dư ví MoonCoin
              </span>
              <strong
                className="font-mono text-base tabular-nums"
                style={{
                  color: inDebt
                    ? "#FDA4AF"
                    : infiniteBalance
                      ? "#E5C158"
                      : "#F4F5F7",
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
              href="/moonys/album"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] border-t-white/[0.15] bg-white/[0.04] px-3.5 py-2.5 text-xs font-medium text-[#EDEDEF] transition duration-150 hover:bg-white/[0.08] active:scale-[0.98]"
            >
              <Gift size={14} strokeWidth={1.6} className="text-[#B8A9FF]" />
              <span>Mở Sổ Thẻ Bài</span>
              <ExternalLink size={12.5} strokeWidth={1.6} className="text-[#8A8F98]" />
            </Link>
          </div>
        </div>

        {/* Tier Progress Bar & VIP / Tier-Skip Coin-Sink Actions */}
        <div className="relative z-10 mt-5 grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-5 lg:grid-cols-[1fr_minmax(320px,420px)] lg:items-end">
          <div>
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <strong className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F4F5F7]">
                <Sparkles size={15} strokeWidth={1.6} className="text-[#E5C158]" />
                <span>
                  Cấp hiện tại:{" "}
                  <span className="mapp-mono tabular-nums text-[#E5C158]">
                    <AnimatedNumber value={currentTier} /> / {season.maxTier}
                  </span>
                </span>
              </strong>

              <span className="mapp-mono tabular-nums text-[#8A8F98]">
                <AnimatedNumber value={passXp} /> / {maxXp.toLocaleString("vi-VN")}{" "}
                Pass XP{" "}
                {currentTier < season.maxTier
                  ? `(${tierRemainderXp}/1.000 XP)`
                  : "(Tối đa)"}
              </span>
            </div>

            <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/[0.08] bg-[#07080D]">
              <motion.div
                className="h-full rounded-full"
                style={{
                  width: springWidthPct,
                  background:
                    "linear-gradient(90deg, #B8A9FF 0%, #E5C158 100%)",
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {!isVip ? (
              <SlideToConfirm
                tone="gold"
                label="Kéo để mở khóa VIP Pass"
                confirmedLabel="Đang kích hoạt VIP Pass..."
                costLabel="25M MC"
                loading={busyAction === "vip"}
                disabled={
                  loading ||
                  Boolean(busyAction) ||
                  inDebt ||
                  isEconomyBanned
                }
                onConfirm={handleUnlockVip}
              />
            ) : null}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={
                  loading ||
                  Boolean(busyAction) ||
                  currentTier >= season.maxTier ||
                  inDebt ||
                  isEconomyBanned
                }
                onClick={() => void handleBuyTiers(1)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/[0.09] border-t-white/[0.16] bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-[#EDEDEF] transition duration-150 hover:bg-white/[0.08] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Zap size={14} strokeWidth={1.6} className="text-[#E5C158]" />
                <span>Mua +1 Cấp</span>
                <span className="font-mono text-[11px] tabular-nums text-[#8A8F98]">2M</span>
              </button>

              {season.maxTier - currentTier >= 5 ? (
                <button
                  type="button"
                  disabled={
                    loading ||
                    Boolean(busyAction) ||
                    inDebt ||
                    isEconomyBanned
                  }
                  onClick={() => void handleBuyTiers(5)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#B8A9FF]/25 bg-[#B8A9FF]/10 px-3 py-2.5 text-xs font-semibold text-[#EDEDEF] transition duration-150 hover:bg-[#B8A9FF]/15 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <FastForward size={14} strokeWidth={1.6} className="text-[#B8A9FF]" />
                  <span>+5 Cấp</span>
                  <span className="font-mono text-[11px] tabular-nums text-[#B8A9FF]">9.5M</span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </section>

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

      {/* Horizontal 30-Tier Dual-Row Track */}
      <section className="mapp-v2-glass-panel p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="m-0 text-base font-bold text-white sm:text-lg">
              Lộ Trình 30 Cấp Phần Thưởng Song Song
            </h2>
            <span className="text-xs text-purple-200/70">
              Kéo ngang để xem toàn bộ 30 mốc thưởng Miễn Phí &amp; VIP Cosmic
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={jumpToCurrentTier}
              className="rounded-xl border border-purple-300/30 bg-purple-500/15 px-3 py-1.5 text-xs font-bold text-purple-100 transition hover:bg-purple-500/25"
            >
              Tới cấp hiện tại ({Math.max(1, currentTier)})
            </button>
            <button
              type="button"
              onClick={() => scrollTrackBy(-420)}
              aria-label="Cuộn sang trái"
              className="grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.14]"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollTrackBy(420)}
              aria-label="Cuộn sang phải"
              className="grid h-8 w-8 place-items-center rounded-xl border border-white/15 bg-white/[0.06] text-white transition hover:bg-white/[0.14]"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        <div
          ref={trackScrollRef}
          data-lenis-prevent
          className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-3 pt-1"
        >
          {season.tiers.map((tDef) => {
            const reached = currentTier >= tDef.tier;
            return (
              <div
                key={tDef.tier}
                data-pass-tier={tDef.tier}
                className="flex w-[166px] shrink-0 snap-start flex-col gap-2.5 sm:w-[178px]"
              >
                {/* Top Row: Free Track */}
                {renderRewardSlot(tDef.tier, "free", tDef.freeReward)}

                {/* Middle Spine: Glowing Tier Node + Laser Line */}
                <div className="relative flex items-center justify-center py-1">
                  <div
                    aria-hidden="true"
                    className="absolute inset-x-0 h-[3px] rounded-full"
                    style={{
                      background: reached
                        ? "linear-gradient(90deg, #38bdf8, #c084fc, #facc15)"
                        : "rgba(255, 255, 255, 0.12)",
                    }}
                  />
                  <span
                    className="mapp-mono relative z-10 inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-extrabold"
                    style={{
                      borderColor: reached
                        ? "#FDE047"
                        : "rgba(255, 255, 255, 0.2)",
                      background: reached ? "#1E1038" : "#0F0820",
                      color: reached ? "#FEF08A" : "#94A3B8",
                      boxShadow: reached
                        ? "0 0 12px rgba(250, 204, 21, 0.35)"
                        : undefined,
                    }}
                  >
                    <span>Cấp {tDef.tier}</span>
                  </span>
                </div>

                {/* Bottom Row: VIP Cosmic Track */}
                {renderRewardSlot(tDef.tier, "vip", tDef.vipReward)}
              </div>
            );
          })}
        </div>

        {inDebt ? (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-rose-400/35 bg-rose-500/15 px-3.5 py-2 text-xs text-rose-100">
            <Coins size={14} className="shrink-0 text-rose-300" />
            <span>
              Tài khoản đang âm số dư — tính năng mua VIP Pass &amp; Mua nhanh
              cấp tạm khóa cho tới khi hết nợ (vẫn nhận thưởng Nhánh Miễn Phí
              bình thường).
            </span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
