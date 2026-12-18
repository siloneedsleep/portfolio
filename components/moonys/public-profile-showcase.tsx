"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Check,
  Coins,
  Copy,
  Crown,
  Flame,
  Gamepad2,
  Grid3x3,
  Hash,
  Heart,
  Infinity as InfinityIcon,
  Layers,
  Moon,
  Snowflake,
  Sparkles,
  Ticket,
} from "lucide-react";
import Link from "next/link";
import React, { useEffect, useState } from "react";
import { RingTierIcon, RoleTierIcon, stripEmoji } from "@/components/nocturne";
import type { AlbumCardDefinition } from "@/src/lib/album-catalog";
import type { PublicEquippedPetBadge } from "@/src/lib/astral-pets-catalog";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AstralPetEmblem } from "@/src/components/moonys/pets/AstralPetEmblem";
import { AlbumCardArtwork } from "@/src/components/moonys/ui/AlbumCardArtwork";
import { HolographicFoilCard } from "@/src/components/moonys/ui/HolographicFoilCard";
import { MorphingDetailModal } from "@/src/components/moonys/ui/MorphingDetailCard";
import { RARITY_META } from "@/src/lib/album-catalog";
import {
  CONSTELLATION_BY_ID,
  type UserConstellationPublicBadge,
} from "@/src/components/moonys/ui/constellation-catalog";
import { SkeletonShimmer } from "@/src/components/moonys/ui/SkeletonShimmer";
import { StatCard } from "@/src/components/moonys/ui/StatCard";
import { useCountUp } from "@/src/components/moonys/ui/useCountUp";
import { CopyProfileButton } from "./copy-profile-button";

const PROFILE_STAGGER = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.015,
    },
  },
};

const PROFILE_CARD_DEBLUR = {
  hidden: { opacity: 0, y: 6, filter: "blur(8px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { duration: 0.4, ease: [0.16, 1, 0.3, 1] },
  },
};

