"use client";

import type { CSSProperties, KeyboardEvent } from "react";
import type { UnoCard as UnoCardModel, WildColor } from "@/src/lib/games/uno-engine";

export const UNO_HEX: Record<WildColor, string> = {
  red: "#E53935",
  yellow: "#FBC02D",
  green: "#43A047",
  blue: "#1E88E5",
  wild: "#11131C",
};

const QUADRANTS = ["#E53935", "#1E88E5", "#FBC02D", "#43A047"] as const;

type Size = "xs" | "sm" | "md" | "lg";

const DIMENSIONS: Record<Size, { w: number; h: number }> = {
  xs: { w: 34, h: 50 },
  sm: { w: 52, h: 78 },
  md: { w: 74, h: 110 },
  lg: { w: 96, h: 142 },
};

function cornerLabel(card: UnoCardModel): string {
  switch (card.value) {
    case "skip":
      return "⊘";
    case "reverse":
      return "⇄";
    case "draw2":
      return "+2";
    case "wild":
      return "W";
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

function MiniCards({ count, fill, wild }: { count: 2 | 4; fill: string; wild: boolean }) {
  const offsets = count === 2 ? [-7, 7] : [-15, -5, 5, 15];
  return (
    <g>
      {offsets.map((dx, i) => (
        <rect
          key={dx}
          x={50 + dx - 9}
          y={75 - 13 + (i % 2 === 0 ? -4 : 4)}
          width={18}
          height={26}
          rx={3}
          fill={wild ? QUADRANTS[i % 4] : fill}
          stroke="#fff"
          strokeWidth={2}
          transform={`rotate(${dx * 0.9} ${50 + dx} 75)`}
        />
      ))}
    </g>
  );
}

function CenterGlyph({ card, fill }: { card: UnoCardModel; fill: string }) {
  if (card.value === "skip") {
    return (
      <g stroke={fill} strokeWidth={7} fill="none">
        <circle cx={50} cy={75} r={17} />
        <line x1={38} y1={87} x2={62} y2={63} />
      </g>
    );
  }
  if (card.value === "reverse") {
    return (
      <g fill={fill} stroke="#fff" strokeWidth={1.5}>
        <path d="M34 70 L52 58 L52 65 L66 65 L66 75 L52 75 L52 82 Z" transform="rotate(-35 50 75)" />
        <path d="M66 80 L48 92 L48 85 L34 85 L34 75 L48 75 L48 68 Z" transform="rotate(-35 50 75)" />
      </g>
    );
  }
  if (card.value === "draw2") return <MiniCards count={2} fill={fill} wild={false} />;
  if (card.value === "wild_draw4") return <MiniCards count={4} fill={fill} wild />;
  if (card.value === "wild") {
    return (
      <g transform="rotate(28 50 75)">
        <clipPath id="uno-wild-oval">
          <ellipse cx={50} cy={75} rx={20} ry={30} />
        </clipPath>
        <g clipPath="url(#uno-wild-oval)">
          <rect x={30} y={45} width={20} height={30} fill={QUADRANTS[0]} />
          <rect x={50} y={45} width={20} height={30} fill={QUADRANTS[1]} />
          <rect x={30} y={75} width={20} height={30} fill={QUADRANTS[2]} />
          <rect x={50} y={75} width={20} height={30} fill={QUADRANTS[3]} />
        </g>
      </g>
    );
  }
  return (
    <text
      x={50}
      y={88}
      textAnchor="middle"
      fontSize={40}
      fontWeight={900}
      fontStyle="italic"
      fill={fill}
      stroke="#11131C"
      strokeWidth={1.4}
      paintOrder="stroke"
      style={{ fontFamily: "var(--font-be-vietnam), system-ui, sans-serif" }}
    >
      {card.value}
    </text>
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
  const bg = UNO_HEX[card.color];
  const ovalFill = card.color === "wild" ? "#11131C" : "#FFFFFF";
  const glyphFill = card.color === "wild" ? "#FFFFFF" : bg;
  const label = cornerLabel(card);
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
      role={interactive ? "button" : "img"}
      tabIndex={interactive ? 0 : undefined}
      aria-label={cardAriaLabel(card)}
      aria-disabled={interactive && !playable ? true : undefined}
      onClick={onClick}
      onKeyDown={handleKey}
      style={{ width: w, height: h, ...style }}
    >
      <svg viewBox="0 0 100 150" width={w} height={h} aria-hidden="true">
        <rect x={1} y={1} width={98} height={148} rx={11} fill="#FFFFFF" />
        <rect x={6} y={6} width={88} height={138} rx={8} fill={bg} />
        {card.color === "wild" && card.value === "wild_draw4" ? null : (
          <ellipse
            cx={50}
            cy={75}
            rx={33}
            ry={52}
            fill={ovalFill}
            transform="rotate(28 50 75)"
          />
        )}
        {card.color === "wild" && card.value === "wild_draw4" ? (
          <ellipse cx={50} cy={75} rx={33} ry={52} fill="#1C1F2E" transform="rotate(28 50 75)" />
        ) : null}
        <CenterGlyph card={card} fill={glyphFill} />
        <text
          x={14}
          y={26}
          textAnchor="middle"
          fontSize={label.length > 1 ? 15 : 19}
          fontWeight={900}
          fill="#FFFFFF"
          stroke="#11131C"
          strokeWidth={0.8}
          paintOrder="stroke"
        >
          {label}
        </text>
        <text
          x={86}
          y={136}
          textAnchor="middle"
          fontSize={label.length > 1 ? 15 : 19}
          fontWeight={900}
          fill="#FFFFFF"
          stroke="#11131C"
          strokeWidth={0.8}
          paintOrder="stroke"
          transform="rotate(180 86 130)"
        >
          {label}
        </text>
      </svg>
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
      role="img"
      aria-label="Mặt sau lá bài UNO"
      style={{ width: w, height: h, ...style }}
    >
      <svg viewBox="0 0 100 150" width={w} height={h} aria-hidden="true">
        <rect x={1} y={1} width={98} height={148} rx={11} fill="#FFFFFF" />
        <rect x={6} y={6} width={88} height={138} rx={8} fill="#11131C" />
        <ellipse cx={50} cy={75} rx={33} ry={52} fill="#E53935" transform="rotate(28 50 75)" />
        <text
          x={50}
          y={84}
          textAnchor="middle"
          fontSize={28}
          fontWeight={900}
          fontStyle="italic"
          fill="#FBC02D"
          stroke="#11131C"
          strokeWidth={2.4}
          paintOrder="stroke"
          transform="rotate(-18 50 75)"
        >
          UNO
        </text>
      </svg>
    </div>
  );
}
