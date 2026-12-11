import type { CSSProperties } from "react";

const SIZES = {
  sm: { w: 78, h: 48 },
  md: { w: 128, h: 80 },
  lg: { w: 172, h: 108 },
} as const;

export function UnoLogoEmblem({
  size = "md",
  watermark = false,
  className,
  style,
}: {
  size?: keyof typeof SIZES;
  watermark?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const { w, h } = SIZES[size];
  const uid = `uno-emblem-${size}-${watermark ? "wm" : "hero"}`;

  return (
    <svg
      viewBox="0 0 220 140"
      width={w}
      height={h}
      className={[
        "uno-logo-emblem",
        watermark ? "uno-logo-emblem--watermark" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-oval`} cx="45%" cy="38%" r="65%">
          <stop offset="0%" stopColor="#F43F22" />
          <stop offset="58%" stopColor="#D72600" />
          <stop offset="100%" stopColor="#8F1400" />
        </radialGradient>
        <linearGradient id={`${uid}-gold`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFF078" />
          <stop offset="55%" stopColor="#FFD400" />
          <stop offset="100%" stopColor="#E69B00" />
        </linearGradient>
      </defs>

      <g transform="rotate(-12 110 70)">
        <ellipse cx="114" cy="76" rx="92" ry="52" fill="#0A0404" opacity="0.72" />
        <ellipse
          cx="110"
          cy="70"
          rx="92"
          ry="52"
          fill={`url(#${uid}-oval)`}
          stroke="#FFFFFF"
          strokeWidth="6.5"
        />
        <ellipse
          cx="110"
          cy="70"
          rx="84"
          ry="44"
          fill="none"
          stroke="#11131C"
          strokeOpacity="0.28"
          strokeWidth="2"
        />
      </g>

      <g
        transform="rotate(-8 110 70)"
        fontFamily="Arial Black, Impact, system-ui, sans-serif"
        fontWeight="900"
        fontStyle="italic"
        textAnchor="middle"
      >
        <text
          x="116"
          y="93"
          fontSize="64"
          letterSpacing="1.5"
          fill="#11131C"
          stroke="#11131C"
          strokeWidth="14"
          strokeLinejoin="round"
        >
          UNO
        </text>
        <text
          x="110"
          y="87"
          fontSize="64"
          letterSpacing="1.5"
          fill={`url(#${uid}-gold)`}
          stroke="#11131C"
          strokeWidth="9"
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          UNO
        </text>
      </g>
    </svg>
  );
}
