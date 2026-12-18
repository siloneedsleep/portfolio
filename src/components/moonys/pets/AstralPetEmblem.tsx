"use client";

import { motion, useReducedMotion } from "framer-motion";
import React from "react";
import {
  ASTRAL_PET_BY_ID,
  type AstralPetId,
  getEvolutionStageForLevel,
} from "@/src/lib/astral-pets-catalog";

export interface AstralPetEmblemProps {
  petId: AstralPetId;
  level?: number;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  locked?: boolean;
  silhouetteOnly?: boolean;
  className?: string;
}

const SIZE_PX: Record<NonNullable<AstralPetEmblemProps["size"]>, number> = {
  xs: 22,
  sm: 40,
  md: 64,
  lg: 96,
  xl: 124,
};

function renderSpeciesGlyph(
  petId: AstralPetId,
  primary: string,
  secondary: string,
  gradId: string,
) {
  switch (petId) {
    case "star_rabbit":
      return (
        <g>
          <path
            d="M36 44 C31 24 34 14 40 16 C44 17 44 30 44 41 Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M64 44 C69 24 66 14 60 16 C56 17 56 30 56 41 Z"
            fill={`url(#${gradId})`}
          />
          <circle cx="50" cy="57" r="19" fill={`url(#${gradId})`} />
          <circle cx="43" cy="54" r="2.3" fill="#090A10" />
          <circle cx="57" cy="54" r="2.3" fill="#090A10" />
          <path
            d="M47 61 L50 64 L53 61"
            fill="none"
            stroke="#090A10"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M50 32 L52 36 L56 38 L52 40 L50 44 L48 40 L44 38 L48 36 Z"
            fill="#FFFFFF"
            opacity="0.9"
          />
        </g>
      );
    case "lunar_moth":
      return (
        <g>
          <path
            d="M50 46 C33 25 14 28 18 48 C21 62 38 61 50 53 Z"
            fill={`url(#${gradId})`}
            opacity="0.92"
          />
          <path
            d="M50 46 C67 25 86 28 82 48 C79 62 62 61 50 53 Z"
            fill={`url(#${gradId})`}
            opacity="0.92"
          />
          <path
            d="M49 53 C38 60 28 73 36 79 C43 83 48 72 50 62 Z"
            fill={secondary}
            opacity="0.78"
          />
          <path
            d="M51 53 C62 60 72 73 64 79 C57 83 52 72 50 62 Z"
            fill={secondary}
            opacity="0.78"
          />
          <rect x="47.5" y="37" width="5" height="31" rx="2.5" fill="#FFFFFF" />
          <path
            d="M48 37 Q42 26 37 25 M52 37 Q58 26 63 25"
            fill="none"
            stroke={primary}
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="31" cy="45" r="3.2" fill="#FFFFFF" opacity="0.85" />
          <circle cx="69" cy="45" r="3.2" fill="#FFFFFF" opacity="0.85" />
        </g>
      );
    case "cloud_slime":
      return (
        <g>
          <path
            d="M24 64 C24 44 35 31 50 31 C65 31 76 44 76 64 C76 74 66 78 50 78 C34 78 24 74 24 64 Z"
            fill={`url(#${gradId})`}
          />
          <ellipse
            cx="42"
            cy="43"
            rx="8"
            ry="4"
            fill="#FFFFFF"
            opacity="0.45"
            transform="rotate(-18 42 43)"
          />
          <circle cx="42" cy="58" r="2.8" fill="#090A10" />
          <circle cx="58" cy="58" r="2.8" fill="#090A10" />
          <path
            d="M45 65 Q50 69 55 65"
            fill="none"
            stroke="#090A10"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <circle cx="50" cy="22" r="3.5" fill="#FFFFFF" opacity="0.85" />
        </g>
      );
    case "moon_fox":
      return (
        <g>
          <path
            d="M26 24 L40 42 L24 52 Z"
            fill={secondary}
            opacity="0.9"
          />
          <path
            d="M74 24 L60 42 L76 52 Z"
            fill={secondary}
            opacity="0.9"
          />
          <path
            d="M24 46 L50 34 L76 46 L50 79 Z"
            fill={`url(#${gradId})`}
          />
          <path d="M37 52 L50 79 L63 52 L50 58 Z" fill="#FFFFFF" opacity="0.88" />
          <circle cx="41" cy="51" r="2.3" fill="#090A10" />
          <circle cx="59" cy="51" r="2.3" fill="#090A10" />
          <circle cx="50" cy="43" r="3" fill="#FFFFFF" />
        </g>
      );
    case "astral_owl":
      return (
        <g>
          <path
            d="M30 32 L40 39 L60 39 L70 32 L73 58 C73 72 63 80 50 80 C37 80 27 72 27 58 Z"
            fill={`url(#${gradId})`}
          />
          <circle cx="40" cy="50" r="8.5" fill="#0B1020" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="60" cy="50" r="8.5" fill="#0B1020" stroke="#FFFFFF" strokeWidth="2" />
          <circle cx="40" cy="50" r="3.2" fill={primary} />
          <circle cx="60" cy="50" r="3.2" fill={primary} />
          <path d="M47 56 L53 56 L50 63 Z" fill="#FDE047" />
        </g>
      );
    case "nebula_cat":
      return (
        <g>
          <path
            d="M28 26 L42 38 L27 48 Z M72 26 L58 38 L73 48 Z"
            fill={`url(#${gradId})`}
          />
          <circle cx="50" cy="54" r="21" fill={`url(#${gradId})`} />
          <path
            d="M46 42 A5 5 0 1 0 54 42 A3.8 3.8 0 1 1 46 42 Z"
            fill="#FEF08A"
          />
          <ellipse cx="42" cy="54" rx="2.3" ry="3.4" fill="#090A10" />
          <ellipse cx="58" cy="54" rx="2.3" ry="3.4" fill="#090A10" />
          <path
            d="M22 55 L34 57 M22 61 L34 60 M78 55 L66 57 M78 61 L66 60"
            stroke="#FFFFFF"
            strokeOpacity="0.75"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      );
    case "frost_bear":
      return (
        <g>
          <circle cx="31" cy="33" r="8.5" fill={secondary} />
          <circle cx="69" cy="33" r="8.5" fill={secondary} />
          <rect x="26" y="31" width="48" height="46" rx="22" fill={`url(#${gradId})`} />
          <ellipse cx="50" cy="61" rx="11" ry="8.5" fill="#FFFFFF" opacity="0.9" />
          <circle cx="40" cy="49" r="2.6" fill="#090A10" />
          <circle cx="60" cy="49" r="2.6" fill="#090A10" />
          <path d="M46 58 L54 58 L50 63 Z" fill="#0F172A" />
          <path
            d="M50 20 L52 26 L58 28 L52 30 L50 36 L48 30 L42 28 L48 26 Z"
            fill="#E0F2FE"
          />
        </g>
      );
    case "eclipse_wolf":
      return (
        <g>
          <circle
            cx="50"
            cy="49"
            r="25"
            fill="none"
            stroke={secondary}
            strokeWidth="2.4"
            strokeOpacity="0.55"
          />
          <path
            d="M28 24 L42 40 L50 35 L58 40 L72 24 L74 54 L50 80 L26 54 Z"
            fill={`url(#${gradId})`}
          />
          <path d="M38 49 L46 52 L40 55 Z" fill="#FFFFFF" />
          <path d="M62 49 L54 52 L60 55 Z" fill="#FFFFFF" />
          <path d="M46 67 L54 67 L50 73 Z" fill="#090A10" />
        </g>
      );
    case "galaxy_dragon":
      return (
        <g>
          <path
            d="M24 27 L39 36 L34 20 L47 33 L53 33 L66 20 L61 36 L76 27 L67 45 L73 58 L50 81 L27 58 L33 45 Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M40 49 L48 53 L41 56 Z M60 49 L52 53 L59 56 Z"
            fill="#FEF08A"
          />
          <path
            d="M50 37 L53 43 L50 49 L47 43 Z"
            fill="#FFFFFF"
            opacity="0.95"
          />
          <path
            d="M43 66 L50 73 L57 66"
            fill="none"
            stroke="#FEF08A"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
      );
    case "celestial_phoenix":
      return (
        <g>
          <path
            d="M50 20 L55 34 L79 26 L67 47 L82 57 L60 62 L50 82 L40 62 L18 57 L33 47 L21 26 L45 34 Z"
            fill={`url(#${gradId})`}
          />
          <path
            d="M50 31 L56 47 L50 68 L44 47 Z"
            fill="#FEF9C3"
            opacity="0.92"
          />
          <circle cx="50" cy="46" r="3.5" fill="#F97316" />
        </g>
      );
  }
}

