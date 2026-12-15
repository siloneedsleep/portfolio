"use client";

import { Lock, Pin, Sparkles } from "lucide-react";
import React from "react";
import {
  type AlbumCardDefinition,
  type CardEmblemKind,
  RARITY_META,
} from "@/src/lib/album-catalog";
import { HolographicFoilCard } from "./HolographicFoilCard";

function VectorEmblemSvg({
  emblem,
  primaryHex,
  secondaryHex,
}: {
  emblem: CardEmblemKind;
  primaryHex: string;
  secondaryHex: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className="h-full w-full drop-shadow-[0_6px_16px_rgba(0,0,0,0.55)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={`emb-${emblem}-${primaryHex.slice(1)}`}
          x1="0%"
          y1="0%"
          x2="100%"
          y2="100%"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
          <stop offset="45%" stopColor={primaryHex} />
          <stop offset="100%" stopColor={secondaryHex} />
        </linearGradient>
      </defs>

      <circle
        cx="60"
        cy="60"
        r="48"
        fill="none"
        stroke={primaryHex}
        strokeOpacity="0.28"
        strokeWidth="1.4"
        strokeDasharray="4 5"
      />
      <circle
        cx="60"
        cy="60"
        r="36"
        fill={primaryHex}
        fillOpacity="0.14"
        stroke={primaryHex}
        strokeOpacity="0.35"
        strokeWidth="1"
      />

      {emblem === "moon" ? (
        <path
          d="M72 26 A34 34 0 1 0 92 80 A27 27 0 1 1 72 26 Z"
          fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
        />
      ) : emblem === "crown" ? (
        <path
          d="M24 82 L30 42 L48 60 L60 32 L72 60 L90 42 L96 82 Z M26 88 H94 V94 H26 Z"
          fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
        />
      ) : emblem === "snowflake" ? (
        <g
          stroke={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
          strokeWidth="4.2"
          strokeLinecap="round"
        >
          <line x1="60" y1="22" x2="60" y2="98" />
          <line x1="27" y1="41" x2="93" y2="79" />
          <line x1="93" y1="41" x2="27" y2="79" />
          <circle cx="60" cy="60" r="9" fill="#0E0720" />
        </g>
      ) : emblem === "crystal" ? (
        <polygon
          points="60,20 88,48 76,96 44,96 32,48"
          fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
          stroke="#FFFFFF"
          strokeOpacity="0.55"
          strokeWidth="1.5"
        />
      ) : emblem === "fox" ? (
        <path
          d="M32 30 L48 52 L72 52 L88 30 L84 74 L60 94 L36 74 Z"
          fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
        />
      ) : emblem === "dragon" ? (
        <path
          d="M34 84 C28 56, 48 28, 76 30 C62 42, 66 56, 86 58 C72 72, 56 92, 34 84 Z"
          fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
        />
      ) : emblem === "lantern" ? (
        <g fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}>
          <rect x="46" y="26" width="28" height="7" rx="3" />
          <rect x="38" y="36" width="44" height="48" rx="14" />
          <rect x="46" y="87" width="28" height="7" rx="3" />
        </g>
      ) : (
        <polygon
          points="60,20 70,47 98,48 75,66 83,94 60,78 37,94 45,66 22,48 50,47"
          fill={`url(#emb-${emblem}-${primaryHex.slice(1)})`}
        />
      )}
    </svg>
  );
}

