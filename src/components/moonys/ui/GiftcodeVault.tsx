"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Ban,
  CheckCircle2,
  Coins,
  Disc3,
  FileText,
  Gift,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  LockOpen,
  RotateCcw,
  Search,
  Send,
  Snowflake,
  Sparkles,
  Star,
  TicketCheck,
  Volume2,
  VolumeX,
} from "lucide-react";
import React, {
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { toast } from "sonner";
import { stripEmoji } from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { DebtClearedDialog } from "@/components/moonys/debt-cleared-dialog";
import { AnimatedNumber } from "./animated-number";
import { EditorialHeadline } from "./EditorialHeadline";
import {
  type FortuneWheelSegment,
  GachaFortuneWheel,
} from "./GachaFortuneWheel";
import { HolographicFoilCard } from "./HolographicFoilCard";
import { MoonysShaderBackdrop } from "./MoonysShaderBackdrop";

type VaultPhase = "input" | "preview_confirm" | "spinning_15s" | "result";

type PreviewRewardItem = {
  id: string;
  label: string;
  amount: number;
  unit: "OwO" | "VND" | "MoonCoin" | "EXP" | "Snowflake";
  weightPercent: number | null;
  color: string;
  isJackpot: boolean;
};

type GachaKeyPreview = {
  kind: "gacha_key";
  code: string;
  keyType: "owo" | "vnd";
  title: string;
  sourceTier: number;
  tierLabel: string;
  isTestMode: boolean;
  expiresAt: string | null;
  rewardPreviewList: PreviewRewardItem[];
};

type GiftcodePreview = {
  kind: "giftcode";
  code: string;
  title: string;
  note: string | null;
  remainingUses: number | null;
  maxUses: number;
  rewardPreviewList: PreviewRewardItem[];
};

type InspectPreview = GachaKeyPreview | GiftcodePreview;

type ClaimReceipt = {
  code: string;
  note: string | null;
  mooncoin: number;
  xp: number;
  snowflakes: number;
  levelUpCoins: number;
  remainingUses: number | null;
  maxUses: number;
};

type GachaSpinPayload = {
  code: string;
  keyType: "owo" | "vnd";
  title: string;
  sourceTier: number;
  tierLabel: string;
  spinDurationMs: number;
  segments: FortuneWheelSegment[];
  winningIndex: number;
  stopAngleOffset: number;
  prizeLabel: string;
  prizeAmount: number;
  isJackpot: boolean;
  isTestMode: boolean;
  claimId: string;
};

function clearUrlKeyParam(): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  if (url.searchParams.has("key")) {
    url.searchParams.delete("key");
    window.history.replaceState({}, "", url.pathname + url.search + url.hash);
  }
}

