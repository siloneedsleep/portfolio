"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Ban,
  Coins,
  FileText,
  Infinity as InfinityIcon,
  KeyRound,
  Lock,
  LockOpen,
  Snowflake,
  Sparkles,
  TicketCheck,
} from "lucide-react";
import React, { FormEvent, useEffect, useState } from "react";
import { stripEmoji } from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { DebtClearedDialog } from "@/components/moonys/debt-cleared-dialog";
import { AnimatedNumber } from "./animated-number";
import { HolographicFoilCard } from "./HolographicFoilCard";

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

const CONFETTI_PARTICLES = Array.from({ length: 24 }, (_, idx) => {
  const angle = (idx / 24) * Math.PI * 2;
  const dist = 70 + (idx % 4) * 32;
  const colors = ["#c084fc", "#facc15", "#38bdf8", "#f472b6", "#34d399"];
  return {
    id: idx,
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist - 30),
    rot: (idx % 2 === 0 ? 1 : -1) * (120 + idx * 14),
    color: colors[idx % colors.length],
  };
});

/**
 * GiftcodeVault — Interactive 3D Frosted Giftcode Vault for /moonys/redeem.
 * Preserves exact POST /moonys/api/redeem contract and DebtClearedDialog flow.
 */
export function GiftcodeVault({ initialProfile }: { initialProfile: LiveUserProfile }) {
  const prefersReduced = useReducedMotion();
  const [profile, setProfile] = useState<LiveUserProfile>(initialProfile);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [shakeCount, setShakeCount] = useState(0);
  const [receipt, setReceipt] = useState<ClaimReceipt | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  const [debtClearedOpen, setDebtClearedOpen] = useState(false);

  useEffect(() => {
    if (!showConfetti) return;
    const timer = window.setTimeout(() => setShowConfetti(false), 2200);
    return () => window.clearTimeout(timer);
  }, [showConfetti]);

  async function handleRedeem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;

    setSubmitting(true);
    setError("");
    setReceipt(null);

    try {
      const response = await fetch("/moonys/api/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        debt_cleared?: boolean;
        profile?: LiveUserProfile;
        result?: ClaimReceipt;
      };

      if (!response.ok || !data.ok || !data.result) {
        setError(stripEmoji(data.error || "Mã Giftcode này không hợp lệ hoặc đã hết lượt."));
        setShakeCount((prev) => prev + 1);
        return;
      }

      setReceipt(data.result);
      setCode("");
      if (!prefersReduced) {
        setShowConfetti(true);
      }
      if (data.profile) {
        setProfile(data.profile);
      }
      if (data.debt_cleared) {
        setDebtClearedOpen(true);
      }
    } catch {
      setError("Chưa kết nối được máy chủ Moonys. Bạn thử lại nhé.");
      setShakeCount((prev) => prev + 1);
    } finally {
      setSubmitting(false);
    }
  }

  const isEconomyBanned = profile.botBan?.scope === "economy";
  const typingCharge = Math.min(1, code.trim().length / 10);
  const isUnlocked = Boolean(receipt);

  return (
    <div className="mx-auto max-w-[680px]">
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      <header className="mb-6">
        <span className="eyebrow">KÉT SẮT QUÀ TẶNG MOONYS</span>
        <h1 style={{ fontSize: 26, margin: "6px 0 8px" }}>Đổi Giftcode Moonys</h1>
        <p className="muted m-0">
          Dùng chung danh sách mã với lệnh <code>/redeem</code> trên Discord. Nếu ví đang âm, phần
          thưởng MoonCoin sẽ tự động cấn trừ trực tiếp vào số dư.
        </p>
      </header>

      <motion.section
        key={shakeCount}
        animate={
          shakeCount > 0 && !prefersReduced && error
            ? { x: [0, -8, 8, -6, 6, 0] }
            : { x: 0 }
        }
        transition={{ duration: 0.42, ease: "easeInOut" }}
        className="mapp-v2-glass-panel relative overflow-hidden p-6 sm:p-8"
        style={{
          borderColor: error
            ? "rgba(251, 113, 133, 0.58)"
            : isUnlocked
              ? "rgba(192, 132, 252, 0.55)"
              : undefined,
          boxShadow: error
            ? "0 0 28px rgba(244, 63, 94, 0.22), 0 24px 54px rgba(8, 3, 20, 0.6)"
            : undefined,
        }}
      >
        {/* Lightweight Short-Lived Confetti Burst (Auto-cleans after 2.2s) */}
        <AnimatePresence>
          {showConfetti ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-24 z-20"
            >
              {CONFETTI_PARTICLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, opacity: 1, scale: 0.6, rotate: 0 }}
                  animate={{
                    x: p.dx,
                    y: p.dy,
                    opacity: 0,
                    scale: 1,
                    rotate: p.rot,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1.65, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    position: "absolute",
                    width: 7,
                    height: 7,
                    borderRadius: 2,
                    background: p.color,
                  }}
                />
              ))}
            </div>
          ) : null}
        </AnimatePresence>

        {/* Top Balance Strip */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="metric-icon">
              <KeyRound size={16} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <span className="block text-[11.5px] text-purple-200/70">Số dư ví hiện tại</span>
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
              <span>Tự động trừ nợ khi nhập mã</span>
            </span>
          ) : (
            <span className="mapp-sync-pill">
              <span className="mapp-sync-dot" aria-hidden="true" />
              <span>Két sẵn sàng</span>
            </span>
          )}
        </div>

        {/* Animated Circular SVG Vault Lock Dial */}
        <div className="mb-6 flex flex-col items-center justify-center">
          <div className="relative grid h-28 w-28 place-items-center">
            <motion.svg
              width={112}
              height={112}
              viewBox="0 0 112 112"
              aria-hidden="true"
              animate={
                submitting && !prefersReduced
                  ? { rotate: 360 }
                  : { rotate: Math.round(typingCharge * 90) }
              }
              transition={
                submitting
                  ? { duration: 1.1, repeat: Infinity, ease: "linear" }
                  : { type: "spring", stiffness: 260, damping: 26 }
              }
              style={{
                filter: submitting
                  ? "drop-shadow(0 0 14px rgba(56, 189, 248, 0.72))"
                  : isUnlocked
                    ? "drop-shadow(0 0 14px rgba(192, 132, 252, 0.8))"
                    : `drop-shadow(0 0 ${Math.round(6 + typingCharge * 10)}px rgba(168, 85, 247, ${0.35 + typingCharge * 0.45}))`,
              }}
            >
              <defs>
                <linearGradient id="mny-vault-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor={submitting ? "#38bdf8" : "#c084fc"} />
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
              animate={{ scale: submitting ? [1, 1.08, 1] : 1 }}
              transition={submitting ? { duration: 0.7, repeat: Infinity } : { duration: 0.2 }}
              className="absolute grid h-14 w-14 place-items-center rounded-full border border-purple-300/30 bg-purple-500/20 text-purple-100"
            >
              {isUnlocked ? (
                <LockOpen size={22} strokeWidth={1.7} className="text-emerald-300" aria-hidden="true" />
              ) : (
                <Lock size={22} strokeWidth={1.7} className="text-purple-200" aria-hidden="true" />
              )}
            </motion.div>
          </div>
          <span className="mt-2 text-xs text-purple-200/75">
            {submitting
              ? "Đang giải mã khóa két..."
              : isUnlocked
                ? "Két đã mở khóa thành công"
                : "Nhập mã Giftcode để kích hoạt vòng khóa"}
          </span>
        </div>

        {/* Code Input & Gradient Unlock Button */}
        <form className="form" style={{ marginTop: 0 }} onSubmit={handleRedeem}>
          <div>
            <label htmlFor="moonys-giftcode-input">Mã Giftcode</label>
            <input
              id="moonys-giftcode-input"
              name="giftcode"
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (error) setError("");
              }}
              placeholder="MOONYS2027"
              spellCheck={false}
              autoCapitalize="characters"
              autoCorrect="off"
              maxLength={32}
              required
              className="mapp-mono"
              style={{
                fontSize: 18,
                letterSpacing: "0.14em",
                fontWeight: 700,
                textAlign: "center",
                minBlockSize: 54,
                background: "rgba(14, 7, 30, 0.76)",
                borderColor: error
                  ? "rgba(251, 113, 133, 0.55)"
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
            disabled={submitting || code.trim().length < 3 || isEconomyBanned}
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
                <KeyRound size={16} strokeWidth={1.7} aria-hidden="true" />
                <span>{submitting ? "Đang mở khóa két..." : "Mở Khóa Két"}</span>
              </>
            )}
          </button>
        </form>

        {/* Holographic Foil Reward Reveal Card */}
        <AnimatePresence>
          {receipt ? (
            <motion.div
              key={receipt.code}
              initial={prefersReduced ? false : { opacity: 0, y: 14, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.36, ease: [0.16, 1, 0.3, 1] }}
              role="status"
              className="mt-6"
            >
              <HolographicFoilCard
                variant={receipt.mooncoin >= 10000 ? "royal-gold" : "cosmic"}
                style={{
                  padding: 20,
                  background: "rgba(22, 10, 44, 0.84)",
                }}
              >
                <div className="grid gap-3">
                  <div className="flex items-center gap-2 text-emerald-300">
                    <TicketCheck size={18} strokeWidth={1.6} aria-hidden="true" />
                    <strong className="text-[15px] text-white">
                      Đã mở khóa mã <code className="mapp-mono">{receipt.code}</code>
                    </strong>
                  </div>

                  {receipt.note ? (
                    <p className="m-0 flex items-center gap-1.5 text-xs text-purple-100/85">
                      <FileText size={13} strokeWidth={1.5} className="text-purple-300" aria-hidden="true" />
                      <span>
                        Ghi chú: <strong>{stripEmoji(receipt.note)}</strong>
                      </span>
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {receipt.mooncoin > 0 ? (
                      <span className="badge badge-good" style={{ fontSize: 12, padding: "5px 10px" }}>
                        <Coins size={12} strokeWidth={1.5} aria-hidden="true" />+
                        <span className="mapp-mono">{receipt.mooncoin.toLocaleString("vi-VN")}</span>{" "}
                        MoonCoin
                      </span>
                    ) : null}
                    {receipt.xp > 0 ? (
                      <span className="badge badge-aurora" style={{ fontSize: 12, padding: "5px 10px" }}>
                        <Sparkles size={12} strokeWidth={1.5} aria-hidden="true" />+
                        <span className="mapp-mono">{receipt.xp.toLocaleString("vi-VN")}</span> EXP
                      </span>
                    ) : null}
                    {receipt.snowflakes > 0 ? (
                      <span className="badge badge-neutral" style={{ fontSize: 12, padding: "5px 10px" }}>
                        <Snowflake size={12} strokeWidth={1.5} aria-hidden="true" />+
                        <span className="mapp-mono">{receipt.snowflakes.toLocaleString("vi-VN")}</span>{" "}
                        Bông tuyết
                      </span>
                    ) : null}
                  </div>

                  <div className="text-xs text-purple-200/75">
                    Lượt còn lại toàn server:{" "}
                    <strong className="mapp-mono text-white">
                      {receipt.maxUses === 0 || receipt.remainingUses === null
                        ? "Không giới hạn"
                        : `${receipt.remainingUses.toLocaleString("vi-VN")} / ${receipt.maxUses.toLocaleString("vi-VN")}`}
                    </strong>{" "}
                    · Số dư mới:{" "}
                    <strong className="mapp-mono text-white">
                      {stripEmoji(profile.formattedWallet)}
                    </strong>
                  </div>
                </div>
              </HolographicFoilCard>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </motion.section>
    </div>
  );
}
