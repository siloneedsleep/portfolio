"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  Ban,
  Coins,
  FileText,
  Gift,
  Infinity as InfinityIcon,
  KeyRound,
  Snowflake,
  Sparkles,
  TicketCheck,
} from "lucide-react";
import { FormEvent, useState } from "react";
import { stripEmoji } from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { SpotlightGlassCard } from "@/src/components/moonys/ui/spotlight-glass-card";
import { DebtClearedDialog } from "./debt-cleared-dialog";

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

export function RedeemHub({ initialProfile }: { initialProfile: LiveUserProfile }) {
  const prefersReduced = useReducedMotion();
  const [profile, setProfile] = useState<LiveUserProfile>(initialProfile);
  const [code, setCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<ClaimReceipt | null>(null);
  const [debtClearedOpen, setDebtClearedOpen] = useState(false);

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
        return;
      }

      setReceipt(data.result);
      setCode("");
      if (data.profile) {
        setProfile(data.profile);
      }
      if (data.debt_cleared) {
        setDebtClearedOpen(true);
      }
    } catch {
      setError("Chưa kết nối được máy chủ Moonys. Bạn thử lại nhé.");
    } finally {
      setSubmitting(false);
    }
  }

  const isEconomyBanned = profile.botBan?.scope === "economy";

  return (
    <div style={{ maxWidth: 680, marginInline: "auto" }}>
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      <header style={{ marginBottom: 24 }}>
        <span className="eyebrow">ĐỔI MÃ THƯỞNG SỰ KIỆN</span>
        <h1 style={{ fontSize: 26, margin: "6px 0 8px" }}>Đổi Giftcode Moonys</h1>
        <p className="muted" style={{ margin: 0 }}>
          Dùng chung danh sách mã với lệnh <code>/redeem</code> trên Discord. Nếu ví đang âm, phần
          thưởng MoonCoin sẽ tự động cấn trừ trực tiếp vào số dư.
        </p>
      </header>

      <SpotlightGlassCard beam variant="flagship" style={{ padding: 28 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            paddingBottom: 18,
            marginBottom: 20,
            borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="metric-icon">
              <KeyRound size={16} strokeWidth={1.5} aria-hidden="true" />
            </span>
            <div>
              <span style={{ fontSize: 11.5, color: "#8A8F98", display: "block" }}>
                Số dư ví hiện tại
              </span>
              <strong
                style={{
                  fontSize: 17,
                  color: profile.inDebt
                    ? "#FDA4AF"
                    : profile.infiniteBalance
                      ? "#E2C375"
                      : "#EDEDEF",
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
              <span>Sẵn sàng đổi mã</span>
            </span>
          )}
        </div>

        <form className="form" style={{ marginTop: 0 }} onSubmit={handleRedeem}>
          <div>
            <label htmlFor="moonys-giftcode-input">Mã Giftcode</label>
            <input
              id="moonys-giftcode-input"
              name="giftcode"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="MOONYS2027"
              spellCheck={false}
              autoCapitalize="characters"
              autoCorrect="off"
              maxLength={32}
              required
              className="mapp-mono"
              style={{
                fontSize: 17,
                letterSpacing: "0.12em",
                fontWeight: 600,
                textAlign: "center",
                minBlockSize: 52,
              }}
            />
          </div>

          {error ? (
            <p className="error" role="alert" style={{ margin: 0 }}>
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            className="mapp-btn mapp-cta-btn"
            disabled={submitting || code.trim().length < 3 || isEconomyBanned}
            style={{ minBlockSize: 48, fontSize: 14.5 }}
          >
            {isEconomyBanned ? (
              <>
                <Ban size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Đang khóa nhập mã (Ban Economy)</span>
              </>
            ) : (
              <>
                <Gift size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>{submitting ? "Đang kiểm tra mã..." : "Đổi mã nhận thưởng"}</span>
              </>
            )}
          </button>
        </form>

        <AnimatePresence>
          {receipt ? (
            <motion.div
              key={receipt.code}
              initial={prefersReduced ? false : { opacity: 0, y: 10, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              role="status"
              style={{
                marginTop: 22,
                padding: 18,
                borderRadius: 12,
                background: "#0C0E14",
                border: "1px solid rgba(52, 211, 153, 0.25)",
                borderTopColor: "rgba(52, 211, 153, 0.45)",
                display: "grid",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9, color: "#A7F3D0" }}>
                <TicketCheck size={18} strokeWidth={1.5} aria-hidden="true" />
                <strong style={{ fontSize: 15 }}>
                  Đã nhận thưởng từ mã <code>{receipt.code}</code>
                </strong>
              </div>

              {receipt.note ? (
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "#C4C7CE",
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  <FileText size={13} strokeWidth={1.5} aria-hidden="true" style={{ color: "#8A8F98" }} />
                  <span>Ghi chú: <strong>{stripEmoji(receipt.note)}</strong></span>
                </p>
              ) : null}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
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

              <div style={{ fontSize: 12, color: "#8A8F98" }}>
                Lượt còn lại toàn server:{" "}
                <strong className="mapp-mono" style={{ color: "#EDEDEF" }}>
                  {receipt.maxUses === 0 || receipt.remainingUses === null
                    ? "Không giới hạn"
                    : `${receipt.remainingUses.toLocaleString("vi-VN")} / ${receipt.maxUses.toLocaleString("vi-VN")}`}
                </strong>{" "}
                · Số dư mới:{" "}
                <strong className="mapp-mono" style={{ color: "#EDEDEF" }}>
                  {stripEmoji(profile.formattedWallet)}
                </strong>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </SpotlightGlassCard>
    </div>
  );
}
