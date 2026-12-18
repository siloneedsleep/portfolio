"use client";

import confetti from "canvas-confetti";
import { useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Coins,
  ExternalLink,
  Infinity as InfinityIcon,
  Loader2,
  Lock,
  PencilLine,
  ShieldCheck,
  Sparkles,
  Star,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import type { NormalizedAstralPetsState } from "@/app/moonys/api/pets/_lib";
import {
  ASTRAL_PET_BY_ID,
  ASTRAL_PETS_CATALOG,
  type AstralPetId,
  EVOLUTION_STAGES,
  getEvolutionStageForLevel,
  getPetPassiveSummary,
  getVietnamDateKey,
  PET_MAX_LEVEL,
  PET_RARITY_META,
  type PetRarity,
  PLUCK_PRICING,
} from "@/src/lib/astral-pets-catalog";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "@/src/components/moonys/ui/animated-number";
import { AnimatedTabs } from "@/src/components/moonys/ui/AnimatedTabs";
import { HolographicFoilCard } from "@/src/components/moonys/ui/HolographicFoilCard";
import { MoonysResponsiveDrawer } from "@/src/components/moonys/ui/MoonysResponsiveDrawer";
import { SlideToConfirm } from "@/src/components/moonys/ui/SlideToConfirm";
import { AstralPetEmblem } from "./AstralPetEmblem";
import {
  ObservatorySkyArena,
  type PluckSuccessPayload,
} from "./ObservatorySkyArena";

type RosterFilter = "all" | "owned" | PetRarity;

function createInitialEmptyState(): NormalizedAstralPetsState {
  return {
    equippedPetId: null,
    meteorPity: 0,
    totalPlucks: 0,
    lastFreePluckDate: null,
    freePluckAvailableToday: true,
    todayVn: getVietnamDateKey(),
    streakRescueMonth: null,
    ownedCount: 0,
    pets: {},
  };
}

export function AstralPetsHub({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = Boolean(useReducedMotion());
  const [wallet, setWallet] = useState<number>(initialProfile.wallet);
  const [infiniteBalance, setInfiniteBalance] = useState<boolean>(
    initialProfile.infiniteBalance,
  );
  const [inDebt, setInDebt] = useState<boolean>(initialProfile.inDebt);

  const [petState, setPetState] = useState<NormalizedAstralPetsState>(
    createInitialEmptyState,
  );
  const [loading, setLoading] = useState<boolean>(true);
  const [filter, setFilter] = useState<RosterFilter>("all");
  const [inspectedPetId, setInspectedPetId] = useState<AstralPetId | null>(
    null,
  );

  const [equipping, setEquipping] = useState<boolean>(false);
  const [upgrading, setUpgrading] = useState<boolean>(false);
  const [renaming, setRenaming] = useState<boolean>(false);
  const [nicknameInput, setNicknameInput] = useState<string>("");

  const isEconomyBanned = initialProfile.botBan?.scope === "economy";

  const fetchPetsState = useCallback(async () => {
    try {
      const res = await fetch("/moonys/api/pets", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        wallet?: number;
        infiniteBalance?: boolean;
        inDebt?: boolean;
        state?: NormalizedAstralPetsState;
      };
      if (!data.ok) return;
      if (typeof data.wallet === "number") setWallet(data.wallet);
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") setInDebt(data.inDebt);
      if (data.state) setPetState(data.state);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPetsState();
  }, [fetchPetsState]);

  useEffect(() => {
    if (!inspectedPetId) return;
    const owned = petState.pets[inspectedPetId];
    setNicknameInput(owned?.nickname ?? "");
  }, [inspectedPetId, petState.pets]);

  const handlePluckCommitted = useCallback((payload: PluckSuccessPayload) => {
    setWallet(payload.wallet);
    setInfiniteBalance(payload.infiniteBalance);
    setInDebt(payload.inDebt);
    if (payload.state && typeof payload.state === "object") {
      setPetState(payload.state as NormalizedAstralPetsState);
    }
  }, []);

  const equippedDef = petState.equippedPetId
    ? ASTRAL_PET_BY_ID[petState.equippedPetId]
    : null;
  const equippedOwned = petState.equippedPetId
    ? petState.pets[petState.equippedPetId] ?? null
    : null;

  const filteredCatalog = useMemo(() => {
    return ASTRAL_PETS_CATALOG.filter((pet) => {
      if (filter === "all") return true;
      if (filter === "owned") return Boolean(petState.pets[pet.id]);
      return pet.rarity === filter;
    });
  }, [filter, petState.pets]);

  const inspectedDef = inspectedPetId ? ASTRAL_PET_BY_ID[inspectedPetId] : null;
  const inspectedOwned = inspectedPetId
    ? petState.pets[inspectedPetId] ?? null
    : null;

  const handleEquipToggle = async (target: AstralPetId | null) => {
    if (equipping) return;
    setEquipping(true);
    try {
      const res = await fetch("/moonys/api/pets/equip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petId: target }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        state?: NormalizedAstralPetsState;
      };
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Không thể trang bị Linh Thú lúc này.");
        return;
      }
      if (data.state) setPetState(data.state);
      toast.success(
        target
          ? `Đã chọn ${ASTRAL_PET_BY_ID[target].name} làm Linh Thú đồng hành.`
          : "Đã tháo Linh Thú đồng hành.",
      );
    } catch {
      toast.error("Lỗi kết nối khi cập nhật Linh Thú đồng hành.");
    } finally {
      setEquipping(false);
    }
  };

  const handleUpgradePet = async (petId: AstralPetId) => {
    if (upgrading) return;
    setUpgrading(true);
    try {
      const res = await fetch("/moonys/api/pets/upgrade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petId }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        newLevel?: number;
        evolvedStage?: string | null;
        wallet?: number;
        infiniteBalance?: boolean;
        inDebt?: boolean;
        state?: NormalizedAstralPetsState;
      };
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Không thể nâng cấp Linh Thú lúc này.");
        return;
      }
      if (typeof data.wallet === "number") setWallet(data.wallet);
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") setInDebt(data.inDebt);
      if (data.state) setPetState(data.state);

      const petName = ASTRAL_PET_BY_ID[petId].name;
      if (data.evolvedStage) {
        if (!prefersReduced) {
          try {
            const launch = confetti.create(undefined, {
              resize: true,
              useWorker: true,
            });
            void launch({
              particleCount: 75,
              spread: 74,
              origin: { y: 0.58 },
              colors: ["#E5C158", "#B8A9FF", "#38BDF8", "#FFFFFF"],
              disableForReducedMotion: true,
            });
          } catch {
            // Ignore worker bounds
          }
        }
        toast.success(
          `${petName} tiến hóa lên bậc ${data.evolvedStage} (Lv.${data.newLevel})`,
        );
      } else {
        toast.success(`Đã nâng cấp ${petName} lên Lv.${data.newLevel}.`);
      }
    } catch {
      toast.error("Lỗi kết nối khi nâng cấp Linh Thú.");
    } finally {
      setUpgrading(false);
    }
  };

  const handleRenamePet = async (petId: AstralPetId) => {
    if (renaming) return;
    const trimmed = nicknameInput.trim();
    if (!trimmed) {
      toast.error("Vui lòng nhập biệt danh muốn đặt (tối đa 24 ký tự).");
      return;
    }
    setRenaming(true);
    try {
      const res = await fetch("/moonys/api/pets/rename", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ petId, nickname: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        nickname?: string;
        usedFreeRename?: boolean;
        wallet?: number;
        infiniteBalance?: boolean;
        inDebt?: boolean;
        state?: NormalizedAstralPetsState;
      };
      if (!res.ok || !data.ok) {
        toast.error(data.error || "Không thể đặt biệt danh cho Linh Thú.");
        return;
      }
      if (typeof data.wallet === "number") setWallet(data.wallet);
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") setInDebt(data.inDebt);
      if (data.state) setPetState(data.state);
      toast.success(
        data.usedFreeRename
          ? `Đã đặt biệt danh "${data.nickname}" (Miễn phí lần đầu).`
          : `Đã đổi biệt danh thành "${data.nickname}".`,
      );
    } catch {
      toast.error("Lỗi kết nối khi đổi biệt danh Linh Thú.");
    } finally {
      setRenaming(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] pb-8">
      <header className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="eyebrow">ĐÀI THIÊN VĂN LINH THÚ MOONYS</span>
          <h1 className="m-0 mt-1.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Hái Sao Linh Thú Đồng Hành
          </h1>
          <p className="muted m-0 mt-1.5 max-w-[670px] text-sm">
            Thu hoạch tinh tú trên bầu trời đêm để triệu hồi 10 loài Linh Thú
            thiên hà, tích lũy <strong>Tinh Hoa Sao</strong> tiến hóa 3 bậc và
            kích hoạt kỹ năng nội tại đồng hành trên toàn máy chủ.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="liquid-glass-subtle rounded-2xl px-4 py-2.5">
            <span className="block text-[11px] text-purple-200/70">
              Số dư ví MoonCoin
            </span>
            <strong
              className="font-mono text-base tabular-nums"
              style={{
                color: inDebt
                  ? "#FDA4AF"
                  : infiniteBalance
                    ? "#FDE68A"
                    : "#FFFFFF",
              }}
            >
              {infiniteBalance ? (
                <span className="inline-flex items-center gap-1.5">
                  <InfinityIcon size={16} strokeWidth={1.6} />
                  <span>Vô hạn</span>
                </span>
              ) : (
                <AnimatedNumber value={wallet} suffix=" MC" />
              )}
            </strong>
          </div>

          <Link
            href={`/moonys/u/${initialProfile.userId}`}
            className="inline-flex items-center gap-1.5 rounded-2xl border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-xs font-semibold text-purple-100 transition hover:bg-white/[0.12]"
          >
            <span>Xem Hồ sơ</span>
            <ExternalLink size={13.5} strokeWidth={1.7} />
          </Link>
        </div>
      </header>

      {equippedDef && equippedOwned ? (
        <div className="liquid-glass mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <AstralPetEmblem
              petId={equippedDef.id}
              level={equippedOwned.level}
              size="sm"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                  <ShieldCheck size={11.5} strokeWidth={1.8} />
                  <span>Đang đồng hành</span>
                </span>
                <strong className="truncate text-sm font-bold text-[#F4F5F7]">
                  {equippedOwned.nickname
                    ? `${equippedOwned.nickname} (${equippedDef.name})`
                    : equippedDef.name}
                </strong>
                <span className="rounded bg-white/[0.07] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-[#B8A9FF]">
                  Lv.{equippedOwned.level} · {equippedOwned.stageLabel}
                </span>
              </div>
              <p className="m-0 mt-0.5 truncate text-xs text-[#D5D7DE]">
                {equippedOwned.passiveSummary}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setInspectedPetId(equippedDef.id)}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-[#F4F5F7] transition hover:bg-white/[0.12]"
          >
            <span>Chi tiết &amp; Nâng cấp</span>
            <ArrowUpRight size={13.5} />
          </button>
        </div>
      ) : null}

      <ObservatorySkyArena
        freePluckAvailableToday={petState.freePluckAvailableToday}
        meteorPity={petState.meteorPity}
        totalPlucks={petState.totalPlucks}
        wallet={wallet}
        infiniteBalance={infiniteBalance}
        inDebt={inDebt}
        isEconomyBanned={isEconomyBanned}
        onPluckCommitted={handlePluckCommitted}
        onInspectPet={(pid) => setInspectedPetId(pid)}
      />

      <section className="mt-7" aria-label="Bộ sưu tập Linh Thú Tinh Tú">
        <div className="mb-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8A9FF]">
              Sổ Linh Thú Thiên Văn
            </span>
            <h2 className="m-0 mt-0.5 flex items-center gap-2 text-lg font-bold tracking-tight text-[#F4F5F7]">
              <span>Bộ Sưu Tập Linh Thú</span>
              <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-xs tabular-nums text-[#B8A9FF]">
                {petState.ownedCount}/{ASTRAL_PETS_CATALOG.length}
              </span>
            </h2>
          </div>

          <AnimatedTabs
            layoutId="astral-roster-filter-tabs"
            activeId={filter}
            onChange={setFilter}
            items={[
              {
                id: "all",
                label: "Tất cả",
                badge: ASTRAL_PETS_CATALOG.length,
              },
              {
                id: "owned",
                label: "Đã sở hữu",
                badge: petState.ownedCount,
              },
              { id: "legendary", label: "Huyền Thoại" },
              { id: "epic", label: "Sử Thi" },
              { id: "rare", label: "Hiếm" },
              { id: "common", label: "Thường" },
            ]}
          />
        </div>

        {filteredCatalog.length === 0 ? (
          <div className="liquid-glass rounded-2xl p-8 text-center text-xs text-[#8A8F98]">
            {loading
              ? "Đang tải danh sách Linh Thú..."
              : "Chưa có Linh Thú nào thuộc nhóm lọc này. Hãy hái sao trên vòm thiên văn phía trên."}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredCatalog.map((pet) => {
              const owned = petState.pets[pet.id] ?? null;
              const isEquipped = petState.equippedPetId === pet.id;
              const rMeta = PET_RARITY_META[pet.rarity];
              const level = owned?.level ?? 1;
              const stageMeta = getEvolutionStageForLevel(level);

              const cardContent = (
                <button
                  type="button"
                  onClick={() => setInspectedPetId(pet.id)}
                  className={`flex h-full w-full flex-col justify-between p-4 text-left transition ${
                    isEquipped
                      ? "ring-2 ring-inset ring-emerald-400/65"
                      : "hover:bg-white/[0.03]"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span
                        className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold"
                        style={{
                          borderColor: `${rMeta.borderHex}55`,
                          backgroundColor: rMeta.badgeBgRgba,
                          color: rMeta.textHex,
                        }}
                      >
                        {rMeta.label}
                      </span>

                      {isEquipped ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/45 bg-emerald-500/20 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                          <CheckCircle2 size={11} />
                          <span>Đồng hành</span>
                        </span>
                      ) : owned ? (
                        <span className="rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums text-[#EDEDEF]">
                          Lv.{owned.level}/{PET_MAX_LEVEL}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10.5px] text-[#8A8F98]">
                          <Lock size={10.5} />
                          <span>Chưa mở</span>
                        </span>
                      )}
                    </div>

                    <div className="mt-3 flex items-center gap-3.5">
                      <AstralPetEmblem
                        petId={pet.id}
                        level={level}
                        size="md"
                        locked={!owned}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-bold text-[#F4F5F7]">
                          {owned?.nickname ? owned.nickname : pet.name}
                        </div>
                        <div className="truncate text-[11.5px] text-[#8A8F98]">
                          {owned?.nickname
                            ? `${pet.name} · ${stageMeta.label}`
                            : `${pet.title} · ${
                                owned ? stageMeta.label : pet.constellationTag
                              }`}
                        </div>
                        {owned ? (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-md border border-[#B8A9FF]/25 bg-[#B8A9FF]/10 px-2 py-0.5 font-mono text-[10.5px] tabular-nums text-[#EDE9FE]">
                            <Sparkles size={10.5} />
                            <span>Tinh Hoa Sao: {owned.essence}</span>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="liquid-glass-subtle mt-3 rounded-xl px-3 py-2 text-[11.5px] leading-snug text-[#D5D7DE]">
                      {getPetPassiveSummary(pet.id, level)}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] text-[#8A8F98]">
                    <span>
                      {owned
                        ? owned.level >= PET_MAX_LEVEL
                          ? "Đã đạt Thức Tỉnh cực đại"
                          : `Nâng cấp cần ${owned.nextUpgrade?.requiredEssence ?? 0} Tinh Hoa`
                        : `Tỉ lệ: ${rMeta.standardRatePct}% Thường · ${rMeta.meteorRatePct}% Sao Băng`}
                    </span>
                    <span className="font-semibold text-[#B8A9FF]">
                      Chi tiết →
                    </span>
                  </div>
                </button>
              );

              if (owned && rMeta.holoVariant) {
                return (
                  <HolographicFoilCard
                    key={pet.id}
                    variant={rMeta.holoVariant}
                    className="liquid-glass"
                  >
                    {cardContent}
                  </HolographicFoilCard>
                );
              }

              return (
                <div
                  key={pet.id}
                  className="liquid-glass overflow-hidden rounded-2xl border"
                  style={{
                    borderColor: owned
                      ? `${rMeta.borderHex}44`
                      : "rgba(255, 255, 255, 0.08)",
                  }}
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <MoonysResponsiveDrawer
        open={Boolean(inspectedDef)}
        onOpenChange={(open) => {
          if (!open) setInspectedPetId(null);
        }}
        title={
          inspectedDef
            ? inspectedOwned?.nickname
              ? `${inspectedOwned.nickname} (${inspectedDef.name})`
              : inspectedDef.name
            : "Linh Thú Tinh Tú"
        }
        subtitle={
          inspectedDef
            ? `${PET_RARITY_META[inspectedDef.rarity].label} · ${inspectedDef.title} · ${inspectedDef.constellationTag}`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {inspectedDef ? (() => {
          const rMeta = PET_RARITY_META[inspectedDef.rarity];
          const curLevel = inspectedOwned?.level ?? 1;
          const curStage = getEvolutionStageForLevel(curLevel);
          const isEquipped = petState.equippedPetId === inspectedDef.id;
          const nextReq = inspectedOwned?.nextUpgrade ?? null;
          const hasEnoughEssence =
            Boolean(inspectedOwned) &&
            Boolean(nextReq) &&
            (inspectedOwned?.essence ?? 0) >= (nextReq?.requiredEssence ?? 0);
          const canAffordUpgrade =
            Boolean(nextReq) &&
            (infiniteBalance ||
              (!inDebt && wallet >= (nextReq?.moonCoinCost ?? 0)));

          return (
            <div className="grid gap-4">
              <div className="liquid-glass-subtle flex flex-col items-center gap-3 rounded-2xl p-4 text-center sm:flex-row sm:text-left">
                <AstralPetEmblem
                  petId={inspectedDef.id}
                  level={curLevel}
                  size="lg"
                  locked={!inspectedOwned}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-center gap-1.5 sm:justify-start">
                    <span
                      className="rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                      style={{
                        borderColor: `${rMeta.borderHex}66`,
                        backgroundColor: rMeta.badgeBgRgba,
                        color: rMeta.textHex,
                      }}
                    >
                      {rMeta.label}
                    </span>
                    <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#F4F5F7]">
                      {inspectedOwned
                        ? `Lv.${inspectedOwned.level}/${PET_MAX_LEVEL} · ${curStage.label}`
                        : "Chưa sở hữu"}
                    </span>
                    {inspectedOwned ? (
                      <span className="rounded-full border border-[#B8A9FF]/35 bg-[#B8A9FF]/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#EDE9FE]">
                        {inspectedOwned.essence} Tinh Hoa Sao
                      </span>
                    ) : null}
                  </div>
                  <p className="m-0 mt-2 text-xs leading-relaxed text-[#D5D7DE]">
                    {inspectedDef.lore}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {EVOLUTION_STAGES.map((st) => {
                  const unlockedStage =
                    Boolean(inspectedOwned) && curLevel >= st.minLevel;
                  const activeStage =
                    Boolean(inspectedOwned) && curStage.key === st.key;
                  return (
                    <div
                      key={st.key}
                      className={`rounded-xl border p-2.5 text-center ${
                        activeStage
                          ? "border-[#B8A9FF]/55 bg-[#B8A9FF]/15"
                          : unlockedStage
                            ? "border-white/15 bg-white/[0.05]"
                            : "border-white/[0.07] bg-white/[0.02] opacity-60"
                      }`}
                    >
                      <div className="text-[11px] font-bold text-[#F4F5F7]">
                        {st.label}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] tabular-nums text-[#8A8F98]">
                        Lv.{st.minLevel} – Lv.{st.maxLevel}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="liquid-glass-subtle grid gap-2 rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F4F5F7]">
                    Kỹ năng nội tại đồng hành
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#B8A9FF]">
                    {inspectedOwned ? `Cấp hiện tại Lv.${curLevel}` : "Khởi điểm Lv.1"}
                  </span>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-[#EDEDEF]">
                  {getPetPassiveSummary(inspectedDef.id, curLevel)}
                </div>
                {inspectedOwned?.nextPassiveSummary && nextReq ? (
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                    <span className="font-mono font-semibold tabular-nums">
                      Lv.{nextReq.toLevel}:{" "}
                    </span>
                    <span>{inspectedOwned.nextPassiveSummary}</span>
                  </div>
                ) : !inspectedOwned ? (
                  <div className="rounded-xl border border-[#E5C158]/25 bg-[#E5C158]/10 px-3 py-2 text-xs text-[#FEF08A]">
                    <span className="font-mono font-semibold tabular-nums">
                      Cực đại Lv.10:{" "}
                    </span>
                    <span>
                      {getPetPassiveSummary(inspectedDef.id, PET_MAX_LEVEL)}
                    </span>
                  </div>
                ) : null}
              </div>

              {inspectedOwned ? (
                <>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={equipping}
                      onClick={() =>
                        void handleEquipToggle(
                          isEquipped ? null : inspectedDef.id,
                        )
                      }
                      className={`inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-50 ${
                        isEquipped
                          ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                          : "bg-[#B8A9FF] text-[#090A0F] hover:bg-[#c9bdff]"
                      }`}
                    >
                      {equipping ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : isEquipped ? (
                        <Check size={14} strokeWidth={2} />
                      ) : (
                        <ShieldCheck size={14} strokeWidth={1.9} />
                      )}
                      <span>
                        {isEquipped
                          ? "Đang Đồng Hành (Nhấn để tháo)"
                          : "Trang Bị Đồng Hành"}
                      </span>
                    </button>
                  </div>

                  <div className="liquid-glass-subtle grid gap-2.5 rounded-2xl p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#F4F5F7]">
                        <PencilLine size={13.5} className="text-[#B8A9FF]" />
                        <span>Đổi Biệt Danh Linh Thú</span>
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-[#8A8F98]">
                        {inspectedOwned.renamedCount === 0
                          ? "Miễn phí lần đầu"
                          : `${PLUCK_PRICING.renameSubsequent.toLocaleString("vi-VN")} MC`}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={24}
                        value={nicknameInput}
                        onChange={(e) => setNicknameInput(e.target.value)}
                        placeholder={`Đặt tên riêng cho ${inspectedDef.name}...`}
                        className="h-9 min-w-0 flex-1 rounded-xl border border-white/12 bg-white/[0.04] px-3 text-xs text-[#F4F5F7] placeholder:text-[#8A8F98] focus:border-[#B8A9FF]/55 focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={
                          renaming ||
                          isEconomyBanned ||
                          !nicknameInput.trim() ||
                          (inspectedOwned.renamedCount > 0 &&
                            !infiniteBalance &&
                            (inDebt || wallet < PLUCK_PRICING.renameSubsequent))
                        }
                        onClick={() => void handleRenamePet(inspectedDef.id)}
                        className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.08] px-3.5 text-xs font-semibold text-[#F4F5F7] transition hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {renaming ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : null}
                        <span>Đổi Biệt Danh</span>
                      </button>
                    </div>
                  </div>

                  {nextReq ? (
                    <div className="liquid-glass-subtle grid gap-3 rounded-2xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#F4F5F7]">
                          Nâng Cấp Lv.{curLevel} → Lv.{nextReq.toLevel}
                        </span>
                        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums">
                          <span
                            className={`rounded-md border px-2 py-0.5 ${
                              hasEnoughEssence
                                ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                                : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                            }`}
                          >
                            Tinh Hoa: {inspectedOwned.essence}/
                            {nextReq.requiredEssence}
                          </span>
                          <span className="rounded-md border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[#FEF08A]">
                            {nextReq.moonCoinCost.toLocaleString("vi-VN")} MC
                          </span>
                        </div>
                      </div>

                      {nextReq.moonCoinCost >=
                      PLUCK_PRICING.slideConfirmThreshold ? (
                        <SlideToConfirm
                          tone="lavender"
                          disabled={
                            upgrading ||
                            isEconomyBanned ||
                            !hasEnoughEssence ||
                            !canAffordUpgrade
                          }
                          loading={upgrading}
                          label={`Trượt nâng cấp Lv.${curLevel} → Lv.${nextReq.toLevel}`}
                          confirmedLabel="Đang thăng cấp Tinh Tú..."
                          costLabel={`${(nextReq.moonCoinCost / 1_000_000).toFixed(1).replace(/\.0$/, "")}M MC`}
                          onConfirm={() => handleUpgradePet(inspectedDef.id)}
                        />
                      ) : (
                        <button
                          type="button"
                          disabled={
                            upgrading ||
                            isEconomyBanned ||
                            !hasEnoughEssence ||
                            !canAffordUpgrade
                          }
                          onClick={() => void handleUpgradePet(inspectedDef.id)}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#B8A9FF] px-4 text-xs font-semibold text-[#090A0F] transition hover:bg-[#c9bdff] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {upgrading ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Coins size={14} strokeWidth={1.9} />
                          )}
                          <span>
                            Nâng Cấp Lv.{curLevel} → Lv.{nextReq.toLevel} (
                            {nextReq.moonCoinCost.toLocaleString("vi-VN")} MC)
                          </span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#E5C158]/35 bg-[#E5C158]/10 p-3.5 text-center text-xs font-semibold text-[#FEF08A]">
                      Linh Thú này đã đạt đỉnh cao Lv.10 — Thức Tỉnh Tinh Tú
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-center text-xs text-[#8A8F98]">
                  <Star size={16} className="mx-auto mb-1.5 text-[#B8A9FF]" />
                  <span>
                    Hãy hái sao trên Vòm Thiên Văn để triệu hồi{" "}
                    <strong className="text-[#F4F5F7]">
                      {inspectedDef.name}
                    </strong>{" "}
                    về đội hình đồng hành của bạn.
                  </span>
                </div>
              )}
            </div>
          );
        })() : null}
      </MoonysResponsiveDrawer>
    </div>
  );
}
