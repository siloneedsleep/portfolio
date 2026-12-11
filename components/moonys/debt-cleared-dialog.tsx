"use client";

import { CheckCircle2, Coins } from "lucide-react";
import { useEffect, useId, useRef } from "react";

export function DebtClearedDialog({
  open,
  formattedBalance,
  onClose,
}: {
  open: boolean;
  formattedBalance: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = "";
      onClose();
    };
    dialog.addEventListener("close", handleClose);

    let cleanupFallback: (() => void) | undefined;
    if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
      const handleBackdropClick = (event: MouseEvent) => {
        if (event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        const inside =
          rect.top <= event.clientY &&
          event.clientY <= rect.top + rect.height &&
          rect.left <= event.clientX &&
          event.clientX <= rect.left + rect.width;
        if (!inside) dialog.close();
      };
      dialog.addEventListener("click", handleBackdropClick);
      cleanupFallback = () => dialog.removeEventListener("click", handleBackdropClick);
    }

    return () => {
      dialog.removeEventListener("close", handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      className="mapp-dialog"
      aria-labelledby={titleId}
      {...({ closedby: "any" } as Record<string, string>)}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            display: "grid",
            placeItems: "center",
            background: "rgba(52, 211, 153, 0.12)",
            border: "1px solid rgba(52, 211, 153, 0.25)",
            color: "#34D399",
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <CheckCircle2 size={22} strokeWidth={1.5} />
        </span>
        <div>
          <span className="eyebrow" style={{ color: "#34D399" }}>
            MỞ KHÓA TÀI KHOẢN
          </span>
          <h1 id={titleId} style={{ color: "#EDEDEF" }}>Đã tất toán xong khoản nợ</h1>
        </div>
      </div>

      <p className="muted" style={{ margin: 0 }}>
        Số dư MoonCoin của bạn đã về mức dương. Toàn bộ phòng cược, chuyển khoản và lệnh trên{" "}
        <strong>Moonys BOT</strong> cùng ứng dụng web đã mở lại bình thường.
      </p>

      <div
        style={{
          padding: "12px 15px",
          borderRadius: 12,
          background: "#0C0E14",
          border: "1px solid rgba(52, 211, 153, 0.22)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: 12.5, color: "#8A8F98" }}>Số dư hiện tại</span>
        <strong className="mapp-mono" style={{ color: "#A7F3D0", fontSize: 14.5, display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Coins size={14} strokeWidth={1.5} aria-hidden="true" />
          {formattedBalance}
        </strong>
      </div>

      <form method="dialog" style={{ display: "flex", justifyContent: "flex-end", margin: 0 }}>
        <button type="submit" value="ok" autoFocus className="mapp-btn mapp-cta-btn">
          Tiếp tục
        </button>
      </form>
    </dialog>
  );
}
