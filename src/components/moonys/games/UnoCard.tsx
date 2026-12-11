"use client";

import {
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { UnoCard as UnoCardModel, WildColor } from "@/src/lib/games/uno-engine";

export const UNO_HEX: Record<WildColor, string> = {
  red: "#D72600",
  yellow: "#ECD407",
  green: "#379711",
  blue: "#0956BF",
  wild: "#12131A",
};

export const UNO_GLOW_HEX: Record<WildColor, string> = {
  red: "#FF3B30",
  blue: "#0A84FF",
  green: "#30D158",
  yellow: "#FFD60A",
  wild: "#FFD400",
};

type Size = "xs" | "sm" | "md" | "lg";

const DIMENSIONS: Record<Size, { w: number; h: number }> = {
  xs: { w: 36, h: 56 },
  sm: { w: 54, h: 84 },
  md: { w: 74, h: 115 },
  lg: { w: 94, h: 146 },
};

export function getUnoCardAssetKey(card: UnoCardModel): string {
  return card.color === "wild" ? card.value : `${card.color}_${card.value}`;
}

function fallbackShortLabel(card: UnoCardModel): string {
  switch (card.value) {
    case "skip":
      return "SKIP";
    case "reverse":
      return "REV";
    case "draw2":
      return "+2";
    case "wild":
      return "WILD";
    case "wild_draw4":
      return "+4";
    default:
      return card.value;
  }
}

export function cardAriaLabel(card: UnoCardModel): string {
  const colorVi: Record<WildColor, string> = {
    red: "Đỏ",
    yellow: "Vàng",
    green: "Xanh Lá",
    blue: "Xanh Dương",
    wild: "Đổi Màu",
  };
  const valueVi: Record<string, string> = {
    skip: "Cấm Lượt",
    reverse: "Đảo Chiều",
    draw2: "+2",
    wild: "Đổi Màu",
    wild_draw4: "Đổi Màu +4",
  };
  const v = valueVi[card.value] ?? card.value;
  return card.color === "wild" ? `Lá ${v}` : `Lá ${v} màu ${colorVi[card.color]}`;
}

function UnoCardAsset({
  cardKey,
  width,
  height,
  fallbackColor,
  fallbackLabel,
}: {
  cardKey: string;
  width: number;
  height: number;
  fallbackColor: string;
  fallbackLabel: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        className="uno-card-fallback rounded-xl"
        style={{ background: fallbackColor }}
        aria-hidden="true"
      >
        <span className="uno-card-fallback-badge">{fallbackLabel}</span>
      </span>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/cards/uno/${cardKey}.png`}
      alt=""
      width={width}
      height={height}
      draggable={false}
      decoding="async"
      className="uno-card-img rounded-xl object-contain"
      onError={() => setFailed(true)}
    />
  );
}

export function UnoCardFace({
  card,
  size = "md",
  playable,
  dimmed,
  selected,
  onClick,
  style,
  className,
}: {
  card: UnoCardModel;
  size?: Size;
  playable?: boolean;
  dimmed?: boolean;
  selected?: boolean;
  onClick?: () => void;
  style?: CSSProperties;
  className?: string;
}) {
  const { w, h } = DIMENSIONS[size];
  const cardKey = getUnoCardAssetKey(card);
  const interactive = Boolean(onClick);

  const handleKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className={["uno-card", className].filter(Boolean).join(" ")}
      data-playable={playable ? "true" : undefined}
      data-dimmed={dimmed ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
      data-card-key={cardKey}
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      aria-label={cardAriaLabel(card)}
      aria-disabled={interactive && !playable ? true : undefined}
      onClick={onClick}
      onKeyDown={handleKey}
      style={{ width: w, height: h, ...style }}
    >
      <UnoCardAsset
        cardKey={cardKey}
        width={w}
        height={h}
        fallbackColor={UNO_HEX[card.color]}
        fallbackLabel={fallbackShortLabel(card)}
      />
    </div>
  );
}

export function UnoCardBack({
  size = "md",
  style,
  className,
}: {
  size?: Size;
  style?: CSSProperties;
  className?: string;
}) {
  const { w, h } = DIMENSIONS[size];
  return (
    <div
      className={["uno-card uno-card-back", className].filter(Boolean).join(" ")}
      data-card-key="back"
      role="img"
      aria-label="Mặt sau lá bài UNO"
      style={{ width: w, height: h, ...style }}
    >
      <UnoCardAsset
        cardKey="back"
        width={w}
        height={h}
        fallbackColor="#12131A"
        fallbackLabel="UNO"
      />
    </div>
  );
}
