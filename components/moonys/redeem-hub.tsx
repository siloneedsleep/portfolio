"use client";

import { Coins, Gift, Snowflake, Sparkles, TicketCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { DebtClearedDialog } from "./debt-cleared-dialog";

type ClaimReceipt = {
  code: string;
  note: string | null;
  mooncoin: number;
  xp: number;
  snowflakes: number;
  levelUpCoins: number;
  remainingUses: number;
  maxUses: number;
};

export function RedeemHub({ initialProfile }: { initialProfile: LiveUserProfile }) {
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

  return (
    <div style={{ maxWidth: 720, marginInline: "auto" }}>
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      <header style={{ marginBottom: 20 }}>
        <span className="eyebrow">MOONYS REWARDS</span>
        <h1 style={{ fontSize: 28, margin: "6px 0 8px" }}>🎁 Nhập Giftcode</h1>
        <p className="muted" style={{ margin: 0 }}>
          Đồng bộ chung 100% kho mã thưởng với lệnh <code>/redeem</code> và{" "}
          <code>/admin addcode</code> trên Discord. Nếu ví đang âm nợ, phần thưởng MoonCoin sẽ tự
          động trừ thẳng vào khoản nợ của bạn.
        </p>
      </header>

      <section className="mapp-glass-card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 12,
            paddingBottom: 16,
            marginBottom: 18,
            borderBottom: "1px solid rgba(200, 182, 255, 0.12)",
          }}
        >
          <span style={{ fontSize: 13, color: "#b6b2ce" }}>Số dư ví hiện tại</span>
          <strong
            style={{
              fontSize: 16,
              color: profile.inDebt
                ? "#ff8f85"
                : profile.infiniteBalance
                  ? "#ffe074"
                  : "#e8dfff",
            }}
          >
            {profile.formattedWallet}
          </strong>
        </div>

        <form className="form" style={{ marginTop: 0 }} onSubmit={handleRedeem}>
          <div>
            <label htmlFor="moonys-giftcode-input">Mã Giftcode sự kiện</label>
            <input
              id="moonys-giftcode-input"
              name="giftcode"
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="Ví dụ: MOONYS2027"
              spellCheck={false}
              autoCapitalize="characters"
              autoCorrect="off"
              maxLength={32}
              required
              style={{
                fontFamily: "ui-monospace, monospace",
                fontSize: 16,
                letterSpacing: "0.06em",
                fontWeight: 700,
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
            className="mapp-btn mapp-btn-lav"
            disabled={submitting || code.trim().length < 3}
            style={{ height: 48, fontSize: 14 }}
          >
            <Gift size={18} aria-hidden="true" />
            <span>{submitting ? "Đang kiểm tra & trao thưởng..." : "Nhận thưởng Giftcode"}</span>
          </button>
        </form>

        {receipt ? (
          <div
            role="status"
            style={{
              marginTop: 22,
              padding: 18,
              borderRadius: 16,
              background: "rgba(46, 204, 113, 0.12)",
              border: "1px solid rgba(46, 204, 113, 0.36)",
              display: "grid",
              gap: 10,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#9ff2c1" }}>
              <TicketCheck size={19} aria-hidden="true" />
              <strong style={{ fontSize: 16 }}>
                Nhập mã <code>{receipt.code}</code> thành công!
              </strong>
            </div>

            {receipt.note ? (
              <p style={{ margin: 0, fontSize: 13, color: "#d9f7e5" }}>
                📝 Sự kiện: <strong>{receipt.note}</strong>
              </p>
            ) : null}

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
              {receipt.mooncoin > 0 ? (
                <span className="badge badge-good" style={{ fontSize: 12, padding: "6px 11px" }}>
                  <Coins size={13} aria-hidden="true" style={{ marginRight: 5 }} />+
                  {receipt.mooncoin.toLocaleString("vi-VN")} MoonCoin
                </span>
              ) : null}
              {receipt.xp > 0 ? (
                <span className="badge badge-good" style={{ fontSize: 12, padding: "6px 11px" }}>
                  <Sparkles size={13} aria-hidden="true" style={{ marginRight: 5 }} />+
                  {receipt.xp.toLocaleString("vi-VN")} EXP
                </span>
              ) : null}
              {receipt.snowflakes > 0 ? (
                <span className="badge badge-good" style={{ fontSize: 12, padding: "6px 11px" }}>
                  <Snowflake size={13} aria-hidden="true" style={{ marginRight: 5 }} />+
                  {receipt.snowflakes.toLocaleString("vi-VN")} Bông Tuyết
                </span>
              ) : null}
            </div>

            <div style={{ fontSize: 12, color: "#b6e6c9" }}>
              Số lượt còn lại toàn server: <strong>{receipt.remainingUses.toLocaleString("vi-VN")}</strong> /{" "}
              {receipt.maxUses.toLocaleString("vi-VN")} · Số dư mới:{" "}
              <strong>{profile.formattedWallet}</strong>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
