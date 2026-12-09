"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Coins, Gift, KeyRound, Snowflake, Sparkles, TicketCheck } from "lucide-react";
import { FormEvent, useState } from "react";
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
        setError(data.error || "Không thể nhập mã giftcode này.");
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
      setError("Không thể kết nối máy chủ Moonys. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  }

  const isEconomyBanned = profile.botBan?.scope === "economy";

  return (
    <div style={{ maxWidth: 740, marginInline: "auto" }}>
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      <header style={{ marginBottom: 22 }}>
        <span className="eyebrow">MOONYS REWARD VAULT</span>
        <h1 style={{ fontSize: 28, margin: "6px 0 8px" }}>
          🎁 Kho <span className="mapp-text-gradient">Giftcode</span> Ánh Trăng
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          Đồng bộ 100% kho mã thưởng với lệnh <code>/redeem</code> và{" "}
          <code>/admin addcode</code> trên Discord. Nếu tài khoản đang nợ âm, phần thưởng MoonCoin
          sẽ tự động khấu trừ thẳng vào khoản nợ.
        </p>
      </header>

      <SpotlightGlassCard beam beamDuration={10} variant="flagship" style={{ padding: 28 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            paddingBottom: 18,
            marginBottom: 20,
            borderBottom: "1px solid rgba(165, 180, 252, 0.18)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span className="metric-icon">
              <KeyRound size={17} aria-hidden="true" />
            </span>
            <div>
              <span style={{ fontSize: 11.5, color: "#9AA5CE", display: "block" }}>
                Số dư ví đồng bộ hiện tại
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
                  <span className="mapp-mono">∞ Vô Cực</span>
                ) : (
                  <AnimatedNumber value={profile.wallet} suffix=" MoonCoin" />
                )}
              </strong>
            </div>
          </div>

          {profile.inDebt ? (
            <span className="badge badge-bad">🔴 Hỗ trợ trừ nợ tự động</span>
          ) : (
            <span className="mapp-sync-pill">
              <span className="mapp-sync-dot" aria-hidden="true" />
              Sẵn sàng nhận thưởng
            </span>
          )}
        </div>

        <form className="form" style={{ marginTop: 0 }} onSubmit={handleRedeem}>
          <div>
            <label htmlFor="moonys-giftcode-input">Nhập mã Giftcode sự kiện</label>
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
                fontSize: 18,
                letterSpacing: "0.1em",
                fontWeight: 700,
                textAlign: "center",
                minBlockSize: 56,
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
            style={{ minBlockSize: 52, fontSize: 15 }}
          >
            <Gift size={19} aria-hidden="true" />
            <span>
              {isEconomyBanned
                ? "🚫 Đang khóa nhập Giftcode (Ban Economy)"
                : submitting
                  ? "Đang mở két & trao thưởng..."
                  : "🎁 Nhận Quà Ngay"}
            </span>
          </button>
        </form>

        <AnimatePresence>
          {receipt ? (
            <motion.div
              key={receipt.code}
              initial={prefersReduced ? false : { opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0 }}
              role="status"
              style={{
                marginTop: 24,
                padding: 20,
                borderRadius: 18,
                background:
                  "linear-gradient(135deg, rgba(46, 204, 113, 0.16), rgba(56, 189, 248, 0.1))",
                border: "1px solid rgba(46, 204, 113, 0.44)",
                display: "grid",
                gap: 12,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 9, color: "#B7F7D0" }}>
                <TicketCheck size={20} aria-hidden="true" />
                <strong style={{ fontSize: 16 }}>
                  Mở khóa mã <code>{receipt.code}</code> thành công!
                </strong>
              </div>

              {receipt.note ? (
                <p style={{ margin: 0, fontSize: 13, color: "#E2FBE8" }}>
                  📝 Sự kiện: <strong>{receipt.note}</strong>
                </p>
              ) : null}

              <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                {receipt.mooncoin > 0 ? (
                  <span className="badge badge-good" style={{ fontSize: 12.5, padding: "7px 12px" }}>
                    <Coins size={13} aria-hidden="true" />+
                    <span className="mapp-mono">{receipt.mooncoin.toLocaleString("vi-VN")}</span>{" "}
                    MoonCoin
                  </span>
                ) : null}
                {receipt.xp > 0 ? (
                  <span className="badge badge-aurora" style={{ fontSize: 12.5, padding: "7px 12px" }}>
                    <Sparkles size={13} aria-hidden="true" />+
                    <span className="mapp-mono">{receipt.xp.toLocaleString("vi-VN")}</span> EXP
                  </span>
                ) : null}
                {receipt.snowflakes > 0 ? (
                  <span className="badge badge-aurora" style={{ fontSize: 12.5, padding: "7px 12px" }}>
                    <Snowflake size={13} aria-hidden="true" />+
                    <span className="mapp-mono">{receipt.snowflakes.toLocaleString("vi-VN")}</span>{" "}
                    Bông Tuyết
                  </span>
                ) : null}
              </div>

              <div style={{ fontSize: 12, color: "#C5F2D6" }}>
                Lượt còn lại toàn server:{" "}
                <strong className="mapp-mono">
                  {receipt.maxUses === 0 || receipt.remainingUses === null
                    ? "∞ Không giới hạn"
                    : `${receipt.remainingUses.toLocaleString("vi-VN")} / ${receipt.maxUses.toLocaleString("vi-VN")}`}
                </strong>{" "}
                · Số dư mới: <strong className="mapp-mono">{profile.formattedWallet}</strong>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </SpotlightGlassCard>
    </div>
  );
}
