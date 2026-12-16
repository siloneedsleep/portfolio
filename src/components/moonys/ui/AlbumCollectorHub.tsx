"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  Check,
  Coins,
  ExternalLink,
  Flame,
  Gift,
  Infinity as InfinityIcon,
  Layers,
  Loader2,
  Pin,
  Plus,
  Scissors,
  Sparkles,
  Ticket,
  Wand2,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import {
  ALBUM_CARD_BY_ID,
  ALBUM_CARDS,
  type AlbumCardDefinition,
  BOOSTER_PACKS,
  type CardRarity,
  type PackKind,
  RARITY_META,
} from "@/src/lib/album-catalog";
import { AlbumCardArtwork } from "./AlbumCardArtwork";
import { AnimatedTabs } from "./AnimatedTabs";
import { EditorialHeadline } from "./EditorialHeadline";
import { MoonysResponsiveDrawer } from "./MoonysResponsiveDrawer";
import { MorphingDetailModal } from "./MorphingDetailCard";
import { SlideToConfirm } from "./SlideToConfirm";

type PackRevealStage =
  | "sealed_pack"
  | "tear_open"
  | "deal_facedown"
  | "click_3d_flip_reveal";

interface PulledAlbumCard extends AlbumCardDefinition {
  slotIndex: number;
  isNew: boolean;
}

interface AlbumApiState {
  ok: boolean;
  userId: string;
  wallet: number;
  infiniteBalance: boolean;
  inDebt: boolean;
  formattedWallet: string;
  totalCatalogCards: number;
  cards: Record<string, number>;
  pinnedCardIds: string[];
  freePacks: Record<PackKind, number>;
  packsOpened: number;
  uniqueOwnedCount: number;
  totalCardsCount: number;
}