export function AlbumCardArtwork({
  card,
  quantity = 1,
  locked = false,
  isPinned = false,
  isNew = false,
  compact = false,
  onTogglePin,
  onSelect,
}: {
  card: AlbumCardDefinition;
  quantity?: number;
  locked?: boolean;
  isPinned?: boolean;
  isNew?: boolean;
  compact?: boolean;
  onTogglePin?: () => void;
  onSelect?: () => void;
}) {
  const rarity = RARITY_META[card.rarity];
  const isLegendary = card.rarity === "legendary";
  const isEpic = card.rarity === "epic";

  const innerBody = (
    <div
      onClick={onSelect}
      className={`group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl border transition ${
        onSelect ? "cursor-pointer" : ""
      } ${compact ? "p-3" : "p-3.5 sm:p-4"}`}
      style={{
        borderColor: locked
          ? "rgba(148, 163, 184, 0.16)"
          : isLegendary
            ? "rgba(250, 204, 21, 0.72)"
            : isEpic
              ? "rgba(192, 132, 252, 0.55)"
              : card.rarity === "rare"
                ? "rgba(56, 189, 248, 0.45)"
                : "rgba(148, 163, 184, 0.30)",
        background: locked
          ? "rgba(11, 7, 24, 0.72)"
          : `radial-gradient(circle at 50% 24%, ${card.primaryHex}2A 0%, rgba(15, 8, 34, 0.92) 70%)`,
        boxShadow:
          !locked && isLegendary
            ? "0 0 26px rgba(250, 204, 21, 0.24)"
            : !locked && card.rarity === "rare"
              ? "0 0 18px rgba(56, 189, 248, 0.16)"
              : undefined,
      }}
    >
      {/* Animated Prismatic Shimmer for Legendary */}
      {!locked && isLegendary ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-35 mix-blend-screen"
          style={{
            background:
              "linear-gradient(125deg, transparent 20%, rgba(254, 240, 138, 0.48) 48%, rgba(244, 114, 182, 0.35) 55%, transparent 78%)",
          }}
        />
      ) : null}

      {/* Top Row: Serial + Rarity / Quantity */}
      <div className="relative z-10 flex items-center justify-between gap-1.5">
        <span className="mapp-mono text-[10.5px] font-bold text-purple-200/65">
          #{String(card.number).padStart(2, "0")}
        </span>

        <div className="flex items-center gap-1">
          {isNew && !locked ? (
            <span className="rounded-full bg-emerald-500/25 px-1.5 py-0.5 text-[9.5px] font-extrabold text-emerald-200">
              MỚI
            </span>
          ) : null}
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-bold"
            style={{
              background: locked
                ? "rgba(255,255,255,0.06)"
                : rarity.badgeBgRgba,
              color: locked ? "#94A3B8" : rarity.textHex,
            }}
          >
            {rarity.label}
          </span>
          {!locked && quantity > 1 ? (
            <span className="mapp-mono rounded-full border border-white/15 bg-black/45 px-1.5 py-0.5 text-[10px] font-bold text-white">
              ×{quantity}
            </span>
          ) : null}
        </div>
      </div>

      {/* Center Vector Art Emblem */}
      <div
        className={`relative z-10 mx-auto my-2 flex items-center justify-center ${
          compact ? "h-20 w-20" : "h-24 w-24 sm:h-28 sm:w-28"
        }`}
      >
        {locked ? (
          <div className="grid h-16 w-16 place-items-center rounded-full border border-white/10 bg-white/[0.03] text-purple-200/35">
            <Lock size={22} strokeWidth={1.6} />
          </div>
        ) : (
          <VectorEmblemSvg
            emblem={card.emblem}
            primaryHex={card.primaryHex}
            secondaryHex={card.secondaryHex}
          />
        )}
      </div>

      {/* Title, Lore & Pin Footer */}
      <div className="relative z-10">
        <h3
          className={`m-0 truncate font-bold ${
            compact ? "text-xs" : "text-sm"
          }`}
          style={{ color: locked ? "rgba(203, 213, 225, 0.45)" : "#FFFFFF" }}
        >
          {locked ? "Chưa thu thập" : card.name}
        </h3>

        {!compact ? (
          <p className="m-0 mt-1 line-clamp-2 min-h-[30px] text-[11px] leading-snug text-purple-200/70">
            {locked
              ? "Mở Gói Thẻ Bài hoặc Ghép 3 lá trùng để khai mở lá bài bí ẩn này."
              : card.lore}
          </p>
        ) : null}

        <div className="mt-2 flex items-center justify-between border-t border-white/10 pt-2 text-[10.5px]">
          <span className="mapp-mono inline-flex items-center gap-1 text-purple-200/70">
            <Sparkles size={10.5} style={{ color: rarity.borderHex }} />
            <span>{locked ? "???" : `${card.powerScore} PWR`}</span>
          </span>

          {!locked && onTogglePin ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin();
              }}
              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold transition ${
                isPinned
                  ? "border-amber-300/60 bg-amber-500/25 text-amber-200"
                  : "border-white/15 bg-white/[0.06] text-purple-100 hover:bg-white/[0.14]"
              }`}
            >
              <Pin size={10} />
              <span>{isPinned ? "Đã ghim" : "Ghim Hồ sơ"}</span>
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (!locked && (isLegendary || isEpic)) {
    return (
      <HolographicFoilCard
        variant={isLegendary ? "royal-gold" : "cosmic"}
        className="h-full rounded-2xl"
      >
        {innerBody}
      </HolographicFoilCard>
    );
  }

  return innerBody;
}
