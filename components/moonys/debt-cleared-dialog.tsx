"use client";

import { PartyPopper, Sparkles } from "lucide-react";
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
            width: 46,
            height: 46,
            borderRadius: 14,
            display: "grid",
            placeItems: "center",
            background: "rgba(46, 204, 113, 0.18)",
            color: "#2ECC71",
            flexShrink: 0,
          }}
          aria-hidden="true"
        >
          <PartyPopper size={24} />
        </span>
        <div>
          <span className="eyebrow" style={{ color: "#2ECC71" }}>
            KHÔI PHỤC TÀI KHOẢN THÀNH CÔNG
          </span>
          <h1 id={titleId}>🎉 Chúc Mừng! Bạn Đã Được Xóa Nợ</h1>
        </div>
      </div>

      <p className="muted" style={{ margin: 0, color: "#dcd9ee" }}>
        Ví MoonCoin của bạn đã trở lại mức an toàn. Toàn bộ kèo cược MoonCoin, giao dịch và tính năng trên{" "}
        <strong>Moonys BOT</strong> & <strong>Moonys Mini App</strong> đã được mở khóa hoàn toàn!
      </p>

      <div
        style={{
          padding: "13px 16px",
          borderRadius: 13,
          background: "rgba(46, 204, 113, 0.11)",
          border: "1px solid rgba(46, 204, 113, 0.3)",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <span style={{ fontSize: 12, color: "#b6e8c8" }}>Số dư hiện tại</span>
        <strong style={{ color: "#9ff2c1", fontSize: 15, display: "inline-flex", alignItems: "center", gap: 6 }}>
          <Sparkles size={15} aria-hidden="true" />
          {formattedBalance}
        </strong>
      </div>

      <form method="dialog" style={{ display: "flex", justifyContent: "flex-end", margin: 0 }}>
        <button type="submit" value="ok" autoFocus className="mapp-btn mapp-btn-emerald">
          Tuyệt vời, tiếp tục thôi!
        </button>
      </form>
    </dialog>
  );
}
