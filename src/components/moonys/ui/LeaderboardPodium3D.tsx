"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Crown } from "lucide-react";
import Link from "next/link";
import React from "react";
import { RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { PublicEquippedPetBadge } from "@/src/lib/astral-pets-catalog";
import type { MoonysRole, RoleBadgeTone } from "@/src/lib/moonys-db";
import { AstralPetEmblem } from "@/src/components/moonys/pets/AstralPetEmblem";

export interface PodiumEntry {
  key: string;
  rank: number;
  title: string;
  href?: string;
  avatarUrl: string;
  avatar2Url?: string;
  subtitle: string;
  metricNode: React.ReactNode;
  isRoyalGold?: boolean;
  vipBadge?: string;
  roleBadge?: {
    tier: MoonysRole;
    label: string;
    tone: RoleBadgeTone;
  } | null;
  equippedPet?: PublicEquippedPetBadge | null;
}

/**
 * LeaderboardPodium3D — 3-Tier Elevated Frosted Glass Podium (#2 Left · #1 Center Tallest · #3 Right)
 * with staggered spring rise-up animations and zero horizontal overflow on mobile.
 */
export function LeaderboardPodium3D({
  entries,
  tabKey,
}: {
  entries: PodiumEntry[];
  tabKey: string;
}) {
  const prefersReduced = useReducedMotion();
  if (entries.length === 0) return null;

  const ordered =
    entries.length === 3 ? [entries[1], entries[0], entries[2]] : entries;

  return (
    <section
      aria-label="Top 3 Bảng Xếp Hạng"
      className="mb-6 grid grid-cols-3 items-end gap-2 sm:gap-4"
    >
      {ordered.map((entry, idx) => {
        const isFirst = entry.rank === 1;
        const isSecond = entry.rank === 2;

        const pedestalHeight = isFirst ? 86 : isSecond ? 62 : 48;
        const avatarSize = isFirst ? 60 : 46;

        const pedestalBg = isFirst
          ? "linear-gradient(180deg, rgba(241, 196, 15, 0.34) 0%, rgba(168, 85, 247, 0.24) 60%, rgba(22, 10, 44, 0.72) 100%)"
          : isSecond
            ? "linear-gradient(180deg, rgba(148, 163, 184, 0.3) 0%, rgba(56, 189, 248, 0.16) 58%, rgba(22, 10, 44, 0.72) 100%)"
            : "linear-gradient(180deg, rgba(217, 119, 6, 0.3) 0%, rgba(245, 158, 11, 0.14) 58%, rgba(22, 10, 44, 0.72) 100%)";

        const borderColor = isFirst
          ? "rgba(253, 224, 71, 0.5)"
          : isSecond
            ? "rgba(186, 230, 253, 0.36)"
            : "rgba(251, 191, 36, 0.36)";

        const glowShadow = isFirst
          ? "inset 0 1px 0 rgba(254, 240, 138, 0.55), 0 18px 46px rgba(241, 196, 15, 0.18), 0 0 28px rgba(168, 85, 247, 0.24)"
          : isSecond
            ? "inset 0 1px 0 rgba(224, 242, 254, 0.38), 0 16px 38px rgba(8, 3, 20, 0.52)"
            : "inset 0 1px 0 rgba(254, 215, 170, 0.36), 0 16px 38px rgba(8, 3, 20, 0.52)";

        const inner = (
          <motion.div
            key={`${tabKey}-${entry.key}-${entry.rank}`}
            initial={prefersReduced ? false : { opacity: 0, y: 26, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              prefersReduced
                ? { duration: 0.12 }
                : {
                    type: "spring",
                    stiffness: 340,
                    damping: 26,
                    delay: isFirst ? 0.08 : idx * 0.06,
                  }
            }
            className="flex min-w-0 flex-col items-center text-center"
          >
            {/* Floating Crown on #1 */}
            {isFirst ? (
              <motion.div
                animate={prefersReduced ? undefined : { y: [0, -4, 0] }}
                transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
                className="mb-1.5 grid h-7 w-7 place-items-center rounded-full border border-amber-300/45 bg-amber-400/20 text-amber-200 shadow-lg"
                style={{ boxShadow: "0 0 18px rgba(241, 196, 15, 0.45)" }}
              >
                <Crown size={14} strokeWidth={1.8} aria-hidden="true" />
              </motion.div>
            ) : (
              <div className="mb-1.5 h-5" aria-hidden="true" />
            )}

            {/* Avatar(s) */}
            <div className="relative mb-2 flex items-center justify-center">
              <span
                className="mapp-avatar-ring"
                data-gold={isFirst || entry.isRoyalGold ? "true" : "false"}
                data-cyan={entry.roleBadge?.tone === "cyan" ? "true" : "false"}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={entry.avatarUrl}
                  alt={entry.title}
                  width={avatarSize}
                  height={avatarSize}
                  style={{ width: avatarSize, height: avatarSize }}
                />
              </span>
              {entry.avatar2Url ? (
                <span
                  className="mapp-avatar-ring"
                  data-gold={isFirst || entry.isRoyalGold ? "true" : "false"}
                  style={{ marginInlineStart: -14 }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={entry.avatar2Url}
                    alt=""
                    width={avatarSize}
                    height={avatarSize}
                    style={{ width: avatarSize, height: avatarSize }}
                  />
                </span>
              ) : null}
            </div>

            {/* Name & Role Pill */}
            <div className="mb-2 w-full min-w-0 px-1">
              <strong
                className="inline-flex max-w-full items-center justify-center gap-1 text-xs font-semibold sm:text-sm"
                style={{ color: isFirst || entry.isRoyalGold ? "#FDE68A" : "#FFFFFF" }}
              >
                <span className="truncate">{entry.title}</span>
                {entry.equippedPet ? (
                  <span
                    title={`Linh thú đồng hành: ${
                      entry.equippedPet.nickname
                        ? `${entry.equippedPet.nickname} (${entry.equippedPet.name})`
                        : entry.equippedPet.name
                    } · Lv.${entry.equippedPet.level} (${entry.equippedPet.stageLabel})`}
                    className="inline-flex shrink-0 items-center"
                  >
                    <AstralPetEmblem
                      petId={entry.equippedPet.petId}
                      level={entry.equippedPet.level}
                      size="xs"
                    />
                  </span>
                ) : null}
              </strong>

              {entry.roleBadge ? (
                <div className="mt-1 flex justify-center">
                  <span
                    className="mapp-role-pill max-w-full truncate"
                    data-tone={entry.roleBadge.tone}
                    style={{ fontSize: 10, padding: "2px 6px" }}
                  >
                    <RoleTierIcon tier={entry.roleBadge.tier} size={10} />
                    <span className="truncate">{stripEmoji(entry.roleBadge.label)}</span>
                  </span>
                </div>
              ) : null}
            </div>

            {/* 3D Frosted Pedestal Column */}
            <div
              className="flex w-full flex-col items-center justify-between rounded-t-2xl px-2 py-2.5 backdrop-blur-xl sm:px-3"
              style={{
                minHeight: pedestalHeight,
                background: pedestalBg,
                border: `1px solid ${borderColor}`,
                borderBottomWidth: 0,
                boxShadow: glowShadow,
              }}
            >
              <span
                className="mapp-mono text-base font-extrabold sm:text-lg"
                style={{
                  color: isFirst ? "#FDE047" : isSecond ? "#E0F2FE" : "#FCD34D",
                }}
              >
                #{entry.rank}
              </span>
              <strong
                className="mt-1 block max-w-full truncate text-[11px] font-semibold sm:text-xs"
                style={{ color: isFirst || entry.isRoyalGold ? "#FEF08A" : "#FFFFFF" }}
              >
                {entry.metricNode}
              </strong>
            </div>
          </motion.div>
        );

        return entry.href ? (
          <Link
            key={entry.key}
            href={entry.href}
            className="block min-w-0 transition hover:brightness-110"
          >
            {inner}
          </Link>
        ) : (
          <div key={entry.key} className="min-w-0">
            {inner}
          </div>
        );
      })}
    </section>
  );
}