function ProfileSkeleton() {
  return (
    <div className="grid gap-5" aria-busy="true" aria-label="Đang tải hồ sơ...">
      <div className="mapp-v2-glass-panel p-6 grid gap-5">
        <div className="flex items-center gap-4">
          <SkeletonShimmer width={76} height={76} radius={999} />
          <div className="grid gap-2.5 flex-1">
            <SkeletonShimmer width="45%" height={26} radius={10} />
            <SkeletonShimmer width="36%" height={16} radius={8} />
          </div>
        </div>
        <SkeletonShimmer width="100%" height={68} radius={14} />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="mapp-v2-glass-panel p-5 grid gap-3">
            <SkeletonShimmer width="55%" height={14} radius={7} />
            <SkeletonShimmer width="72%" height={28} radius={10} />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="mapp-v2-glass-panel p-4 grid gap-3">
            <SkeletonShimmer width="58%" height={13} radius={7} />
            <SkeletonShimmer width="65%" height={24} radius={9} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PublicProfileShowcase({
  profile,
  constellationPrestige,
  pinnedAlbumCards = [],
  albumUniqueCount = 0,
  seasonPassShowcase = null,
  equippedPet = null,
}: {
  profile: LiveUserProfile;
  constellationPrestige?: UserConstellationPublicBadge | null;
  pinnedAlbumCards?: Array<{ card: AlbumCardDefinition; quantity: number }>;
  albumUniqueCount?: number;
  seasonPassShowcase?: {
    seasonTitle: string;
    isVip: boolean;
    currentTier: number;
    hasWinterTitle: boolean;
    hasSeason1Badge: boolean;
  } | null;
  equippedPet?: PublicEquippedPetBadge | null;
}) {
  const prefersReduced = useReducedMotion();
  const [hydrated, setHydrated] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [selectedPinnedCard, setSelectedPinnedCard] = useState<{
    card: AlbumCardDefinition;
    quantity: number;
  } | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setHydrated(true);
    }, prefersReduced ? 120 : 360);
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  const handleCopyDiscordId = async () => {
    try {
      await navigator.clipboard.writeText(profile.userId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const isOwnerBot = profile.role === "OWNER_BOT";
  const isGold = profile.roleBadge.tone === "gold";
  const isCyan = profile.roleBadge.tone === "cyan";

  const xpCountUp = useCountUp(profile.xp, {
    durationMs: 850,
    enabled: hydrated && !profile.infiniteExp,
  });
  const daysTogetherCount = useCountUp(profile.marriage?.daysTogether ?? 0, {
    durationMs: 850,
    enabled: hydrated && Boolean(profile.marriage),
  });
  const coupleBankCount = useCountUp(profile.marriage?.coupleBank ?? 0, {
    durationMs: 850,
    enabled: hydrated && Boolean(profile.marriage),
  });
  const lovePointsCount = useCountUp(profile.marriage?.lovePoints ?? 0, {
    durationMs: 850,
    enabled: hydrated && Boolean(profile.marriage),
  });

  const chessGames = profile.gameHub?.chessGames ?? 0;
  const unoGames = profile.uno?.games ?? 0;
  const strategyWins =
    (profile.gameHub?.caroWins ?? 0) + (profile.gameHub?.connect4Wins ?? 0);

  return (
    <main className="relative z-10 mx-auto max-w-[960px] overflow-x-hidden px-4 pb-24 pt-9 sm:px-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/moonys" className="mapp-btn mapp-btn-ghost">
          <ArrowLeft size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Về sảnh Moonys</span>
        </Link>
        <CopyProfileButton userId={profile.userId} label="Chép link hồ sơ" />
      </div>

      <AnimatePresence mode="wait">
        {!hydrated ? (
          <motion.div
            key="profile-skeleton"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <ProfileSkeleton />
          </motion.div>
        ) : (
          <motion.div
            key="profile-ready"
            variants={prefersReduced ? undefined : PROFILE_STAGGER}
            initial={prefersReduced ? { opacity: 0 } : "hidden"}
            animate={prefersReduced ? { opacity: 1 } : "visible"}
            className="grid gap-5"
          >
            {/* 1. Hero Profile Glassy V2 Card (Holographic Foil) */}
            <motion.div variants={prefersReduced ? undefined : PROFILE_CARD_DEBLUR}>
            <HolographicFoilCard
              variant={isOwnerBot ? "royal-gold" : "cosmic"}
              className="mapp-v2-glass-panel"
            >
              <div
                className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-6 py-4"
                style={{
                  background: isOwnerBot
                    ? "radial-gradient(ellipse at 85% 0%, rgba(226, 195, 117, 0.18), transparent 62%), rgba(24, 12, 46, 0.5)"
                    : "radial-gradient(ellipse at 20% 0%, rgba(168, 85, 247, 0.24), transparent 60%), rgba(24, 12, 46, 0.5)",
                }}
              >
                <span className="mapp-sync-pill" style={{ paddingLeft: 6 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/moonys/moonys-avatar.jpg"
                    alt=""
                    width={18}
                    height={18}
                    className="rounded-full border border-white/20"
                  />
                  <span>Hồ sơ Moonys</span>
                </span>

                <div className="flex flex-wrap gap-2">
                  {seasonPassShowcase?.isVip ? (
                    <Link
                      href="/moonys/pass"
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/45 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-100 transition hover:bg-amber-500/30"
                    >
                      <Ticket size={11} />
                      <span>VIP Pass Cấp {seasonPassShowcase.currentTier}</span>
                    </Link>
                  ) : null}
                  {seasonPassShowcase?.hasSeason1Badge ? (
                    <Link
                      href="/moonys/pass"
                      className="inline-flex items-center gap-1 rounded-full border border-pink-300/45 bg-pink-500/20 px-2.5 py-0.5 text-[11px] font-bold text-pink-100 transition hover:bg-pink-500/30"
                    >
                      <Sparkles size={11} />
                      <span>Huy Hiệu Hologram Mùa 1</span>
                    </Link>
                  ) : null}
                  {profile.winter.vipFrostFrame ? (
                    <span className="badge badge-aurora">
                      <Snowflake size={11} strokeWidth={1.5} aria-hidden="true" />
                      <span>Khung Tuyết VIP</span>
                    </span>
                  ) : null}
                  {profile.winter.boughtEventRole ? (
                    <span className="badge badge-good">
                      <Award size={11} strokeWidth={1.5} aria-hidden="true" />
                      <span>Huy hiệu Mùa Đông</span>
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="p-6">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                  <span
                    className="mapp-avatar-ring"
                    data-gold={isGold ? "true" : "false"}
                    data-cyan={isCyan ? "true" : "false"}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={profile.avatarUrl} alt={profile.displayName} width={80} height={80} />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h1 className="m-0 break-words text-2xl font-bold text-white">
                        {profile.displayName}
                      </h1>
                      <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
                        <RoleTierIcon tier={profile.roleBadge.tier} size={12} />
                        <span>{stripEmoji(profile.roleBadge.label)}</span>
                      </span>
                      {seasonPassShowcase?.hasWinterTitle ? (
                        <Link
                          href="/moonys/pass"
                          className="inline-flex items-center gap-1 rounded-full border border-sky-300/50 bg-sky-500/20 px-2.5 py-0.5 text-xs font-bold text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.28)] transition hover:brightness-110"
                        >
                          <span>❄️ Kẻ Gác Đêm Tháng 12</span>
                        </Link>
                      ) : null}
                      {constellationPrestige?.equippedBadge ? (() => {
                        const emblem =
                          CONSTELLATION_BY_ID[constellationPrestige.equippedBadge];
                        return (
                          <Link
                            href="/moonys/constellation"
                            title={`Chòm sao đã hoàn tất: ${emblem.name}`}
                            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold text-white transition hover:brightness-110"
                            style={{
                              borderColor: `${emblem.accentHex}99`,
                              background: `${emblem.accentHex}26`,
                              boxShadow: `0 0 14px ${emblem.glowRgba.replace("0.65", "0.38")}`,
                            }}
                          >
                            <span>{emblem.symbol}</span>
                            <span>{emblem.badgeLabel}</span>
                          </Link>
                        );
                      })() : null}
                      {equippedPet ? (
                        <Link
                          href="/moonys/constellation?tab=pets"
                          title={`Linh thú đồng hành: ${
                            equippedPet.nickname
                              ? `${equippedPet.nickname} (${equippedPet.name})`
                              : equippedPet.name
                          } · Lv.${equippedPet.level} (${equippedPet.stageLabel})`}
                          className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold text-white transition hover:brightness-110"
                          style={{
                            borderColor:
                              equippedPet.petId === "galaxy_dragon"
                                ? "rgba(229, 193, 88, 0.72)"
                                : `${equippedPet.primaryHex}88`,
                            background:
                              equippedPet.petId === "galaxy_dragon"
                                ? "rgba(229, 193, 88, 0.18)"
                                : `${equippedPet.primaryHex}22`,
                            boxShadow:
                              equippedPet.petId === "galaxy_dragon"
                                ? "0 0 16px rgba(229, 193, 88, 0.35)"
                                : undefined,
                          }}
                        >
                          <AstralPetEmblem
                            petId={equippedPet.petId}
                            level={equippedPet.level}
                            size="xs"
                          />
                          <span>
                            {equippedPet.nickname ?? equippedPet.name}
                          </span>
                          <span className="font-mono text-[10.5px] tabular-nums opacity-85">
                            Lv.{equippedPet.level}
                          </span>
                        </Link>
                      ) : null}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-purple-200/75">
                      <span>@{profile.username}</span>
                      <button
                        type="button"
                        onClick={handleCopyDiscordId}
                        title="Bấm để sao chép Discord ID"
                        className="mapp-mono inline-flex items-center gap-1.5 rounded-full border border-purple-300/25 bg-purple-500/15 px-2.5 py-1 text-[11px] text-purple-100 transition hover:bg-purple-500/25"
                      >
                        {copiedId ? (
                          <Check size={11.5} strokeWidth={1.8} className="text-emerald-300" aria-hidden="true" />
                        ) : (
                          <Copy size={11.5} strokeWidth={1.6} aria-hidden="true" />
                        )}
                        <span>{copiedId ? "Đã chép ID" : `ID: ${profile.userId}`}</span>
                      </button>
                    </div>

                    {constellationPrestige &&
                    constellationPrestige.completedConstellations.length > 0 ? (
                      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                        {constellationPrestige.completedConstellations.map(
                          (cid) => {
                            const cDef = CONSTELLATION_BY_ID[cid];
                            return (
                              <span
                                key={cid}
                                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-purple-100"
                              >
                                <span>{cDef.symbol}</span>
                                <span>{cDef.name}</span>
                              </span>
                            );
                          },
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Glowing Purple Cấp & EXP Progress Bar */}
                <div className="mt-5 rounded-2xl border border-purple-300/20 bg-[#140928]/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                    <strong className="inline-flex items-center gap-2 text-white">
                      <Sparkles
                        size={15}
                        strokeWidth={1.6}
                        aria-hidden="true"
                        style={{ color: profile.infiniteExp ? "#FDE68A" : "#C084FC" }}
                      />
                      <span>
                        Cấp{" "}
                        {profile.infiniteExp ? (
                          <InfinityIcon
                            size={15}
                            strokeWidth={1.6}
                            aria-label="Vô cực"
                            className="inline align-[-2px] text-amber-200"
                          />
                        ) : (
                          <span className="mapp-mono">{profile.level}</span>
                        )}
                      </span>
                    </strong>
                    <span className="mapp-mono text-xs text-purple-200/80">
                      {profile.infiniteExp ? (
                        <span className="mapp-text-gold">EXP Vô hạn (100%)</span>
                      ) : (
                        <>
                          {xpCountUp.toLocaleString("vi-VN")} /{" "}
                          {profile.xpRequired.toLocaleString("vi-VN")} EXP ({profile.xpProgressPercent}%)
                        </>
                      )}
                    </span>
                  </div>
                  <div
                    className="mapp-xp-track"
                    role="progressbar"
                    aria-label="Tiến độ cấp độ"
                    aria-valuenow={profile.infiniteExp ? 100 : profile.xpProgressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <motion.div
                      className="mapp-xp-fill"
                      initial={prefersReduced ? false : { width: 0 }}
                      animate={{ width: `${profile.infiniteExp ? 100 : profile.xpProgressPercent}%` }}
                      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </div>
                </div>
              </div>
            </HolographicFoilCard>
            </motion.div>

            {/* 2. Primary 3-Column Bento Stat Row */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard
                title="Số dư ví"
                value={profile.wallet}
                suffix="MC"
                displayOverride={
                  profile.infiniteBalance ? (
                    <span className="mapp-mono inline-flex items-center gap-1.5 text-amber-200">
                      <InfinityIcon size={22} strokeWidth={1.7} aria-hidden="true" />
                      <span>Vô hạn</span>
                    </span>
                  ) : profile.inDebt ? (
                    <span className="mapp-mono text-rose-300">
                      {profile.wallet.toLocaleString("vi-VN")} MC
                    </span>
                  ) : undefined
                }
                change={
                  profile.inDebt
                    ? "Đang âm số dư"
                    : profile.infiniteBalance
                      ? "Không giới hạn"
                      : `Ngân hàng ${profile.bank.toLocaleString("vi-VN")} MC`
                }
                icon={Coins}
                gradient={profile.infiniteBalance ? "gold" : "mint"}
                hydrated={hydrated}
              />

              <StatCard
                title="Chuỗi điểm danh"
                value={profile.dailyStreak}
                suffix="ngày"
                change={profile.dailyClaimedToday ? "Đã điểm danh hôm nay" : "Đang hoạt động"}
                subtext="Đặt lại 00:00 (UTC+7)"
                icon={Flame}
                gradient="violet"
                hydrated={hydrated}
              />

              <StatCard
                title="Bông tuyết Mùa Đông"
                value={profile.winter.snowflakes}
                change={`Đã góp ${profile.winter.snowflakesDonated.toLocaleString("vi-VN")}`}
                subtext={`Ném trúng ${profile.winter.snowballsHit.toLocaleString("vi-VN")} lần`}
                icon={Snowflake}
                gradient="glass"
                hydrated={hydrated}
              />
            </div>

            {/* 2b. Equipped Astral Pet Showcase Mini-Card */}
            {equippedPet ? (
              <motion.section
                variants={prefersReduced ? undefined : PROFILE_CARD_DEBLUR}
                aria-label="Linh Thú Đồng Hành"
                className="liquid-glass flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5"
                style={{
                  borderColor: `${equippedPet.primaryHex}44`,
                }}
              >
                <div className="flex min-w-0 items-center gap-4">
                  <AstralPetEmblem
                    petId={equippedPet.petId}
                    level={equippedPet.level}
                    size="md"
                  />
                  <div className="min-w-0">
                    <span className="eyebrow">LINH THÚ ĐỒNG HÀNH</span>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <h2 className="m-0 truncate text-base font-bold text-white">
                        {equippedPet.nickname
                          ? `${equippedPet.nickname} (${equippedPet.name})`
                          : equippedPet.name}
                      </h2>
                      <span
                        className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          borderColor: `${equippedPet.primaryHex}66`,
                          backgroundColor: `${equippedPet.primaryHex}1E`,
                          color: "#F4F5F7",
                        }}
                      >
                        {equippedPet.rarityLabel}
                      </span>
                      <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#B8A9FF]">
                        Lv.{equippedPet.level} · {equippedPet.stageLabel}
                      </span>
                    </div>
                    <p className="m-0 mt-1 text-xs text-[#D5D7DE]">
                      {equippedPet.passiveSummary}
                    </p>
                  </div>
                </div>

                <Link
                  href="/moonys/constellation?tab=pets"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-semibold text-purple-100 transition hover:bg-white/[0.12]"
                >
                  <span>Đài Thiên Văn</span>
                  <span>→</span>
                </Link>
              </motion.section>
            ) : null}

            {/* 3. Thành tích bàn chơi — 4-Card Bento Grid (grid-cols-2 lg:grid-cols-4) */}
            <motion.section
              variants={prefersReduced ? undefined : PROFILE_CARD_DEBLUR}
              className="grid gap-3"
              aria-label="Thành tích bàn chơi"
            >
              <div className="flex items-center justify-between px-1">
                <h2 className="m-0 inline-flex items-center gap-2 text-base font-semibold text-white">
                  <Gamepad2 size={16} strokeWidth={1.6} className="text-purple-300" aria-hidden="true" />
                  <span>Thành tích bàn chơi</span>
                </h2>
                <Link
                  href="/moonys/games"
                  className="text-xs font-medium text-purple-200/80 transition hover:text-white"
                >
                  Mở Kho Game →
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                <StatCard
                  title="Elo Cờ Vua"
                  value={profile.gameHub?.chessElo ?? 1200}
                  change={
                    chessGames > 0
                      ? `${profile.gameHub.chessWins}T / ${profile.gameHub.chessLosses}B / ${profile.gameHub.chessDraws}H`
                      : "Chưa xếp hạng"
                  }
                  icon={Crown}
                  gradient="violet"
                  hydrated={hydrated}
                />

                <StatCard
                  title="UNO"
                  value={profile.uno?.wins ?? 0}
                  suffix="thắng"
                  change={
                    unoGames > 0 ? `Tỉ lệ ${profile.uno.winRatePercent}%` : "Chưa có ván"
                  }
                  icon={Layers}
                  gradient="glass"
                  hydrated={hydrated}
                />

                <StatCard
                  title="Caro / Nối 4"
                  value={strategyWins}
                  suffix="thắng"
                  change={`Caro ${profile.gameHub?.caroWins ?? 0} · Nối 4 ${profile.gameHub?.connect4Wins ?? 0}`}
                  icon={Grid3x3}
                  gradient="glass"
                  hydrated={hydrated}
                />

                <StatCard
                  title="2048"
                  value={profile.gameHub?.best2048 ?? 0}
                  change={
                    profile.gameHub && profile.gameHub.best2048Tile > 0
                      ? `Ô cao nhất ${profile.gameHub.best2048Tile}`
                      : "Chưa có kỷ lục"
                  }
                  icon={Hash}
                  gradient="glass"
                  hydrated={hydrated}
                />
              </div>
            </motion.section>

            {/* 3b. Pinned Collectible Holographic Card Showcase (Up to 3 Cards) */}
            {pinnedAlbumCards.length > 0 ? (
              <motion.section
                variants={prefersReduced ? undefined : PROFILE_CARD_DEBLUR}
                className="mapp-v2-glass-panel grid gap-3.5 p-5"
                aria-label="Bộ sưu tập thẻ bài ghim"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="eyebrow">SỔ THẺ BÀI HOLOGRAM</span>
                    <h2 className="m-0 mt-1 inline-flex items-center gap-2 text-base font-semibold text-white">
                      <BookOpen
                        size={16}
                        strokeWidth={1.6}
                        className="text-amber-300"
                        aria-hidden="true"
                      />
                      <span>Kệ Trưng Bày Thẻ Bài Ghim</span>
                      <span className="mapp-mono rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-purple-100">
                        {albumUniqueCount}/24 lá
                      </span>
                    </h2>
                  </div>
                  <Link
                    href="/moonys/album"
                    className="text-xs font-medium text-amber-200/90 transition hover:text-white"
                  >
                    Mở Sổ Thẻ Bài →
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                  {pinnedAlbumCards.map((entry) => (
                    <motion.div
                      key={entry.card.id}
                      layoutId={
                        prefersReduced
                          ? undefined
                          : `profile-pinned-${entry.card.id}`
                      }
                      onClick={() => setSelectedPinnedCard(entry)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedPinnedCard(entry);
                        }
                      }}
                      className="h-[224px] cursor-pointer rounded-2xl transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B8A9FF]/50"
                    >
                      <AlbumCardArtwork
                        card={entry.card}
                        quantity={entry.quantity}
                        compact
                      />
                    </motion.div>
                  ))}
                </div>

                <MorphingDetailModal
                  open={Boolean(selectedPinnedCard)}
                  layoutId={
                    selectedPinnedCard
                      ? `profile-pinned-${selectedPinnedCard.card.id}`
                      : "profile-pinned-none"
                  }
                  onClose={() => setSelectedPinnedCard(null)}
                  title={selectedPinnedCard?.card.name}
                  subtitle={
                    selectedPinnedCard
                      ? `${RARITY_META[selectedPinnedCard.card.rarity].label} · Sở hữu ×${selectedPinnedCard.quantity}`
                      : undefined
                  }
                >
                  {selectedPinnedCard ? (
                    <div className="grid gap-4">
                      <div className="mx-auto h-[300px] w-[240px]">
                        <AlbumCardArtwork
                          card={selectedPinnedCard.card}
                          quantity={selectedPinnedCard.quantity}
                        />
                      </div>
                      <p className="m-0 text-center text-xs leading-relaxed text-[#8A8F98]">
                        {selectedPinnedCard.card.lore}
                      </p>
                    </div>
                  ) : null}
                </MorphingDetailModal>
              </motion.section>
            ) : null}

            {/* 4. Marriage Certificate Glassy V2 Card (Holographic Foil) */}
            <motion.div variants={prefersReduced ? undefined : PROFILE_CARD_DEBLUR}>
            <HolographicFoilCard
              variant={profile.marriage?.isRoyalGold ? "royal-gold" : "cosmic"}
              className="mapp-v2-glass-panel p-6"
            >
              <span
                className="eyebrow"
                style={{ color: profile.marriage?.isRoyalGold ? "#FDE68A" : "#C4B5FD" }}
              >
                {profile.marriage?.isRoyalGold
                  ? "NHẪN OWNER BOT · HỒ SƠ ĐÔI"
                  : "CHỨNG NHẬN KẾT HÔN"}
              </span>
              <h2 className="mb-4 mt-1.5 text-lg font-semibold text-white">
                {profile.marriage?.isRoyalGold ? (
                  <span className="mapp-text-gold">Tổ ấm Owner BOT</span>
                ) : (
                  "Tổ ấm & Bạn đời"
                )}
              </h2>

              {profile.marriage ? (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <span
                      className="mapp-avatar-ring"
                      data-gold={profile.marriage.isRoyalGold ? "true" : "false"}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={profile.marriage.partnerAvatarUrl} alt="" width={54} height={54} />
                    </span>
                    <div>
                      <Link
                        href={`/moonys/u/${profile.marriage.partnerId}`}
                        className="text-lg font-semibold transition hover:underline"
                        style={{
                          color: profile.marriage.isRoyalGold ? "#FDE68A" : "#FFFFFF",
                        }}
                      >
                        {profile.marriage.partnerName}
                      </Link>
                      <div className="mt-1 flex items-center gap-1.5 text-xs font-medium text-purple-200/80">
                        <RingTierIcon ringKey={profile.marriage.ringKey} size={13} />
                        <span>
                          {stripEmoji(profile.marriage.ringName)} ·{" "}
                          {stripEmoji(profile.marriage.houseName)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div>
                      <span className="block text-[11px] text-purple-200/70">Gắn bó</span>
                      <strong className="mapp-mono text-white">
                        {daysTogetherCount.toLocaleString("vi-VN")} ngày
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-purple-200/70">Quỹ chung</span>
                      <strong className="mapp-mono text-white">
                        {coupleBankCount.toLocaleString("vi-VN")} MC
                      </strong>
                    </div>
                    <div>
                      <span className="block text-[11px] text-purple-200/70">Điểm gắn kết</span>
                      <strong className="mapp-mono inline-flex items-center gap-1 text-white">
                        <Heart size={13} strokeWidth={1.5} className="text-rose-300" aria-hidden="true" />
                        <span>{lovePointsCount.toLocaleString("vi-VN")}</span>
                      </strong>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="muted m-0 flex items-center gap-2">
                  <Moon size={15} strokeWidth={1.5} aria-hidden="true" />
                  <span>Thành viên này hiện chưa kết hôn trên máy chủ Moonys.</span>
                </p>
              )}
            </HolographicFoilCard>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
