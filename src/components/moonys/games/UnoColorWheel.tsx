"use client";

import { Palette, X } from "lucide-react";
import type { CardColor } from "@/src/lib/games/uno-engine";

const QUADRANTS: ReadonlyArray<{
  color: CardColor;
  label: string;
  cornerClass: string;
}> = [
  { color: "red", label: "ĐỎ", cornerClass: "is-red" },
  { color: "blue", label: "XANH", cornerClass: "is-blue" },
  { color: "yellow", label: "VÀNG", cornerClass: "is-yellow" },
  { color: "green", label: "LÁ", cornerClass: "is-green" },
];

export function UnoColorWheel({
  onPick,
  onCancel,
}: {
  onPick: (color: CardColor) => void;
  onCancel?: () => void;
}) {
  return (
    <div
      className="uno-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="uno-wheel-title"
    >
      <div className="uno-wheel-dialog">
        <div className="uno-wheel-head">
          <h2 id="uno-wheel-title">
            <Palette size={18} strokeWidth={1.5} aria-hidden="true" style={{ color: "#FFD400" }} />
            <span>Chọn màu tiếp theo</span>
          </h2>
          {onCancel ? (
            <button
              type="button"
              className="uno-icon-btn"
              onClick={onCancel}
              aria-label="Hủy chọn màu"
            >
              <X size={15} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="uno-wheel-frame" role="group" aria-label="Bánh xe chọn màu UNO">
          <div className="uno-wheel-grid">
            {QUADRANTS.map((q) => (
              <button
                key={q.color}
                type="button"
                className={`uno-wheel-slice ${q.cornerClass}`}
                onClick={() => onPick(q.color)}
                aria-label={`Chọn màu ${q.label}`}
              >
                <span>{q.label}</span>
              </button>
            ))}
          </div>
          <div className="uno-wheel-hub" aria-hidden="true">
            <span>UNO</span>
          </div>
        </div>

        <p className="uno-wheel-hint">Chạm vào một góc màu để tiếp tục lượt đánh</p>
      </div>
    </div>
  );
}