export function AstralPetEmblem({
  petId,
  level = 1,
  size = "md",
  locked = false,
  silhouetteOnly = false,
  className = "",
}: AstralPetEmblemProps) {
  const prefersReduced = useReducedMotion();
  const pet = ASTRAL_PET_BY_ID[petId];
  const stage = getEvolutionStageForLevel(level);
  const px = SIZE_PX[size];
  const gradId = `astral-grad-${petId}-${size}-${stage.stageNumber}`;

  const isStage2Plus = !locked && !silhouetteOnly && stage.stageNumber >= 2;
  const isStage3 = !locked && !silhouetteOnly && stage.stageNumber === 3;

  return (
    <div
      className={`relative inline-flex shrink-0 select-none items-center justify-center ${className}`}
      style={{ width: px, height: px }}
    >
      {!locked && !silhouetteOnly ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background: isStage3
              ? `radial-gradient(circle, ${pet.primaryHex}52 0%, ${pet.secondaryHex}28 52%, transparent 75%)`
              : isStage2Plus
                ? `radial-gradient(circle, ${pet.primaryHex}38 0%, transparent 72%)`
                : `radial-gradient(circle, ${pet.primaryHex}24 0%, transparent 68%)`,
            filter: size === "xs" ? "blur(2px)" : "blur(6px)",
          }}
        />
      ) : null}

      {isStage2Plus && size !== "xs" ? (
        <motion.svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-0 h-full w-full"
          animate={prefersReduced ? undefined : { rotate: 360 }}
          transition={
            prefersReduced
              ? undefined
              : { duration: isStage3 ? 18 : 26, repeat: Infinity, ease: "linear" }
          }
        >
          <circle
            cx="50"
            cy="50"
            r="46"
            fill="none"
            stroke={pet.primaryHex}
            strokeOpacity={isStage3 ? "0.55" : "0.35"}
            strokeWidth="1.4"
            strokeDasharray={isStage3 ? "6 4" : "4 7"}
          />
          <circle
            cx="50"
            cy="4"
            r={isStage3 ? "3" : "2.2"}
            fill={pet.secondaryHex}
          />
          {isStage3 ? (
            <>
              <circle
                cx="50"
                cy="50"
                r="41"
                fill="none"
                stroke={pet.secondaryHex}
                strokeOpacity="0.42"
                strokeWidth="1.1"
              />
              <circle cx="50" cy="96" r="2.6" fill="#FFFFFF" />
              <circle cx="4" cy="50" r="2.2" fill={pet.primaryHex} />
              <circle cx="96" cy="50" r="2.2" fill={pet.primaryHex} />
            </>
          ) : null}
        </motion.svg>
      ) : null}

      {pet.artworkUrl && !silhouetteOnly ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={pet.artworkUrl}
          alt={pet.name}
          width={Math.round(px * 0.82)}
          height={Math.round(px * 0.82)}
          className={`relative z-10 rounded-full object-contain ${
            locked ? "brightness-[0.25] grayscale opacity-55" : ""
          }`}
        />
      ) : (
        <svg
          viewBox="0 0 100 100"
          className="relative z-10 h-full w-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop
                offset="0%"
                stopColor={
                  silhouetteOnly
                    ? "#FFFFFF"
                    : locked
                      ? "#475569"
                      : pet.primaryHex
                }
              />
              <stop
                offset="100%"
                stopColor={
                  silhouetteOnly
                    ? "#B8A9FF"
                    : locked
                      ? "#1E293B"
                      : pet.secondaryHex
                }
              />
            </linearGradient>
          </defs>

          <circle
            cx="50"
            cy="50"
            r="39"
            fill={
              silhouetteOnly
                ? "rgba(184, 169, 255, 0.18)"
                : locked
                  ? "rgba(15, 17, 26, 0.72)"
                  : "rgba(12, 14, 24, 0.66)"
            }
            stroke={
              silhouetteOnly
                ? "#FFFFFF"
                : locked
                  ? "rgba(148, 163, 184, 0.22)"
                  : pet.primaryHex
            }
            strokeOpacity={locked ? "0.4" : isStage3 ? "0.85" : "0.5"}
            strokeWidth={isStage3 ? "2.2" : "1.5"}
          />

          {isStage3 && size !== "xs" ? (
            <path
              d="M42 13 L46 7 L50 12 L54 7 L58 13"
              fill="none"
              stroke="#FDE047"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}

          <g
            style={
              silhouetteOnly
                ? { filter: "brightness(2.5) contrast(2)" }
                : locked
                  ? { opacity: 0.34, filter: "grayscale(1)" }
                  : undefined
            }
          >
            {renderSpeciesGlyph(
              petId,
              pet.primaryHex,
              pet.secondaryHex,
              gradId,
            )}
          </g>
        </svg>
      )}
    </div>
  );
}