export function GiftcodeVault({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = useReducedMotion();
  const [profile, setProfile] = useState<LiveUserProfile>(initialProfile);
  const [phase, setPhase] = useState<VaultPhase>("input");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shakeCount, setShakeCount] = useState(0);

  const [preview, setPreview] = useState<InspectPreview | null>(null);
  const [spinData, setSpinData] = useState<GachaSpinPayload | null>(null);
  const [giftReceipt, setGiftReceipt] = useState<ClaimReceipt | null>(null);
  const [debtClearedOpen, setDebtClearedOpen] = useState(false);

  const [muted, setMuted] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const autoInspectedRef = useRef<string | null>(null);
  const confettiTimersRef = useRef<number[]>([]);

  const isEconomyBanned = profile.botBan?.scope === "economy";

  useEffect(() => {
    return () => {
      confettiTimersRef.current.forEach((id) => window.clearTimeout(id));
      confettiTimersRef.current = [];
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => undefined);
      }
    };
  }, []);

  const fireCelebrationConfetti = useCallback(
    (isRoyal: boolean) => {
      if (prefersReduced) return;
      const palette = isRoyal
        ? ["#FDE047", "#F59E0B", "#34D399", "#FEF08A", "#A855F7"]
        : ["#C084FC", "#38BDF8", "#F472B6", "#34D399", "#FACC15"];

      try {
        const launchConfetti = confetti.create(undefined, {
          resize: true,
          useWorker: true,
        });

        void launchConfetti({
          particleCount: isRoyal ? 80 : 60,
          spread: 70,
          origin: { y: 0.62 },
          colors: palette,
          disableForReducedMotion: true,
        });

        const secondBurst = window.setTimeout(() => {
          void launchConfetti({
            particleCount: isRoyal ? 55 : 40,
            spread: 95,
            startVelocity: 32,
            origin: { y: 0.55 },
            colors: palette,
            disableForReducedMotion: true,
          });
        }, 230);
        confettiTimersRef.current.push(secondBurst);
      } catch {
        // Ignore canvas-confetti worker restrictions in sandboxed webviews
      }
    },
    [prefersReduced],
  );

  const ensureAudioContextOnGesture = useCallback((): AudioContext | null => {
    if (typeof window === "undefined") return null;
    try {
      const AudioCtor =
        window.AudioContext ||
        (
          window as unknown as {
            webkitAudioContext?: typeof AudioContext;
          }
        ).webkitAudioContext;
      if (!AudioCtor) return null;
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtor();
      }
      if (audioCtxRef.current.state === "suspended") {
        void audioCtxRef.current.resume().catch(() => undefined);
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  }, []);

  const triggerError = useCallback((msg: string) => {
    setError(msg);
    setShakeCount((prev) => prev + 1);
    toast.error(msg);
  }, []);

  const inspectCodeValue = useCallback(
    async (rawCode: string) => {
      const cleaned = rawCode.trim().toUpperCase();
      if (!cleaned) return;

      setBusy(true);
      setError("");
      setPreview(null);
      setSpinData(null);
      setGiftReceipt(null);

      try {
        const response = await fetch("/moonys/api/redeem/inspect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: cleaned }),
        });

        const data = (await response.json()) as
          | ({ ok: true } & InspectPreview)
          | { ok?: false; error?: string };

        if (!response.ok || !data.ok) {
          triggerError(
            stripEmoji(
              ("error" in data && data.error) ||
                "Mã này không hợp lệ, đã hết hạn hoặc đã được sử dụng.",
            ),
          );
          setPhase("input");
          return;
        }

        setCode(data.code);
        setPreview(data);
        setPhase("preview_confirm");
      } catch {
        triggerError("Chưa kết nối được máy chủ Moonys. Bạn thử lại nhé.");
        setPhase("input");
      } finally {
        setBusy(false);
      }
    },
    [triggerError],
  );

  // Auto-populate and auto-inspect ?key=... URL search parameter on mount
  useEffect(() => {
    if (typeof window === "undefined" || isEconomyBanned) return;
    const keyParam = new URLSearchParams(window.location.search)
      .get("key")
      ?.trim()
      .toUpperCase();
    if (!keyParam || autoInspectedRef.current === keyParam) return;
    autoInspectedRef.current = keyParam;
    setCode(keyParam);
    void inspectCodeValue(keyParam);
  }, [inspectCodeValue, isEconomyBanned]);

  async function handleInspectSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || isEconomyBanned) return;
    await inspectCodeValue(code);
  }

  async function handleConfirmRedeem() {
    if (!preview || busy || isEconomyBanned) return;

    if (preview.kind === "gacha_key" && !muted) {
      ensureAudioContextOnGesture();
    }

    setBusy(true);
    setError("");

    try {
      const response = await fetch("/moonys/api/redeem/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: preview.code }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        kind?: "gacha_key" | "giftcode";
        error?: string;
        code?: string;
        keyType?: "owo" | "vnd";
        title?: string;
        sourceTier?: number;
        tierLabel?: string;
        spinDurationMs?: number;
        segments?: FortuneWheelSegment[];
        winningIndex?: number;
        stopAngleOffset?: number;
        prizeLabel?: string;
        prizeAmount?: number;
        isJackpot?: boolean;
        isTestMode?: boolean;
        claimId?: string;
        result?: ClaimReceipt;
        rewards?: ClaimReceipt;
        debt_cleared?: boolean;
        profile?: LiveUserProfile;
      };

      if (!response.ok || !data.ok) {
        triggerError(
          stripEmoji(
            data.error || "Mã key này đã được sử dụng hoặc không hợp lệ!",
          ),
        );
        setPreview(null);
        setPhase("input");
        clearUrlKeyParam();
        return;
      }

      clearUrlKeyParam();

      if (data.kind === "gacha_key" && Array.isArray(data.segments)) {
        setSpinData({
          code: data.code || preview.code,
          keyType: data.keyType || "owo",
          title: data.title || preview.title,
          sourceTier: data.sourceTier || 1,
          tierLabel: data.tierLabel || "Hũ Gacha",
          spinDurationMs: data.spinDurationMs || 15_000,
          segments: data.segments,
          winningIndex: data.winningIndex ?? 0,
          stopAngleOffset: data.stopAngleOffset ?? 0,
          prizeLabel: data.prizeLabel || "Phần thưởng Gacha",
          prizeAmount: data.prizeAmount ?? 0,
          isJackpot: Boolean(data.isJackpot || data.keyType === "vnd"),
          isTestMode: Boolean(data.isTestMode),
          claimId: data.claimId || "CLM-MOONYS",
        });
        setPhase("spinning_15s");
        return;
      }

      const receipt = data.result || data.rewards;
      if (receipt) {
        setGiftReceipt(receipt);
        if (data.profile) {
          setProfile(data.profile);
        }
        if (data.debt_cleared) {
          setDebtClearedOpen(true);
        }
        setPhase("result");
        fireCelebrationConfetti(receipt.mooncoin >= 10_000);
      }
    } catch {
      triggerError("Chưa kết nối được máy chủ Moonys. Bạn thử lại nhé.");
    } finally {
      setBusy(false);
    }
  }

  const handleWheelComplete = useCallback(() => {
    setPhase("result");
    fireCelebrationConfetti(
      Boolean(spinData?.isJackpot || spinData?.keyType === "vnd"),
    );
  }, [fireCelebrationConfetti, spinData]);

  function handleResetToInput() {
    if (phase === "spinning_15s") return;
    clearUrlKeyParam();
    setError("");
    setCode("");
    setPreview(null);
    setSpinData(null);
    setGiftReceipt(null);
    setPhase("input");
  }

  const typingCharge = Math.min(1, code.trim().length / 12);
  const isUnlocked = phase === "result";

  return (
    <div className="mx-auto w-full max-w-[680px] pb-8">
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      <header className="mb-6">
        <EditorialHeadline
          eyebrow="KÉT SẮT QUÀ TẶNG & VÒNG QUAY GACHA"
          title="Đổi Mã Giftcode & Key Gacha Moonys"
          subtitle={
            <>
              Tự động nhận diện mã <code>/redeem</code> thông thường hoặc Key Gacha{" "}
              <code>MNY-OWO-...</code> / <code>MNY-VND-...</code> từ lệnh{" "}
              <code>muse</code> trên Discord để mở vòng quay nhân phẩm 15 giây.
            </>
          }
        />
      </header>

      <motion.section
        key={shakeCount}
        animate={
          shakeCount > 0 && !prefersReduced && error
            ? { x: [0, -8, 8, -6, 6, 0] }
            : { x: 0 }
        }
        transition={{ duration: 0.42, ease: "easeInOut" }}
        className="mapp-v2-glass-panel relative overflow-hidden p-5 sm:p-8"
        style={{
          borderColor: error
            ? "rgba(251, 113, 133, 0.62)"
            : phase === "spinning_15s"
              ? "rgba(250, 204, 21, 0.45)"
              : isUnlocked
                ? "rgba(192, 132, 252, 0.55)"
                : undefined,
          boxShadow: error
            ? "0 0 28px rgba(244, 63, 94, 0.25), 0 24px 54px rgba(8, 3, 20, 0.6)"
            : undefined,
        }}
      >
        <MoonysShaderBackdrop speed={0.13} opacity={0.58} />
        <div className="relative z-10">
        {/* Top Balance Strip */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="metric-icon">
              <KeyRound size={16} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11.5px] text-purple-200/70">
                Số dư ví hiện tại
              </span>
              <strong
                style={{
                  fontSize: 17,
                  color: profile.inDebt
                    ? "#FDA4AF"
                    : profile.infiniteBalance
                      ? "#FDE68A"
                      : "#FFFFFF",
                }}
              >
                {profile.infiniteBalance ? (
                  <span className="mapp-mono inline-flex items-center gap-1.5">
                    <InfinityIcon size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span>Vô hạn</span>
                  </span>
                ) : (
                  <AnimatedNumber value={profile.wallet} suffix=" MoonCoin" />
                )}
              </strong>
            </div>
          </div>

          {profile.inDebt ? (
            <span className="badge badge-bad">
              <AlertCircle size={12} strokeWidth={1.5} aria-hidden="true" />
              <span>Tự động trừ nợ khi nhập Giftcode</span>
            </span>
          ) : (
            <span className="mapp-sync-pill">
              <span className="mapp-sync-dot" aria-hidden="true" />
              <span>
                {phase === "spinning_15s"
                  ? "Đang quay thưởng..."
                  : phase === "preview_confirm"
                    ? "Đã nhận diện mã"
                    : "Két sẵn sàng"}
              </span>
            </span>
          )}
        </div>

        {/* Center Stage: Vault Dial Morphs Into 15-Second Fortune Wheel */}
        <AnimatePresence mode="wait">
          {phase === "spinning_15s" && spinData ? (
            <motion.div key="stage-wheel-15s" className="w-full">
              <GachaFortuneWheel
                segments={spinData.segments}
                winningIndex={spinData.winningIndex}
                stopAngleOffset={spinData.stopAngleOffset}
                spinDurationMs={spinData.spinDurationMs}
                keyType={spinData.keyType}
                muted={muted}
                onToggleMute={() => {
                  const next = !muted;
                  setMuted(next);
                  if (!next) {
                    ensureAudioContextOnGesture();
                  }
                }}
                audioCtx={audioCtxRef.current}
                onSpinComplete={handleWheelComplete}
              />
            </motion.div>
          ) : (
            <motion.div
              key="stage-vault-dial"
              initial={prefersReduced ? false : { opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.88 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="mb-5 flex flex-col items-center justify-center"
            >
              <div className="relative grid h-28 w-28 place-items-center">
                <motion.svg
                  width={112}
                  height={112}
                  viewBox="0 0 112 112"
                  aria-hidden="true"
                  animate={
                    busy && !prefersReduced
                      ? { rotate: 360 }
                      : {
                          rotate:
                            phase === "preview_confirm"
                              ? 135
                              : Math.round(typingCharge * 90),
                        }
                  }
                  transition={
                    busy
                      ? { duration: 1.1, repeat: Infinity, ease: "linear" }
                      : { type: "spring", stiffness: 260, damping: 26 }
                  }
                  style={{
                    filter: busy
                      ? "drop-shadow(0 0 14px rgba(56, 189, 248, 0.72))"
                      : isUnlocked
                        ? "drop-shadow(0 0 14px rgba(52, 211, 153, 0.82))"
                        : phase === "preview_confirm"
                          ? "drop-shadow(0 0 15px rgba(250, 204, 21, 0.65))"
                          : `drop-shadow(0 0 ${Math.round(6 + typingCharge * 10)}px rgba(168, 85, 247, ${0.35 + typingCharge * 0.45}))`,
                  }}
                >
                  <defs>
                    <linearGradient
                      id="mny-vault-ring"
                      x1="0%"
                      y1="0%"
                      x2="100%"
                      y2="100%"
                    >
                      <stop
                        offset="0%"
                        stopColor={
                          busy
                            ? "#38bdf8"
                            : phase === "preview_confirm"
                              ? "#fde047"
                              : "#c084fc"
                        }
                      />
                      <stop offset="50%" stopColor="#a855f7" />
                      <stop offset="100%" stopColor="#e879f9" />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="56"
                    cy="56"
                    r="48"
                    fill="none"
                    stroke="rgba(216, 180, 254, 0.16)"
                    strokeWidth="3"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r="48"
                    fill="none"
                    stroke="url(#mny-vault-ring)"
                    strokeWidth="3.5"
                    strokeDasharray="68 24 30 24"
                    strokeLinecap="round"
                  />
                  <circle
                    cx="56"
                    cy="56"
                    r="37"
                    fill="rgba(20, 9, 40, 0.72)"
                    stroke="rgba(233, 213, 255, 0.24)"
                    strokeWidth="1.5"
                    strokeDasharray="6 6"
                  />
                </motion.svg>

                <motion.div
                  animate={{ scale: busy ? [1, 1.08, 1] : 1 }}
                  transition={
                    busy ? { duration: 0.7, repeat: Infinity } : { duration: 0.2 }
                  }
                  className="absolute grid h-14 w-14 place-items-center rounded-full border border-purple-300/30 bg-purple-500/20 text-purple-100"
                >
                  {isUnlocked ? (
                    <LockOpen
                      size={22}
                      strokeWidth={1.7}
                      className="text-emerald-300"
                      aria-hidden="true"
                    />
                  ) : phase === "preview_confirm" &&
                    preview?.kind === "gacha_key" ? (
                    <Disc3
                      size={23}
                      strokeWidth={1.7}
                      className="text-amber-300"
                      aria-hidden="true"
                    />
                  ) : (
                    <Lock
                      size={22}
                      strokeWidth={1.7}
                      className="text-purple-200"
                      aria-hidden="true"
                    />
                  )}
                </motion.div>
              </div>
              <span className="mt-2 text-center text-xs text-purple-200/75">
                {busy
                  ? "Đang kiểm tra & xác thực mã với két sắt Moonys..."
                  : isUnlocked
                    ? "Đã mở khóa phần thưởng thành công!"
                    : phase === "preview_confirm"
                      ? "Kiểm tra danh sách phần thưởng bên dưới và bấm Xác nhận"
                      : "Nhập mã Giftcode hoặc Key Gacha (MNY-OWO / MNY-VND)"}
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* STATE 1: INPUT & AUTO-DETECT */}
        {phase === "input" ? (
          <form
            className="form"
            style={{ marginTop: 0 }}
            onSubmit={handleInspectSubmit}
          >
            <div>
              <label htmlFor="moonys-giftcode-input">
                Mã Giftcode hoặc Key Gacha
              </label>
              <input
                id="moonys-giftcode-input"
                name="giftcode"
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  if (error) setError("");
                }}
                placeholder="MNY-OWO-XXXXXX hoặc MOONYS2027"
                spellCheck={false}
                autoCapitalize="characters"
                autoCorrect="off"
                maxLength={36}
                required
                className="mapp-mono"
                style={{
                  fontSize: 17,
                  letterSpacing: "0.12em",
                  fontWeight: 700,
                  textAlign: "center",
                  minBlockSize: 54,
                  background: "rgba(14, 7, 30, 0.76)",
                  borderColor: error
                    ? "rgba(251, 113, 133, 0.58)"
                    : "rgba(216, 180, 254, 0.28)",
                }}
              />
            </div>

            {error ? (
              <p className="error m-0" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={busy || code.trim().length < 3 || isEconomyBanned}
              className="mapp-btn w-full justify-center text-white"
              style={{
                minBlockSize: 50,
                fontSize: 14.5,
                fontWeight: 600,
                background: isEconomyBanned
                  ? "rgba(244, 63, 94, 0.2)"
                  : "linear-gradient(135deg, #7c3aed 0%, #a855f7 52%, #e879f9 100%)",
                borderColor: "rgba(243, 232, 255, 0.35)",
                boxShadow: "0 10px 28px rgba(124, 58, 237, 0.42)",
              }}
            >
              {isEconomyBanned ? (
                <>
                  <Ban size={16} strokeWidth={1.6} aria-hidden="true" />
                  <span>Đang khóa nhập mã (Ban Economy)</span>
                </>
              ) : (
                <>
                  <Search size={16} strokeWidth={1.8} aria-hidden="true" />
                  <span>
                    {busy ? "Đang kiểm tra mã..." : "🔍 Kiểm Tra Mã"}
                  </span>
                </>
              )}
            </button>
          </form>
        ) : null}

        {/* STATE 2: AUTO-DETECTED KEY CARD & CONFIRMATION */}
        <AnimatePresence>
          {phase === "preview_confirm" && preview ? (
            <motion.div
              key={`preview-${preview.code}`}
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="rounded-2xl border border-purple-300/25 bg-[#120826]/85 p-4 sm:p-5"
            >
              {/* Detected Header Badges */}
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
                    style={{
                      borderColor:
                        preview.kind === "gacha_key" &&
                        preview.keyType === "vnd"
                          ? "rgba(250, 204, 21, 0.55)"
                          : "rgba(192, 132, 252, 0.45)",
                      background:
                        preview.kind === "gacha_key" &&
                        preview.keyType === "vnd"
                          ? "rgba(245, 158, 11, 0.18)"
                          : "rgba(168, 85, 247, 0.2)",
                      color:
                        preview.kind === "gacha_key" &&
                        preview.keyType === "vnd"
                          ? "#FEF08A"
                          : "#F3E8FF",
                    }}
                  >
                    {preview.kind === "gacha_key" ? (
                      preview.keyType === "vnd" ? (
                        <span>💵 {preview.title}</span>
                      ) : (
                        <span>🎟️ {preview.title}</span>
                      )
                    ) : (
                      <span>🎁 {preview.title}</span>
                    )}
                  </span>

                  {preview.kind === "gacha_key" ? (
                    <span className="inline-flex items-center rounded-full border border-sky-300/30 bg-sky-500/15 px-2.5 py-1 text-[11.5px] font-semibold text-sky-200">
                      Hũ Bậc {preview.sourceTier} — {preview.tierLabel}
                    </span>
                  ) : null}

                  {preview.kind === "gacha_key" && preview.isTestMode ? (
                    <span className="inline-flex items-center rounded-full border border-amber-300/45 bg-amber-500/20 px-2.5 py-1 text-[11px] font-bold tracking-wide text-amber-200">
                      CHẾ ĐỘ TEST
                    </span>
                  ) : null}
                </div>

                {preview.kind === "gacha_key" ? (
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={
                      muted ? "Bật âm thanh vòng quay" : "Tắt âm thanh vòng quay"
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs text-purple-100 transition hover:bg-white/[0.12]"
                  >
                    {muted ? (
                      <>
                        <VolumeX size={13} strokeWidth={1.7} aria-hidden="true" />
                        <span>🔇</span>
                      </>
                    ) : (
                      <>
                        <Volume2 size={13} strokeWidth={1.7} aria-hidden="true" />
                        <span>🔊</span>
                      </>
                    )}
                  </button>
                ) : null}
              </div>

              {/* Monospace Code & Expiry / Note */}
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-purple-200/70">Mã đã kiểm tra:</span>
                  <code className="mapp-mono font-bold tracking-wider text-white">
                    {preview.code}
                  </code>
                </div>
                {preview.kind === "gacha_key" && preview.expiresAt ? (
                  <span className="text-[11.5px] text-purple-200/70">
                    HSD:{" "}
                    {new Date(preview.expiresAt).toLocaleDateString("vi-VN", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                    })}
                  </span>
                ) : preview.kind === "giftcode" ? (
                  <span className="text-[11.5px] text-purple-200/70">
                    Lượt còn lại:{" "}
                    <strong className="mapp-mono text-white">
                      {preview.maxUses === 0 || preview.remainingUses === null
                        ? "Không giới hạn"
                        : `${preview.remainingUses}/${preview.maxUses}`}
                    </strong>
                  </span>
                ) : null}
              </div>

              {preview.kind === "giftcode" && preview.note ? (
                <p className="mb-3 flex items-center gap-1.5 text-xs text-purple-100/85">
                  <FileText
                    size={13}
                    strokeWidth={1.6}
                    className="text-purple-300"
                    aria-hidden="true"
                  />
                  <span>Ghi chú: {stripEmoji(preview.note)}</span>
                </p>
              ) : null}

              {/* Reward Pool Preview Grid */}
              <div className="mb-4">
                <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-purple-200/80">
                  {preview.kind === "gacha_key"
                    ? "Danh sách phần thưởng có thể trúng"
                    : "Phần thưởng bên trong két"}
                </span>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {preview.rewardPreviewList.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: item.isJackpot
                          ? "rgba(250, 204, 21, 0.42)"
                          : "rgba(255, 255, 255, 0.1)",
                        background: item.isJackpot
                          ? "linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(168, 85, 247, 0.12))"
                          : "rgba(255, 255, 255, 0.04)",
                      }}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{
                            backgroundColor: item.color,
                            boxShadow: `0 0 8px ${item.color}`,
                          }}
                        />
                        <strong
                          className="mapp-mono truncate text-[13px]"
                          style={{
                            color: item.isJackpot ? "#FEF08A" : "#F8FAFC",
                          }}
                        >
                          {item.label}
                        </strong>
                        {item.isJackpot ? (
                          <Star
                            size={12}
                            className="shrink-0 fill-amber-300 text-amber-300"
                            aria-hidden="true"
                          />
                        ) : null}
                      </div>

                      {item.weightPercent !== null ? (
                        <span className="mapp-mono shrink-0 rounded-md bg-black/35 px-2 py-0.5 text-[11px] font-semibold text-purple-200">
                          {item.weightPercent}%
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-md bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                          100%
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {error ? (
                <p className="error mb-3 mt-0" role="alert">
                  {error}
                </p>
              ) : null}

              {/* Confirm & Change Code Buttons */}
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleConfirmRedeem}
                  className="mapp-btn flex-1 justify-center text-white"
                  style={{
                    minBlockSize: 50,
                    fontSize: 14.5,
                    fontWeight: 700,
                    background:
                      preview.kind === "gacha_key" && preview.keyType === "vnd"
                        ? "linear-gradient(135deg, #d97706 0%, #f59e0b 52%, #10b981 100%)"
                        : "linear-gradient(135deg, #7c3aed 0%, #a855f7 50%, #ec4899 100%)",
                    borderColor: "rgba(254, 240, 138, 0.38)",
                    boxShadow: "0 12px 28px rgba(139, 92, 246, 0.4)",
                  }}
                >
                  {preview.kind === "gacha_key" ? (
                    <span>
                      {busy
                        ? "Đang khởi động vòng quay..."
                        : "🎡 Xác Nhận Quay Nhân Phẩm (15s)"}
                    </span>
                  ) : (
                    <span>
                      {busy ? "Đang mở két..." : "🔓 Xác Nhận Mở Két"}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetToInput}
                  className="mapp-btn justify-center border border-white/15 bg-white/[0.06] px-4 text-purple-100 hover:bg-white/[0.12]"
                  style={{ minBlockSize: 50, fontSize: 13.5 }}
                >
                  <RotateCcw size={14} strokeWidth={1.7} aria-hidden="true" />
                  <span>Đổi mã khác</span>
                </button>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* STATE 4A: CELEBRATORY GACHA WHEEL RESULT REVEAL */}
        <AnimatePresence>
          {phase === "result" && spinData ? (
            <motion.div
              key={`gacha-result-${spinData.claimId}`}
              initial={
                prefersReduced ? false : { opacity: 0, y: 16, scale: 0.95 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              className="mt-2"
            >
              <HolographicFoilCard
                variant={
                  spinData.keyType === "vnd" || spinData.isJackpot
                    ? "royal-gold"
                    : "cosmic"
                }
                style={{
                  padding: 22,
                  background: "rgba(22, 10, 44, 0.88)",
                }}
              >
                <div className="grid gap-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/35 bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-200">
                      <CheckCircle2
                        size={13.5}
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                      <span>Hũ Bậc {spinData.sourceTier} — {spinData.tierLabel}</span>
                    </span>

                    <span className="mapp-mono rounded-lg border border-white/15 bg-black/35 px-2.5 py-1 text-[11.5px] text-purple-200">
                      Claim ID: <strong className="text-white">{spinData.claimId}</strong>
                    </span>
                  </div>

                  <div className="py-1">
                    <div className="text-xs font-medium uppercase tracking-wider text-purple-200/75">
                      Kết quả vòng quay nhân phẩm
                    </div>
                    <h2 className="m-0 mt-1 text-xl font-extrabold text-white sm:text-2xl">
                      {spinData.keyType === "vnd"
                        ? `💵 Chúc mừng bạn trúng ${spinData.prizeLabel}!`
                        : `🎉 Chúc mừng bạn trúng ${spinData.prizeLabel}!`}
                    </h2>
                    <div className="mt-1 text-xs text-purple-200/75">
                      Key đã quy đổi:{" "}
                      <code className="mapp-mono text-purple-100">
                        {spinData.code}
                      </code>
                    </div>
                  </div>

                  {spinData.isTestMode ? (
                    <div className="flex items-start gap-2.5 rounded-xl border border-amber-300/35 bg-amber-500/15 p-3 text-xs leading-relaxed text-amber-100">
                      <Gift
                        size={16}
                        strokeWidth={1.7}
                        className="mt-0.5 shrink-0 text-amber-300"
                        aria-hidden="true"
                      />
                      <span>
                        🧪 <strong>Chế độ Test Owner:</strong> Kết quả quay thử
                        nghiệm đã được ghi nhận kiểm thử — hệ thống tự động bỏ qua
                        ping trao giải thật trên Discord và không trừ kho VND.
                      </span>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 rounded-xl border border-emerald-300/35 bg-emerald-500/15 p-3 text-xs leading-relaxed text-emerald-100">
                      <Send
                        size={15}
                        strokeWidth={1.8}
                        className="mt-0.5 shrink-0 text-emerald-300"
                        aria-hidden="true"
                      />
                      <span>
                        📩 Hệ thống đã gửi thông báo tự động kèm số phần thưởng
                        đến <strong>Owner BOT &amp; Owner Server</strong> để trao
                        giải cho bạn!
                      </span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleResetToInput}
                    className="mapp-btn mt-1 w-full justify-center border border-white/20 bg-white/[0.08] text-white hover:bg-white/[0.14]"
                    style={{ minBlockSize: 46, fontSize: 14, fontWeight: 600 }}
                  >
                    <RotateCcw size={15} strokeWidth={1.7} aria-hidden="true" />
                    <span>Nhập mã khác</span>
                  </button>
                </div>
              </HolographicFoilCard>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* STATE 4B: REGULAR GIFTCODE RESULT REVEAL */}
        <AnimatePresence>
          {phase === "result" && giftReceipt ? (
            <motion.div
              key={`gift-result-${giftReceipt.code}`}
              initial={
                prefersReduced ? false : { opacity: 0, y: 14, scale: 0.96 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              className="mt-2"
            >
              <HolographicFoilCard
                variant={
                  giftReceipt.mooncoin >= 10_000 ? "royal-gold" : "cosmic"
                }
                style={{
                  padding: 20,
                  background: "rgba(22, 10, 44, 0.84)",
                }}
              >
                <div className="grid gap-3">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <TicketCheck
                      size={18}
                      strokeWidth={1.6}
                      aria-hidden="true"
                    />
                    <strong className="text-[15px] text-white">
                      Đã mở khóa mã{" "}
                      <code className="mapp-mono">{giftReceipt.code}</code>
                    </strong>
                  </div>

                  {giftReceipt.note ? (
                    <p className="m-0 flex items-center gap-1.5 text-xs text-purple-100/85">
                      <FileText
                        size={13}
                        strokeWidth={1.5}
                        className="text-purple-300"
                        aria-hidden="true"
                      />
                      <span>
                        Ghi chú: <strong>{stripEmoji(giftReceipt.note)}</strong>
                      </span>
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {giftReceipt.mooncoin > 0 ? (
                      <span
                        className="badge badge-good"
                        style={{ fontSize: 12, padding: "5px 10px" }}
                      >
                        <Coins size={12} strokeWidth={1.5} aria-hidden="true" />+
                        <span className="mapp-mono">
                          {giftReceipt.mooncoin.toLocaleString("vi-VN")}
                        </span>{" "}
                        MoonCoin
                      </span>
                    ) : null}
                    {giftReceipt.xp > 0 ? (
                      <span
                        className="badge badge-aurora"
                        style={{ fontSize: 12, padding: "5px 10px" }}
                      >
                        <Sparkles
                          size={12}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        +
                        <span className="mapp-mono">
                          {giftReceipt.xp.toLocaleString("vi-VN")}
                        </span>{" "}
                        EXP
                      </span>
                    ) : null}
                    {giftReceipt.snowflakes > 0 ? (
                      <span
                        className="badge badge-neutral"
                        style={{ fontSize: 12, padding: "5px 10px" }}
                      >
                        <Snowflake
                          size={12}
                          strokeWidth={1.5}
                          aria-hidden="true"
                        />
                        +
                        <span className="mapp-mono">
                          {giftReceipt.snowflakes.toLocaleString("vi-VN")}
                        </span>{" "}
                        Bông tuyết
                      </span>
                    ) : null}
                  </div>

                  <div className="text-xs text-purple-200/75">
                    Lượt còn lại toàn server:{" "}
                    <strong className="mapp-mono text-white">
                      {giftReceipt.maxUses === 0 ||
                      giftReceipt.remainingUses === null
                        ? "Không giới hạn"
                        : `${giftReceipt.remainingUses.toLocaleString("vi-VN")} / ${giftReceipt.maxUses.toLocaleString("vi-VN")}`}
                    </strong>{" "}
                    · Số dư mới:{" "}
                    <strong className="mapp-mono text-white">
                      {stripEmoji(profile.formattedWallet)}
                    </strong>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetToInput}
                    className="mapp-btn mt-1 w-full justify-center border border-white/20 bg-white/[0.08] text-white hover:bg-white/[0.14]"
                    style={{ minBlockSize: 44, fontSize: 13.5, fontWeight: 600 }}
                  >
                    <RotateCcw size={14} strokeWidth={1.7} aria-hidden="true" />
                    <span>Nhập mã khác</span>
                  </button>
                </div>
              </HolographicFoilCard>
            </motion.div>
          ) : null}
        </AnimatePresence>
        </div>
      </motion.section>
    </div>
  );
}