export function AlbumCollectorHub({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = useReducedMotion();
  const [loading, setLoading] = useState(true);
  const [wallet, setWallet] = useState(initialProfile.wallet);
  const [infiniteBalance, setInfiniteBalance] = useState(
    initialProfile.infiniteBalance,
  );
  const [inDebt, setInDebt] = useState(initialProfile.inDebt);
  const [cardsMap, setCardsMap] = useState<Record<string, number>>({});
  const [pinnedCardIds, setPinnedCardIds] = useState<string[]>([]);
  const [freePacks, setFreePacks] = useState<Record<PackKind, number>>({
    moonlight: 0,
    starlight_vip: 0,
  });
  const [packsOpened, setPacksOpened] = useState(0);

  // Pack Opening Arena state machine
  const [selectedPack, setSelectedPack] = useState<PackKind>("moonlight");
  const [stage, setStage] = useState<PackRevealStage>("sealed_pack");
  const [openingPack, setOpeningPack] = useState(false);
  const [pulledCards, setPulledCards] = useState<PulledAlbumCard[]>([]);
  const [flippedSlots, setFlippedSlots] = useState<Record<number, boolean>>({});
  const [usedVoucherNotice, setUsedVoucherNotice] = useState(false);

  // Banner / Toast feedback
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Album Grid filters & Pin state
  const [rarityFilter, setRarityFilter] = useState<"all" | CardRarity>("all");
  const [ownedOnly, setOwnedOnly] = useState(false);
  const [pinBusyId, setPinBusyId] = useState<string | null>(null);

  // 3-to-1 Craft / Duplicate Forge Modal
  const [craftOpen, setCraftOpen] = useState(false);
  const [inspectCard, setInspectCard] = useState<AlbumCardDefinition | null>(
    null,
  );
  const [craftSourceRarity, setCraftSourceRarity] = useState<
    "common" | "rare" | "epic"
  >("common");
  const [craftSlots, setCraftSlots] = useState<string[]>([]);
  const [crafting, setCrafting] = useState(false);
  const [forgedResult, setForgedResult] = useState<
    (AlbumCardDefinition & { isNew: boolean }) | null
  >(null);

  const stageTimerRef = useRef<number | null>(null);
  const celebratedSlotsRef = useRef<Set<number>>(new Set());

  const fireLegendaryConfetti = useCallback(() => {
    if (prefersReduced) return;
    try {
      const shoot = confetti.create(undefined, {
        resize: true,
        useWorker: true,
      });
      void shoot({
        particleCount: 70,
        spread: 72,
        origin: { y: 0.6 },
        colors: ["#FACC15", "#FDE047", "#EC4899", "#C084FC", "#38BDF8"],
        disableForReducedMotion: true,
      });
    } catch {
      // Ignore worker fallback errors
    }
  }, [prefersReduced]);

  const applyApiSnapshot = useCallback(
    (data: Partial<AlbumApiState>) => {
      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") {
        setInDebt(data.inDebt);
      }
      if (data.cards) setCardsMap(data.cards);
      if (Array.isArray(data.pinnedCardIds)) {
        setPinnedCardIds(data.pinnedCardIds);
      }
      if (data.freePacks) setFreePacks(data.freePacks);
      if (typeof data.packsOpened === "number") {
        setPacksOpened(data.packsOpened);
      }
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetch("/moonys/api/album", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: AlbumApiState | null) => {
        if (cancelled || !payload?.ok) return;
        applyApiSnapshot(payload);
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
      if (stageTimerRef.current) window.clearTimeout(stageTimerRef.current);
    };
  }, [applyApiSnapshot]);

  const uniqueOwnedCount = useMemo(
    () =>
      ALBUM_CARDS.reduce(
        (acc, c) => acc + ((cardsMap[c.id] ?? 0) > 0 ? 1 : 0),
        0,
      ),
    [cardsMap],
  );

  const totalOwnedCopies = useMemo(
    () =>
      Object.values(cardsMap).reduce(
        (acc, qty) => acc + Math.max(0, qty || 0),
        0,
      ),
    [cardsMap],
  );

  const completionPct = Math.round(
    (uniqueOwnedCount / ALBUM_CARDS.length) * 100,
  );

  const activePackDef = BOOSTER_PACKS[selectedPack];
  const freeVoucherCount = freePacks[selectedPack] ?? 0;

  const handleTearAndOpenPack = async () => {
    if (openingPack || stage !== "sealed_pack") return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (inDebt && freeVoucherCount <= 0 && !infiniteBalance) {
      setErrorMsg(
        "Tài khoản đang âm MoonCoin (Khoá Nợ) — không thể mua Gói Thẻ Bài lúc này!",
      );
      return;
    }

    setOpeningPack(true);
    try {
      const res = await fetch("/moonys/api/album/open-pack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ packKind: selectedPack }),
      });
      const data = (await res.json().catch(() => null)) as
        | (AlbumApiState & {
            error?: string;
            usedFreeVoucher?: boolean;
            pulledCards?: PulledAlbumCard[];
          })
        | null;

      if (!res.ok || !data?.ok || !Array.isArray(data.pulledCards)) {
        const msg =
          data?.error || "Không thể mở gói thẻ bài. Vui lòng kiểm tra số dư ví.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }

      applyApiSnapshot(data);
      setPulledCards(data.pulledCards);
      setFlippedSlots({});
      celebratedSlotsRef.current = new Set();
      setUsedVoucherNotice(Boolean(data.usedFreeVoucher));
      setStage("tear_open");

      if (stageTimerRef.current) window.clearTimeout(stageTimerRef.current);
      stageTimerRef.current = window.setTimeout(
        () => {
          setStage("deal_facedown");
        },
        prefersReduced ? 120 : 520,
      );
    } catch {
      setErrorMsg("Mất kết nối máy chủ khi mở gói thẻ bài.");
    } finally {
      setOpeningPack(false);
    }
  };

  const handleFlipCard = (slotIndex: number, rarity: CardRarity) => {
    if (stage !== "deal_facedown" && stage !== "click_3d_flip_reveal") return;
    setStage("click_3d_flip_reveal");
    setFlippedSlots((prev) => {
      if (prev[slotIndex]) return prev;
      return { ...prev, [slotIndex]: true };
    });
    if (
      rarity === "legendary" &&
      !celebratedSlotsRef.current.has(slotIndex)
    ) {
      celebratedSlotsRef.current.add(slotIndex);
      fireLegendaryConfetti();
    }
  };

  const handleFlipAll = () => {
    setStage("click_3d_flip_reveal");
    const next: Record<number, boolean> = {};
    let hasUncelebratedLegendary = false;
    for (const c of pulledCards) {
      next[c.slotIndex] = true;
      if (
        c.rarity === "legendary" &&
        !celebratedSlotsRef.current.has(c.slotIndex)
      ) {
        celebratedSlotsRef.current.add(c.slotIndex);
        hasUncelebratedLegendary = true;
      }
    }
    setFlippedSlots(next);
    if (hasUncelebratedLegendary) {
      fireLegendaryConfetti();
    }
  };

  const handleResetArena = () => {
    setStage("sealed_pack");
    setPulledCards([]);
    setFlippedSlots({});
    setUsedVoucherNotice(false);
  };

  const allDealtFlipped =
    pulledCards.length > 0 &&
    pulledCards.every((c) => Boolean(flippedSlots[c.slotIndex]));

  const handleTogglePin = async (cardId: string) => {
    if (pinBusyId) return;
    setErrorMsg(null);
    const alreadyPinned = pinnedCardIds.includes(cardId);
    let nextIds: string[];
    if (alreadyPinned) {
      nextIds = pinnedCardIds.filter((id) => id !== cardId);
    } else {
      if (pinnedCardIds.length >= 3) {
        setErrorMsg(
          "Bạn đã ghim đủ 3 lá bài lên Hồ sơ! Hãy bỏ ghim 1 lá trước khi chọn lá mới.",
        );
        return;
      }
      nextIds = [...pinnedCardIds, cardId];
    }

    setPinBusyId(cardId);
    try {
      const res = await fetch("/moonys/api/album/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardIds: nextIds }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        pinnedCardIds?: string[];
        error?: string;
      } | null;

      if (!res.ok || !data?.ok || !Array.isArray(data.pinnedCardIds)) {
        const msg = data?.error || "Không thể cập nhật thẻ ghim Hồ sơ.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }
      setPinnedCardIds(data.pinnedCardIds);
      const okMsg = alreadyPinned
        ? "Đã gỡ lá bài khỏi kệ trưng bày Hồ sơ."
        : `Đã ghim "${ALBUM_CARD_BY_ID[cardId]?.name}" lên Hồ sơ công khai.`;
      setSuccessMsg(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối khi lưu thẻ ghim.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setPinBusyId(null);
    }
  };

  // Duplicate Forge / Craft helpers
  const craftCandidates = useMemo(
    () =>
      ALBUM_CARDS.filter(
        (c) => c.rarity === craftSourceRarity && (cardsMap[c.id] ?? 0) > 0,
      ),
    [cardsMap, craftSourceRarity],
  );

  const selectedCountById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of craftSlots) {
      map[id] = (map[id] ?? 0) + 1;
    }
    return map;
  }, [craftSlots]);

  const handleSwitchCraftRarity = (r: "common" | "rare" | "epic") => {
    setCraftSourceRarity(r);
    setCraftSlots([]);
    setForgedResult(null);
  };

  const handleAutoFillDuplicates = () => {
    setForgedResult(null);
    const next: string[] = [];
    // First pass: strictly extra duplicate copies (qty > 1) so user keeps 1 copy!
    for (const card of craftCandidates) {
      const qty = cardsMap[card.id] ?? 0;
      const duplicateExtras = Math.max(0, qty - 1);
      for (let i = 0; i < duplicateExtras && next.length < 3; i += 1) {
        next.push(card.id);
      }
      if (next.length >= 3) break;
    }
    // Second pass: if still < 3, top up with remaining owned copies of that tier
    if (next.length < 3) {
      const used: Record<string, number> = {};
      for (const id of next) used[id] = (used[id] ?? 0) + 1;
      for (const card of craftCandidates) {
        const avail = (cardsMap[card.id] ?? 0) - (used[card.id] ?? 0);
        for (let i = 0; i < avail && next.length < 3; i += 1) {
          next.push(card.id);
        }
        if (next.length >= 3) break;
      }
    }
    setCraftSlots(next.slice(0, 3));
  };

  const handleAddCraftCard = (cardId: string) => {
    if (craftSlots.length >= 3) return;
    const owned = cardsMap[cardId] ?? 0;
    const already = selectedCountById[cardId] ?? 0;
    if (already >= owned) return;
    setForgedResult(null);
    setCraftSlots((prev) => [...prev, cardId]);
  };

  const handleRemoveCraftSlotAt = (idx: number) => {
    setCraftSlots((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleExecuteCraft = async () => {
    if (crafting || craftSlots.length !== 3) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setCrafting(true);
    try {
      const res = await fetch("/moonys/api/album/craft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceRarity: craftSourceRarity,
          cardIds: [craftSlots[0], craftSlots[1], craftSlots[2]],
        }),
      });
      const data = (await res.json().catch(() => null)) as
        | (AlbumApiState & {
            error?: string;
            forgedCard?: AlbumCardDefinition & { isNew: boolean };
          })
        | null;

      if (!res.ok || !data?.ok || !data.forgedCard) {
        const msg = data?.error || "Không thể ghép thẻ bài lúc này.";
        setErrorMsg(msg);
        toast.error(msg);
        return;
      }

      applyApiSnapshot(data);
      setCraftSlots([]);
      setForgedResult(data.forgedCard);
      if (data.forgedCard.rarity === "legendary") {
        fireLegendaryConfetti();
      }
      const okMsg = `Ghép thành công lá [${RARITY_META[data.forgedCard.rarity].label}] ${data.forgedCard.name}.`;
      setSuccessMsg(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Mất kết nối máy chủ khi ghép thẻ.";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setCrafting(false);
    }
  };

  const filteredAlbumCards = useMemo(() => {
    return ALBUM_CARDS.filter((card) => {
      if (rarityFilter !== "all" && card.rarity !== rarityFilter) return false;
      if (ownedOnly && (cardsMap[card.id] ?? 0) <= 0) return false;
      return true;
    });
  }, [cardsMap, ownedOnly, rarityFilter]);

  const craftRarityMeta = RARITY_META[craftSourceRarity];
  const craftTargetMeta = craftRarityMeta.craftNextRarity
    ? RARITY_META[craftRarityMeta.craftNextRarity]
    : null;

  return (
    <div className="mx-auto grid w-full max-w-[1140px] gap-5 px-3.5 pt-4 sm:px-6">
      {/* 1. Hero Header & Collector Progress */}
      <section className="mapp-v2-glass-panel relative overflow-hidden p-5 sm:p-6">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full opacity-25 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(250,204,21,0.65) 0%, rgba(168,85,247,0.4) 60%, transparent 100%)",
          }}
        />

        <div className="relative z-10 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-purple-300/30 bg-purple-500/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-purple-100">
                <BookOpen size={12.5} />
                <span>Sổ Thẻ Bài Hologram · 24 Tuyệt Tác</span>
              </span>
              <Link
                href="/moonys/pass"
                className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500/25"
              >
                <Ticket size={12} />
                <span>Nhận Gói Miễn Phí từ Season Pass →</span>
              </Link>
            </div>

            <EditorialHeadline
              className="mt-2.5"
              title="Bộ Sưu Tập Thẻ Bài Ánh Trăng Moonys"
              subtitle="Xé gói thẻ tráng kim, lật mở hiệu ứng 3D Hologram, ghép 3 lá trùng lên bậc cao hơn và ghim 3 lá tâm đắc nhất lên hồ sơ công khai."
              titleClassName="text-xl sm:text-2xl"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="rounded-2xl border border-white/15 bg-black/35 px-3.5 py-2 text-xs">
              <span className="block text-[10.5px] text-purple-200/70">
                Số dư ví hiện tại
              </span>
              <strong className="mapp-mono mt-0.5 inline-flex items-center gap-1.5 text-sm font-extrabold text-amber-200">
                <Coins size={14} className="text-amber-300" />
                {infiniteBalance ? (
                  <span className="inline-flex items-center gap-1">
                    <InfinityIcon size={15} /> Vô hạn
                  </span>
                ) : (
                  <span>{wallet.toLocaleString("vi-VN")} MC</span>
                )}
              </strong>
            </div>

            <button
              type="button"
              onClick={() => {
                setErrorMsg(null);
                setForgedResult(null);
                setCraftOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-2xl border border-amber-300/45 bg-gradient-to-r from-amber-500/25 via-rose-500/25 to-purple-500/25 px-4 py-2.5 text-xs font-extrabold text-amber-100 shadow-lg transition hover:brightness-110"
            >
              <Flame size={15} className="text-amber-300" />
              <span>Ghép 3 Lá Trùng</span>
            </button>
          </div>
        </div>

        {/* Completion Progress Bar */}
        <div className="relative z-10 mt-4 grid gap-2 rounded-2xl border border-white/10 bg-[#120826]/70 p-3.5 sm:grid-cols-[1fr_auto] sm:items-center">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-white">
                Tiến độ Sổ Thẻ Bài:{" "}
                <strong className="mapp-mono text-amber-200">
                  {uniqueOwnedCount} / {ALBUM_CARDS.length}
                </strong>{" "}
                lá độc nhất ({completionPct}%)
              </span>
              <span className="mapp-mono text-[11px] text-purple-200/75">
                Tổng bản sao: {totalOwnedCopies} · Đã bóc: {packsOpened} gói
              </span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
              <motion.div
                className="h-full rounded-full"
                style={{
                  background:
                    "linear-gradient(90deg, #38BDF8 0%, #C084FC 52%, #FACC15 100%)",
                }}
                initial={false}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          </div>

          <Link
            href={`/moonys/u/${initialProfile.userId}`}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-500/25"
          >
            <Pin size={12.5} />
            <span>Đã ghim {pinnedCardIds.length}/3 lên Hồ sơ</span>
            <ExternalLink size={12} />
          </Link>
        </div>
      </section>

      {/* Feedback Notices */}
      <AnimatePresence>
        {errorMsg ? (
          <motion.div
            key="album-err"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs font-semibold text-rose-100"
          >
            <span>⚠️ {errorMsg}</span>
            <button
              type="button"
              onClick={() => setErrorMsg(null)}
              className="rounded-lg p-1 text-rose-200 hover:bg-white/10"
              aria-label="Đóng thông báo lỗi"
            >
              <X size={14} />
            </button>
          </motion.div>
        ) : null}

        {successMsg ? (
          <motion.div
            key="album-ok"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-4 py-3 text-xs font-semibold text-emerald-100"
          >
            <span>✨ {successMsg}</span>
            <button
              type="button"
              onClick={() => setSuccessMsg(null)}
              className="rounded-lg p-1 text-emerald-200 hover:bg-white/10"
              aria-label="Đóng thông báo"
            >
              <X size={14} />
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* 2. Interactive 4-Stage Booster Pack-Tear & 3D Flip Arena */}
      <section className="mapp-v2-glass-panel overflow-hidden p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <span className="eyebrow">ĐẤU TRƯỜNG BÓC GÓI THẺ 3D</span>
            <h2 className="m-0 mt-1 text-lg font-bold text-white">
              Xé Mép Gói Tráng Kim &amp; Lật Thẻ Nhân Phẩm
            </h2>
          </div>

          {/* Pack Type Switcher */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {(["moonlight", "starlight_vip"] as const).map((pk) => {
              const def = BOOSTER_PACKS[pk];
              const active = selectedPack === pk;
              const freeCount = freePacks[pk] ?? 0;
              return (
                <button
                  key={pk}
                  type="button"
                  disabled={stage !== "sealed_pack" || openingPack}
                  onClick={() => setSelectedPack(pk)}
                  className={`relative flex items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition ${
                    active
                      ? pk === "starlight_vip"
                        ? "border-amber-300/70 bg-amber-500/20 text-white shadow-[0_0_22px_rgba(250,204,21,0.2)]"
                        : "border-sky-300/70 bg-sky-500/20 text-white shadow-[0_0_20px_rgba(56,189,248,0.2)]"
                      : "border-white/12 bg-white/[0.04] text-purple-100/80 hover:bg-white/[0.08]"
                  } disabled:opacity-60`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold">
                      <span>{def.name}</span>
                      <span className="mapp-mono rounded-full bg-black/40 px-1.5 py-0.5 text-[10px]">
                        {def.cardCount} lá
                      </span>
                    </div>
                    <div className="mapp-mono mt-0.5 text-[11px] font-semibold tabular-nums text-[#E5C158]">
                      {freeCount > 0
                        ? `Miễn phí ×${freeCount}`
                        : `${def.cost.toLocaleString("vi-VN")} MC`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Stage Body */}
        <div className="mt-5 rounded-3xl border border-white/10 bg-[#0D061E]/85 p-4 sm:p-6">
          <AnimatePresence mode="wait">
            {stage === "sealed_pack" || stage === "tear_open" ? (
              <motion.div
                key="pack-sealed-stage"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.22 }}
                className="flex flex-col items-center justify-center py-3"
              >
                {/* Sealed Metallic Foil Booster Pack */}
                <div className="relative w-full max-w-[290px] select-none">
                  {/* Top Tearable Foil Strip */}
                  <motion.div
                    drag={
                      stage === "sealed_pack" && !openingPack ? "x" : false
                    }
                    dragConstraints={{ left: 0, right: 170 }}
                    dragElastic={0.18}
                    onDragEnd={(_, info) => {
                      if (info.offset.x > 60) {
                        void handleTearAndOpenPack();
                      }
                    }}
                    animate={
                      stage === "tear_open"
                        ? {
                            x: 240,
                            y: -34,
                            rotate: 15,
                            opacity: 0,
                          }
                        : { x: 0, y: 0, rotate: 0, opacity: 1 }
                    }
                    transition={{ duration: 0.44, ease: [0.22, 1, 0.36, 1] }}
                    onClick={() => void handleTearAndOpenPack()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        void handleTearAndOpenPack();
                      }
                    }}
                    aria-label="Kéo ngang hoặc bấm để xé mép gói thẻ"
                    className="relative z-20 flex cursor-grab items-center justify-between rounded-t-2xl border border-b-0 px-3.5 py-2.5 active:cursor-grabbing"
                    style={{
                      borderColor: `${activePackDef.accentHex}88`,
                      background: `linear-gradient(135deg, ${activePackDef.accentHex}44 0%, rgba(28, 15, 58, 0.95) 55%, ${activePackDef.secondaryHex}44 100%)`,
                    }}
                  >
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-white">
                      <Scissors
                        size={13}
                        style={{ color: activePackDef.accentHex }}
                      />
                      <span>Kéo ngang / Bấm để xé mép</span>
                    </span>
                    <span className="mapp-mono text-[10px] font-semibold text-[#E5C158]">
                      ---
                    </span>
                  </motion.div>

                  {/* Dotted Tear Perforation Line + Burst Glow */}
                  <div className="relative h-1.5 w-full overflow-visible bg-black/60">
                    <div className="h-full w-full border-t-2 border-dashed border-white/40" />
                    {stage === "tear_open" ? (
                      <motion.div
                        initial={{ opacity: 0, scaleX: 0.3 }}
                        animate={{ opacity: 1, scaleX: 1.15 }}
                        className="pointer-events-none absolute -top-3 inset-x-0 h-8 blur-md"
                        style={{
                          background: `radial-gradient(ellipse, #FFFFFF 0%, ${activePackDef.accentHex} 55%, transparent 80%)`,
                        }}
                      />
                    ) : null}
                  </div>

                  {/* Main Metallic Foil Pouch */}
                  <motion.div
                    whileHover={
                      prefersReduced || stage !== "sealed_pack"
                        ? undefined
                        : { y: -3 }
                    }
                    onClick={() => void handleTearAndOpenPack()}
                    className="relative cursor-pointer overflow-hidden rounded-b-3xl border p-5 text-center shadow-2xl"
                    style={{
                      borderColor: `${activePackDef.accentHex}75`,
                      background:
                        selectedPack === "starlight_vip"
                          ? "radial-gradient(circle at 50% 25%, rgba(250, 204, 21, 0.30) 0%, rgba(236, 72, 153, 0.18) 42%, rgba(16, 8, 36, 0.96) 85%)"
                          : "radial-gradient(circle at 50% 25%, rgba(56, 189, 248, 0.30) 0%, rgba(129, 140, 248, 0.18) 45%, rgba(14, 9, 34, 0.96) 85%)",
                      boxShadow: `0 22px 52px rgba(0, 0, 0, 0.65), 0 0 32px ${activePackDef.accentHex}2E`,
                    }}
                  >
                    {/* Foil diagonal sheen */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-30"
                      style={{
                        background:
                          "linear-gradient(125deg, transparent 22%, rgba(255,255,255,0.45) 48%, transparent 68%)",
                      }}
                    />

                    <div className="relative z-10 mx-auto grid h-20 w-20 place-items-center rounded-full border border-white/25 bg-black/35 shadow-inner">
                      <Layers
                        size={36}
                        style={{ color: activePackDef.accentHex }}
                      />
                    </div>

                    <h3 className="relative z-10 m-0 mt-3.5 text-lg font-extrabold text-white">
                      {activePackDef.name}
                    </h3>
                    <p className="relative z-10 m-0 mt-1 text-xs text-purple-100/80">
                      {activePackDef.subtitle}
                    </p>

                    {/* Rarity Drop Odds Mini Strip */}
                    <div className="relative z-10 mt-4 grid grid-cols-2 gap-1.5 text-[10.5px]">
                      {(
                        ["common", "rare", "epic", "legendary"] as CardRarity[]
                      ).map((rk) => {
                        const rm = RARITY_META[rk];
                        const pct =
                          selectedPack === "starlight_vip"
                            ? rm.dropVipPct
                            : rm.dropStandardPct;
                        return (
                          <div
                            key={rk}
                            className="flex items-center justify-between rounded-lg border border-white/10 bg-black/35 px-2 py-1"
                          >
                            <span style={{ color: rm.textHex }} className="font-bold">
                              {rm.label}
                            </span>
                            <span className="mapp-mono text-white/90">
                              {pct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                </div>

                {/* Primary Tear CTA Button (SlideToConfirm for 5M VIP Pack) */}
                <div className="mt-5 flex w-full max-w-[360px] flex-col items-center gap-2">
                  {selectedPack === "starlight_vip" &&
                  freeVoucherCount <= 0 &&
                  !infiniteBalance ? (
                    <SlideToConfirm
                      tone="gold"
                      label={`Kéo để xé ${activePackDef.name}`}
                      confirmedLabel="Đang niêm phong & bóc gói..."
                      costLabel={`${(activePackDef.cost / 1_000_000).toFixed(0)}M MC`}
                      loading={openingPack}
                      disabled={openingPack || stage !== "sealed_pack" || inDebt}
                      onConfirm={handleTearAndOpenPack}
                    />
                  ) : (
                    <button
                      type="button"
                      disabled={openingPack || stage !== "sealed_pack"}
                      onClick={() => void handleTearAndOpenPack()}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#B8A9FF]/35 bg-[#B8A9FF] px-6 py-3 text-sm font-semibold text-[#090A0F] shadow-lg transition duration-150 hover:bg-[#c8bcff] active:scale-[0.98] disabled:opacity-55"
                    >
                      {openingPack ? (
                        <>
                          <Loader2 size={16} strokeWidth={1.7} className="animate-spin" />
                          <span>Đang niêm phong &amp; bóc gói...</span>
                        </>
                      ) : freeVoucherCount > 0 ? (
                        <>
                          <Gift size={16} strokeWidth={1.7} />
                          <span className="tabular-nums">
                            Xé gói miễn phí (còn ×{freeVoucherCount})
                          </span>
                        </>
                      ) : (
                        <>
                          <Scissors size={16} strokeWidth={1.7} />
                          <span className="tabular-nums">
                            Xé {activePackDef.name} —{" "}
                            {infiniteBalance
                              ? "Miễn phí (Owner)"
                              : `${activePackDef.cost.toLocaleString("vi-VN")} MC`}
                          </span>
                        </>
                      )}
                    </button>
                  )}
                  <span className="text-[11px] text-[#8A8F98]">
                    Tỉ lệ rơi thẻ xử lý bằng CSPRNG trên máy chủ.
                  </span>
                </div>
              </motion.div>
            ) : (
              /* Stage 3 & 4: Dealt Face-Down -> 3D RotateY Flip Reveal */
              <motion.div
                key="pack-dealt-stage"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="grid gap-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-medium text-[#D5D7DE]">
                    {usedVoucherNotice ? (
                      <span className="mr-2 inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                        <Gift size={11} strokeWidth={1.6} />
                        <span>Đã dùng 1 gói thưởng Season Pass</span>
                      </span>
                    ) : null}
                    <span>
                      {allDealtFlipped
                        ? "Đã lật mở toàn bộ lá bài trong gói."
                        : "Chạm vào từng lá bài úp để lật mở."}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!allDealtFlipped ? (
                      <button
                        type="button"
                        onClick={handleFlipAll}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/45 bg-amber-500/20 px-3.5 py-1.5 text-xs font-bold text-amber-100 transition hover:bg-amber-500/30"
                      >
                        <Sparkles size={13.5} />
                        <span>Lật Mở Tất Cả</span>
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={handleResetArena}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
                    >
                      <Layers size={13.5} />
                      <span>Mở Gói Tiếp Theo</span>
                    </button>
                  </div>
                </div>

                {/* 3D Flip Dealt Cards Grid */}
                <div
                  className={`grid gap-3.5 ${
                    pulledCards.length === 5
                      ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5"
                      : "mx-auto w-full max-w-[780px] grid-cols-1 sm:grid-cols-3"
                  }`}
                >
                  {pulledCards.map((card, idx) => {
                    const isFlipped = Boolean(flippedSlots[card.slotIndex]);
                    const rMeta = RARITY_META[card.rarity];
                    const isHighRarity =
                      card.rarity === "legendary" || card.rarity === "epic";

                    return (
                      <motion.div
                        key={`pull-${card.slotIndex}-${card.id}`}
                        initial={
                          prefersReduced ? false : { opacity: 0, y: 26, scale: 0.94 }
                        }
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{
                          delay: prefersReduced ? 0 : idx * 0.08,
                          duration: 0.34,
                        }}
                        style={{ perspective: 1100 }}
                        className="h-[268px] w-full"
                      >
                        <motion.div
                          onClick={() =>
                            handleFlipCard(card.slotIndex, card.rarity)
                          }
                          animate={{ rotateY: isFlipped ? 0 : 180 }}
                          transition={
                            prefersReduced
                              ? { duration: 0.15 }
                              : {
                                  type: "spring",
                                  stiffness: 250,
                                  damping: 23,
                                }
                          }
                          style={{
                            transformStyle: "preserve-3d",
                          }}
                          className="relative h-full w-full cursor-pointer"
                        >
                          {/* CARD FRONT (0deg) */}
                          <div
                            style={{
                              backfaceVisibility: "hidden",
                              WebkitBackfaceVisibility: "hidden",
                            }}
                            className="absolute inset-0 h-full w-full"
                          >
                            <AlbumCardArtwork
                              card={card}
                              isNew={card.isNew}
                              quantity={cardsMap[card.id] ?? 1}
                            />
                          </div>

                          {/* CARD BACK (180deg) */}
                          <div
                            style={{
                              backfaceVisibility: "hidden",
                              WebkitBackfaceVisibility: "hidden",
                              transform: "rotateY(180deg)",
                              borderColor: isHighRarity
                                ? rMeta.borderHex
                                : "rgba(192, 132, 252, 0.38)",
                              boxShadow:
                                card.rarity === "legendary"
                                  ? "0 0 28px rgba(250, 204, 21, 0.45)"
                                  : card.rarity === "epic"
                                    ? "0 0 22px rgba(192, 132, 252, 0.35)"
                                    : undefined,
                            }}
                            className="absolute inset-0 flex h-full w-full flex-col items-center justify-center rounded-2xl border-2 bg-gradient-to-br from-[#1E103C] via-[#120828] to-[#261147] p-4 text-center"
                          >
                            <div
                              className="grid h-16 w-16 place-items-center rounded-full border border-white/20 bg-white/[0.06]"
                              style={{
                                boxShadow: `0 0 20px ${rMeta.borderHex}44`,
                              }}
                            >
                              <Sparkles
                                size={26}
                                style={{ color: rMeta.borderHex }}
                              />
                            </div>
                            <span className="mapp-mono mt-3 text-[11px] font-bold uppercase tracking-widest text-purple-200/80">
                              MOONYS CARD
                            </span>
                            <span
                              className="mt-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold"
                              style={{
                                background: rMeta.badgeBgRgba,
                                color: rMeta.textHex,
                              }}
                            >
                              Hào quang {rMeta.label}
                            </span>
                            <span className="mt-3 text-[11px] text-purple-200/65">
                              Bấm để lật mở ↻
                            </span>
                          </div>
                        </motion.div>
                      </motion.div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </section>

      {/* 3. Full 24-Card Collector Album Grid & Filters */}
      <section className="mapp-v2-glass-panel p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div>
            <span className="eyebrow">KHO LƯU TRỮ 24 LÁ BÀI</span>
            <h2 className="m-0 mt-1 text-lg font-bold text-white">
              Sổ Thẻ Bài &amp; Ghim Trưng Bày Hồ Sơ
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <AnimatedTabs
              layoutId="album-rarity-filter"
              activeId={rarityFilter}
              onChange={(id) => setRarityFilter(id)}
              items={[
                { id: "all", label: "Tất cả", badge: 24 },
                { id: "common", label: "Thường", badge: 10 },
                { id: "rare", label: "Hiếm", badge: 7 },
                { id: "epic", label: "Sử Thi", badge: 5 },
                { id: "legendary", label: "Huyền Thoại", badge: 2 },
              ]}
            />

            <button
              type="button"
              onClick={() => setOwnedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition duration-150 active:scale-[0.98] ${
                ownedOnly
                  ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                  : "border-white/[0.08] bg-white/[0.03] text-[#8A8F98] hover:text-[#EDEDEF]"
              }`}
            >
              {ownedOnly ? <Check size={12.5} strokeWidth={1.8} /> : null}
              <span>Đã sở hữu</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-purple-200/70">
            <Loader2 size={20} className="mx-auto mb-2 animate-spin" />
            <span>Đang đồng bộ Sổ Thẻ Bài từ máy chủ Moonys...</span>
          </div>
        ) : filteredAlbumCards.length === 0 ? (
          <div className="py-10 text-center text-xs text-purple-200/70">
            Chưa có lá bài nào khớp bộ lọc này. Hãy bóc gói thẻ ở phía trên để khai mở bộ sưu tập!
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
            {filteredAlbumCards.map((card) => {
              const qty = cardsMap[card.id] ?? 0;
              const isPinned = pinnedCardIds.includes(card.id);
              return (
                <motion.div
                  key={card.id}
                  layoutId={
                    prefersReduced || qty <= 0
                      ? undefined
                      : `album-card-${card.id}`
                  }
                  onClick={() => {
                    if (qty > 0) setInspectCard(card);
                  }}
                  role={qty > 0 ? "button" : undefined}
                  tabIndex={qty > 0 ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (qty > 0 && (e.key === "Enter" || e.key === " ")) {
                      e.preventDefault();
                      setInspectCard(card);
                    }
                  }}
                  className={`h-[268px] ${qty > 0 ? "cursor-pointer transition-transform duration-150 hover:-translate-y-0.5" : ""}`}
                >
                  <AlbumCardArtwork
                    card={card}
                    quantity={qty}
                    locked={qty <= 0}
                    isPinned={isPinned}
                    onTogglePin={
                      qty > 0 ? () => void handleTogglePin(card.id) : undefined
                    }
                  />
                </motion.div>
              );
            })}
          </div>
        )}
      </section>

      {/* Morphing Card Inspection Modal (Motion Primitives layoutId) */}
      <MorphingDetailModal
        open={Boolean(inspectCard)}
        layoutId={inspectCard ? `album-card-${inspectCard.id}` : "album-card-none"}
        onClose={() => setInspectCard(null)}
        title={inspectCard?.name}
        subtitle={
          inspectCard
            ? `${RARITY_META[inspectCard.rarity].label} · Sở hữu ×${cardsMap[inspectCard.id] ?? 0}`
            : undefined
        }
      >
        {inspectCard ? (
          <div className="grid gap-4">
            <div className="mx-auto h-[300px] w-[240px]">
              <AlbumCardArtwork
                card={inspectCard}
                quantity={cardsMap[inspectCard.id] ?? 1}
                isPinned={pinnedCardIds.includes(inspectCard.id)}
              />
            </div>
            <p className="m-0 text-center text-xs leading-relaxed text-[#8A8F98]">
              {inspectCard.lore}
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => void handleTogglePin(inspectCard.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.05] px-4 py-2 text-xs font-medium text-[#EDEDEF] transition hover:bg-white/[0.1] active:scale-[0.98]"
              >
                <Pin size={13.5} strokeWidth={1.6} />
                <span>
                  {pinnedCardIds.includes(inspectCard.id)
                    ? "Bỏ ghim khỏi hồ sơ"
                    : "Ghim lên hồ sơ công khai"}
                </span>
              </button>
            </div>
          </div>
        ) : null}
      </MorphingDetailModal>

      {/* 4. Duplicate Forge / 3-to-1 Craft Responsive Drawer (Vaul on mobile) */}
      <MoonysResponsiveDrawer
        open={craftOpen}
        onOpenChange={(next) => {
          if (!crafting) setCraftOpen(next);
        }}
        title="Ghép 3 Lá Bài Cùng Bậc"
        subtitle="Lò rèn Tinh Tú · Đổi 3 lá cùng độ hiếm lấy 1 lá bậc kế tiếp"
        maxWidthClass="max-w-[680px]"
      >
        {/* Tier Selection Tabs */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {(["common", "rare", "epic"] as const).map((rk) => {
            const rm = RARITY_META[rk];
            const nextRm = RARITY_META[rm.craftNextRarity!];
            const active = craftSourceRarity === rk;
            return (
              <button
                key={rk}
                type="button"
                onClick={() => handleSwitchCraftRarity(rk)}
                className={`rounded-xl border p-3 text-left transition duration-150 active:scale-[0.98] ${
                  active
                    ? "border-[#E5C158]/45 border-t-[#E5C158]/70 bg-[#E5C158]/10 text-[#F4F5F7]"
                    : "border-white/[0.08] bg-white/[0.03] text-[#8A8F98] hover:text-[#EDEDEF]"
                }`}
              >
                <div className="text-xs font-semibold">
                  3× {rm.label} → 1×{" "}
                  <span style={{ color: nextRm.textHex }}>{nextRm.label}</span>
                </div>
                <div className="mapp-mono mt-1 text-[11px] tabular-nums text-[#E5C158]">
                  Phí: {(rm.craftFeeMoonCoin ?? 0).toLocaleString("vi-VN")} MC
                </div>
              </button>
            );
          })}
        </div>

        {/* Forged Card Result Showcase */}
        {forgedResult ? (
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-[#E5C158]/35 bg-[#E5C158]/10 p-4 text-center">
            <span className="text-xs font-semibold text-[#E5C158]">
              Đã rèn thành công lá bậc {RARITY_META[forgedResult.rarity].label}:
            </span>
            <div className="mt-3 h-[256px] w-[220px]">
              <AlbumCardArtwork
                card={forgedResult}
                isNew={forgedResult.isNew}
                quantity={cardsMap[forgedResult.id] ?? 1}
              />
            </div>
          </div>
        ) : null}

        {/* 3 Burn Slots + Auto-pick button */}
        <div className="mt-4 rounded-xl border border-white/[0.07] bg-[#090A10]/85 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold tabular-nums text-[#F4F5F7]">
              Đã chọn {craftSlots.length} / 3 lá bậc {craftRarityMeta.label}
            </span>
            <button
              type="button"
              onClick={handleAutoFillDuplicates}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-[#EDEDEF] transition hover:bg-white/[0.08] active:scale-[0.98]"
            >
              <Wand2 size={12.5} strokeWidth={1.6} className="text-[#B8A9FF]" />
              <span>Tự chọn nhanh 3 lá trùng</span>
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((slotIdx) => {
              const cid = craftSlots[slotIdx];
              const def = cid ? ALBUM_CARD_BY_ID[cid] : null;
              return (
                <div
                  key={slotIdx}
                  className="flex min-h-[74px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.14] bg-white/[0.02] p-2 text-center"
                >
                  {def ? (
                    <>
                      <span className="line-clamp-1 text-xs font-semibold text-[#F4F5F7]">
                        {def.name}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCraftSlotAt(slotIdx)}
                        className="mt-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-200 hover:bg-rose-500/35"
                      >
                        Bỏ chọn
                      </button>
                    </>
                  ) : (
                    <span className="text-[11px] text-[#8A8F98]">
                      Ô nguyên liệu #{slotIdx + 1}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Owned Candidates Picker */}
        <div className="mt-4">
          <div className="mb-2 text-xs font-medium text-[#8A8F98]">
            Thẻ {craftRarityMeta.label} đang sở hữu (bấm + để đưa vào lò rèn):
          </div>
          {craftCandidates.length === 0 ? (
            <p className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-center text-xs text-[#8A8F98]">
              Chưa có lá bài bậc {craftRarityMeta.label} nào trong sổ.
            </p>
          ) : (
            <div className="grid max-h-[210px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {craftCandidates.map((card) => {
                const owned = cardsMap[card.id] ?? 0;
                const used = selectedCountById[card.id] ?? 0;
                const remain = owned - used;
                return (
                  <div
                    key={card.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#F4F5F7]">
                        #{String(card.number).padStart(2, "0")} {card.name}
                      </div>
                      <div className="mapp-mono text-[10.5px] tabular-nums text-[#8A8F98]">
                        Có: ×{owned} · còn chọn ×{remain}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={remain <= 0 || craftSlots.length >= 3}
                      onClick={() => handleAddCraftCard(card.id)}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#E5C158]/35 bg-[#E5C158]/15 text-[#E5C158] transition hover:bg-[#E5C158]/25 active:scale-[0.96] disabled:opacity-35"
                      aria-label={`Thêm ${card.name} vào ô ghép`}
                    >
                      <Plus size={14} strokeWidth={1.7} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Execute Craft Footer (SlideToConfirm when fee >= 2,000,000 MC) */}
        <div className="mt-5 flex flex-col gap-3 border-t border-white/[0.07] pt-4">
          <div className="flex items-center justify-between text-xs text-[#8A8F98]">
            <span>Phí ghép</span>
            <strong className="mapp-mono tabular-nums text-[#E5C158]">
              {infiniteBalance
                ? "Miễn phí (Owner)"
                : `${(craftRarityMeta.craftFeeMoonCoin ?? 0).toLocaleString("vi-VN")} MC`}
            </strong>
          </div>

          {(craftRarityMeta.craftFeeMoonCoin ?? 0) >= 2_000_000 && !infiniteBalance ? (
            <SlideToConfirm
              tone="gold"
              label={`Kéo để ghép 1 lá ${craftTargetMeta?.label ?? ""}`}
              confirmedLabel="Đang rèn thẻ..."
              costLabel={`${((craftRarityMeta.craftFeeMoonCoin ?? 0) / 1_000_000).toFixed(0)}M MC`}
              loading={crafting}
              disabled={
                crafting ||
                craftSlots.length !== 3 ||
                (inDebt && !infiniteBalance)
              }
              onConfirm={handleExecuteCraft}
            />
          ) : (
            <button
              type="button"
              disabled={
                crafting ||
                craftSlots.length !== 3 ||
                (inDebt && !infiniteBalance)
              }
              onClick={() => void handleExecuteCraft()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#B8A9FF] px-5 py-2.5 text-xs font-semibold text-[#090A0F] transition duration-150 hover:bg-[#c8bcff] active:scale-[0.98] disabled:opacity-45"
            >
              {crafting ? (
                <>
                  <Loader2 size={14} strokeWidth={1.7} className="animate-spin" />
                  <span>Đang rèn thẻ...</span>
                </>
              ) : (
                <>
                  <Flame size={14} strokeWidth={1.7} />
                  <span>
                    Xác nhận ghép 1 lá {craftTargetMeta?.label ?? ""}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </MoonysResponsiveDrawer>
    </div>
  );
}
