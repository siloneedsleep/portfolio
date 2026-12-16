"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  CheckCircle2,
  Coins,
  Crown,
  ExternalLink,
  Flame,
  Gem,
  Infinity as InfinityIcon,
  PencilLine,
  RotateCcw,
  ShieldAlert,
  Swords,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Link from "next/link";
import React, {
  FormEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { toast } from "sonner";
import {
  TransformComponent,
  TransformWrapper,
  useControls,
} from "react-zoom-pan-pinch";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { AnimatedNumber } from "./animated-number";
import { EditorialHeadline } from "./EditorialHeadline";
import { SlideToConfirm } from "./SlideToConfirm";
import {
  computeNextTakeoverPrice,
  formatTileId,
  getMonumentTileZone,
  MONUMENT_ACCENTS,
  MONUMENT_ZONES,
  type MonumentAccentKey,
  type MonumentTileView,
} from "./monument-catalog";

function buildEmptyGrid(): MonumentTileView[] {
  const list: MonumentTileView[] = [];
  for (let row = 0; row < 10; row += 1) {
    for (let col = 0; col < 10; col += 1) {
      const zone = getMonumentTileZone(row, col);
      const zMeta = MONUMENT_ZONES[zone];
      list.push({
        tileId: formatTileId(row, col),
        row,
        col,
        coordLabel: `${String.fromCharCode(65 + row)}${col + 1}`,
        zone,
        zoneLabel: zMeta.label,
        basePrice: zMeta.basePrice,
        currentPrice: zMeta.basePrice,
        actionCost: zMeta.basePrice,
        version: 0,
        ownerId: null,
        ownerName: null,
        ownerAvatarUrl: null,
        accentColor:
          zone === "crown_core"
            ? "gold"
            : zone === "inner_ring"
              ? "cyan"
              : "violet",
        quote: null,
        takeoverCount: 0,
        updatedAt: null,
      });
    }
  }
  return list;
}

function MonumentZoomControls() {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div className="absolute right-3 top-3 z-20 flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0D061E]/88 p-1 shadow-lg backdrop-blur-xl">
      <button
        type="button"
        onClick={() => zoomIn(0.35)}
        aria-label="Phóng to tường pha lê"
        className="grid h-8 w-8 place-items-center rounded-full text-purple-100 transition hover:bg-white/10"
      >
        <ZoomIn size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={() => zoomOut(0.35)}
        aria-label="Thu nhỏ tường pha lê"
        className="grid h-8 w-8 place-items-center rounded-full text-purple-100 transition hover:bg-white/10"
      >
        <ZoomOut size={15} strokeWidth={1.8} />
      </button>
      <button
        type="button"
        onClick={() => resetTransform()}
        aria-label="Đặt lại khung nhìn"
        className="inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-semibold text-purple-100 transition hover:bg-white/10"
      >
        <RotateCcw size={13} strokeWidth={1.8} />
        <span>Đặt lại</span>
      </button>
    </div>
  );
}

export function CrystalMonumentHub({
  initialProfile,
}: {
  initialProfile: LiveUserProfile;
}) {
  const prefersReduced = useReducedMotion();

  const [wallet, setWallet] = useState<number>(initialProfile.wallet);
  const [infiniteBalance, setInfiniteBalance] = useState<boolean>(
    initialProfile.infiniteBalance,
  );
  const [inDebt, setInDebt] = useState<boolean>(initialProfile.inDebt);

  const [tiles, setTiles] = useState<MonumentTileView[]>(() =>
    buildEmptyGrid(),
  );
  const [claimedCount, setClaimedCount] = useState<number>(0);
  const [totalEngraved, setTotalEngraved] = useState<number>(0);
  const [totalBurned, setTotalBurned] = useState<number>(0);

  const [selectedTileId, setSelectedTileId] = useState<string>("r4_c4");
  const [hoveredTileId, setHoveredTileId] = useState<string | null>(null);

  const [accentColor, setAccentColor] = useState<MonumentAccentKey>("gold");
  const [quote, setQuote] = useState<string>("");

  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string>("");
  const [notice, setNotice] = useState<string>("");

  const isEconomyBanned = initialProfile.botBan?.scope === "economy";

  const fetchWall = useCallback(async () => {
    try {
      const res = await fetch("/moonys/api/monument", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        wallet?: number;
        infiniteBalance?: boolean;
        inDebt?: boolean;
        tiles?: MonumentTileView[];
        claimedCount?: number;
        totalEngravedMoonCoin?: number;
        totalBurnedMoonCoin?: number;
      };
      if (!data.ok) return;
      if (typeof data.wallet === "number") setWallet(data.wallet);
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (typeof data.inDebt === "boolean") setInDebt(data.inDebt);
      if (Array.isArray(data.tiles) && data.tiles.length === 100) {
        setTiles(data.tiles);
      }
      if (typeof data.claimedCount === "number") {
        setClaimedCount(data.claimedCount);
      }
      if (typeof data.totalEngravedMoonCoin === "number") {
        setTotalEngraved(data.totalEngravedMoonCoin);
      }
      if (typeof data.totalBurnedMoonCoin === "number") {
        setTotalBurned(data.totalBurnedMoonCoin);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchWall();
  }, [fetchWall]);

  const tileById = useMemo(() => {
    const map = new Map<string, MonumentTileView>();
    for (const t of tiles) map.set(t.tileId, t);
    return map;
  }, [tiles]);

  const selectedTile = tileById.get(selectedTileId) ?? tiles[44];
  const hoveredTile = hoveredTileId ? tileById.get(hoveredTileId) ?? null : null;
  const isOwnedByMe = selectedTile.ownerId === initialProfile.userId;
  const isOwnedByOther =
    Boolean(selectedTile.ownerId) && !isOwnedByMe;

  // Sync editor inputs when clicking a different tile
  useEffect(() => {
    setError("");
    setNotice("");
    if (selectedTile.ownerId === initialProfile.userId) {
      setAccentColor(selectedTile.accentColor);
      setQuote(selectedTile.quote || "");
    } else {
      setAccentColor(
        selectedTile.zone === "crown_core"
          ? "gold"
          : selectedTile.zone === "inner_ring"
            ? "cyan"
            : "violet",
      );
      setQuote("");
    }
  }, [
    initialProfile.userId,
    selectedTile.accentColor,
    selectedTile.ownerId,
    selectedTile.quote,
    selectedTile.tileId,
    selectedTile.zone,
  ]);

  const fireClaimConfetti = useCallback(
    (hex: string) => {
      if (prefersReduced) return;
      try {
        const launch = confetti.create(undefined, {
          resize: true,
          useWorker: true,
        });
        void launch({
          particleCount: 55,
          spread: 68,
          origin: { y: 0.6 },
          colors: [hex, "#FDE047", "#FFFFFF"],
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore worker errors
      }
    },
    [prefersReduced],
  );

  async function executeClaimOrTakeover() {
    if (submitting || inDebt || isEconomyBanned) return;
    if (!quote.trim()) {
      const msg = "Hãy nhập lời khắc danh vọng trước khi xác nhận.";
      setError(msg);
      toast.error(msg);
      return;
    }

    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/monument/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tileId: selectedTile.tileId,
          expectedVersion: selectedTile.version,
          accentColor,
          quote,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        isTakeover?: boolean;
        coordLabel?: string;
        wallet?: number;
        infiniteBalance?: boolean;
        tiles?: MonumentTileView[];
        claimedCount?: number;
        totalEngravedMoonCoin?: number;
        totalBurnedMoonCoin?: number;
      };

      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể khắc tên lên ô pha lê này.";
        setError(msg);
        toast.error(msg);
        if (res.status === 409) {
          void fetchWall();
        }
        return;
      }

      if (typeof data.wallet === "number") {
        setWallet(data.wallet);
        setInDebt(!data.infiniteBalance && data.wallet < 0);
      }
      if (typeof data.infiniteBalance === "boolean") {
        setInfiniteBalance(data.infiniteBalance);
      }
      if (Array.isArray(data.tiles)) setTiles(data.tiles);
      if (typeof data.claimedCount === "number") {
        setClaimedCount(data.claimedCount);
      }
      if (typeof data.totalEngravedMoonCoin === "number") {
        setTotalEngraved(data.totalEngravedMoonCoin);
      }
      if (typeof data.totalBurnedMoonCoin === "number") {
        setTotalBurned(data.totalBurnedMoonCoin);
      }

      fireClaimConfetti(MONUMENT_ACCENTS[accentColor].hex);
      const okMsg = data.isTakeover
        ? `Đã chiếm lĩnh ô ${data.coordLabel || selectedTile.coordLabel} (1.5×).`
        : `Đã khắc tên lên ô ${data.coordLabel || selectedTile.coordLabel}.`;
      setNotice(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối máy chủ Moonys. Vui lòng thử lại.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleClaimOrTakeover(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await executeClaimOrTakeover();
  }

  async function handleFreeCustomize() {
    if (submitting || !isOwnedByMe) return;
    setSubmitting(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch("/moonys/api/monument/customize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tileId: selectedTile.tileId,
          accentColor,
          quote,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        tiles?: MonumentTileView[];
      };

      if (!res.ok || !data.ok) {
        const msg = data.error || "Không thể cập nhật lời khắc.";
        setError(msg);
        toast.error(msg);
        void fetchWall();
        return;
      }
      if (Array.isArray(data.tiles)) setTiles(data.tiles);
      const okMsg = `Đã cập nhật lời khắc cho ô ${selectedTile.coordLabel}.`;
      setNotice(okMsg);
      toast.success(okMsg);
    } catch {
      const msg = "Lỗi kết nối khi cập nhật ô pha lê.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  }

  const nextPriceAfterThisClaim = computeNextTakeoverPrice(
    selectedTile.actionCost,
    true,
    selectedTile.basePrice,
  );

  return (
    <div className="mx-auto w-full max-w-[1200px] pb-8">
      {/* Header */}
      <header className="mb-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <EditorialHeadline
            eyebrow="ĐÀI TƯỞNG NIỆM PHA LÊ 10×10"
            title="Tường Danh Vọng Vĩnh Cửu"
            subtitle={
              <>
                100 ô pha lê độc nhất toàn máy chủ Moonys. Khắc avatar và dấu ấn cá nhân,
                hoặc chi trả <strong className="text-zinc-200">1.5× giá hiện tại</strong> để
                chiếm lĩnh vị trí tại <strong className="text-zinc-200">Tâm Vương Miện 2×2</strong>.
              </>
            }
            titleClassName="text-2xl sm:text-3xl"
          />
        </div>

        <div className="rounded-2xl border border-purple-300/25 bg-[#140A2A]/80 px-4 py-2.5 backdrop-blur-xl">
          <span className="block text-[11px] text-purple-200/70">
            Số dư ví MoonCoin
          </span>
          <strong
            className="text-base"
            style={{
              color: inDebt
                ? "#FDA4AF"
                : infiniteBalance
                  ? "#FDE68A"
                  : "#FFFFFF",
            }}
          >
            {infiniteBalance ? (
              <span className="mapp-mono inline-flex items-center gap-1.5">
                <InfinityIcon size={16} strokeWidth={1.6} />
                <span>Vô hạn</span>
              </span>
            ) : (
              <AnimatedNumber value={wallet} suffix=" MC" />
            )}
          </strong>
        </div>
      </header>

      {/* Live Wall Stats Bar */}
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="mapp-v2-glass-panel flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-purple-300/25 bg-purple-500/15 text-purple-200">
            <Gem size={18} />
          </span>
          <div>
            <span className="block text-xs text-purple-200/70">
              Số ô đã có chủ
            </span>
            <strong className="mapp-mono text-lg tabular-nums text-white">
              <AnimatedNumber value={claimedCount} /> / 100 ô
            </strong>
          </div>
        </div>

        <div className="mapp-v2-glass-panel flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-amber-300/30 bg-amber-500/15 text-amber-200">
            <Crown size={18} strokeWidth={1.6} />
          </span>
          <div>
            <span className="block text-xs text-[#8A8F98]">
              Tổng MoonCoin đã khắc lên tường
            </span>
            <strong className="mapp-mono text-lg tabular-nums text-[#E5C158]">
              <AnimatedNumber value={totalEngraved} suffix=" MC" />
            </strong>
          </div>
        </div>

        <div className="mapp-v2-glass-panel flex items-center gap-3 p-4">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-rose-300/30 bg-rose-500/15 text-rose-200">
            <Flame size={18} strokeWidth={1.6} />
          </span>
          <div>
            <span className="block text-xs text-[#8A8F98]">
              MoonCoin đã đốt vĩnh viễn
            </span>
            <strong className="mapp-mono text-lg tabular-nums text-rose-200">
              <AnimatedNumber value={totalBurned} suffix=" MC" />
            </strong>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout: 10x10 Zoomable Crystal Grid + Claim/Takeover Side Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_360px]">
        {/* LEFT: 10x10 CRYSTAL WALL */}
        <section className="mapp-v2-glass-panel relative overflow-hidden p-0">
          {/* Zone Legend Top Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#0D061D]/85 px-4 py-2.5 pr-36 text-[11px]">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-amber-200">
                <span className="h-2.5 w-2.5 rounded-sm border border-amber-300 bg-amber-400/40" />
                <span>Tâm 2×2 (15M)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-sky-200">
                <span className="h-2.5 w-2.5 rounded-sm border border-sky-300 bg-sky-400/30" />
                <span>Vòng Trong (5M)</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-purple-200">
                <span className="h-2.5 w-2.5 rounded-sm border border-purple-300/60 bg-purple-400/20" />
                <span>Viền Ngoài (2M)</span>
              </span>
            </div>
          </div>

          <div
            data-lenis-prevent
            className="relative min-h-[380px] sm:min-h-[520px]"
          >
            <TransformWrapper
              initialScale={1}
              minScale={0.78}
              maxScale={2.6}
              centerOnInit
              wheel={{ step: 0.12 }}
              pinch={{ step: 5 }}
            >
              <MonumentZoomControls />
              <TransformComponent
                wrapperStyle={{
                  width: "100%",
                  height: "100%",
                  minHeight: "380px",
                }}
                contentStyle={{
                  width: "100%",
                  display: "flex",
                  justifyContent: "center",
                  padding: "18px",
                }}
              >
                <div
                  className="grid aspect-square w-full max-w-[540px] select-none grid-cols-10 gap-1.5 rounded-2xl border border-white/12 bg-[#090415]/90 p-2.5 shadow-2xl"
                  role="grid"
                  aria-label="Tường Danh Vọng Pha Lê 10x10"
                >
                  {tiles.map((tile) => {
                    const isSelected = tile.tileId === selectedTileId;
                    const isCrown = tile.zone === "crown_core";
                    const isInner = tile.zone === "inner_ring";
                    const accent = MONUMENT_ACCENTS[tile.accentColor];
                    const isClaimed = Boolean(tile.ownerId);

                    return (
                      <button
                        key={tile.tileId}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTileId(tile.tileId);
                        }}
                        onPointerEnter={() => setHoveredTileId(tile.tileId)}
                        onPointerLeave={() =>
                          setHoveredTileId((curr) =>
                            curr === tile.tileId ? null : curr,
                          )
                        }
                        aria-label={`Ô ${tile.coordLabel} — ${tile.ownerName ? `Chủ sở hữu ${tile.ownerName}` : "Chưa có chủ"}`}
                        className={`group relative flex aspect-square items-center justify-center overflow-hidden rounded-lg border transition ${
                          isCrown && !isClaimed ? "animate-pulse" : ""
                        }`}
                        style={{
                          borderColor: isSelected
                            ? "#FFFFFF"
                            : isClaimed
                              ? accent.hex
                              : isCrown
                                ? "rgba(250, 204, 21, 0.72)"
                                : isInner
                                  ? "rgba(56, 189, 248, 0.32)"
                                  : "rgba(192, 132, 252, 0.18)",
                          borderWidth: isSelected || isCrown ? 2 : 1,
                          background: isClaimed
                            ? accent.bgRgba
                            : isCrown
                              ? "linear-gradient(135deg, rgba(245, 158, 11, 0.20), rgba(168, 85, 247, 0.12))"
                              : isInner
                                ? "rgba(14, 165, 233, 0.08)"
                                : "rgba(255, 255, 255, 0.03)",
                          boxShadow: isSelected
                            ? `0 0 16px ${accent.glowRgba}`
                            : isCrown
                              ? "0 0 12px rgba(250, 204, 21, 0.25)"
                              : undefined,
                        }}
                      >
                        {isClaimed && tile.ownerAvatarUrl ? (
                          <>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={tile.ownerAvatarUrl}
                              alt=""
                              className="h-full w-full object-cover opacity-90 transition group-hover:scale-105 group-hover:opacity-100"
                            />
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0"
                              style={{
                                boxShadow: `inset 0 0 10px ${accent.glowRgba}`,
                              }}
                            />
                            {isCrown ? (
                              <span className="pointer-events-none absolute right-0.5 top-0.5 rounded-full bg-black/65 p-0.5 text-amber-300">
                                <Crown size={9} />
                              </span>
                            ) : null}
                          </>
                        ) : (
                          <span className="mapp-mono flex flex-col items-center text-[9px] font-bold leading-none text-purple-200/55">
                            {isCrown ? (
                              <Crown
                                size={12}
                                className="mb-0.5 text-amber-300"
                              />
                            ) : null}
                            <span>{tile.coordLabel}</span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </TransformComponent>
            </TransformWrapper>
          </div>

          {/* Live Hover / Touch Quick Preview Bar */}
          <div className="flex min-h-[44px] flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#0D061D]/90 px-4 py-2 text-xs">
            {hoveredTile ? (
              <>
                <div className="flex min-w-0 items-center gap-2">
                  <span className="mapp-mono rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-bold text-amber-200">
                    {hoveredTile.coordLabel}
                  </span>
                  {hoveredTile.ownerName ? (
                    <span className="truncate text-purple-100">
                      <strong className="text-white">
                        {hoveredTile.ownerName}
                      </strong>
                      {hoveredTile.quote ? ` — “${hoveredTile.quote}”` : ""}
                    </span>
                  ) : (
                    <span className="text-purple-200/75">
                      Ô trống ({hoveredTile.zoneLabel}) — Sẵn sàng khắc tên!
                    </span>
                  )}
                </div>
                <span className="mapp-mono shrink-0 font-bold text-amber-200">
                  {hoveredTile.ownerId ? "Chiếm 1.5×: " : "Giá gốc: "}
                  {hoveredTile.actionCost.toLocaleString("vi-VN")} MC
                </span>
              </>
            ) : (
              <span className="text-purple-200/65">
                Chạm hoặc rê chuột vào từng ô pha lê để xem chủ nhân, lời khắc
                và giá chiếm lĩnh 1.5×.
              </span>
            )}
          </div>
        </section>

        {/* RIGHT: CLAIM / 1.5x TAKEOVER / CUSTOMIZE INSPECTOR */}
        <aside className="mapp-v2-glass-panel flex flex-col justify-between gap-4 p-5">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-purple-200/70">
                  {selectedTile.zoneLabel}
                </span>
                <h2 className="m-0 mt-0.5 flex items-center gap-2 text-xl font-extrabold text-white">
                  <span>Ô Pha Lê {selectedTile.coordLabel}</span>
                  {selectedTile.zone === "crown_core" ? (
                    <Crown size={18} className="text-amber-300" />
                  ) : null}
                </h2>
              </div>

              <span className="mapp-mono rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] text-purple-200">
                v{selectedTile.version} · {selectedTile.takeoverCount} lần chiếm
              </span>
            </div>

            {/* Current Owner Showcase */}
            <div className="mt-3.5 rounded-2xl border border-white/12 bg-black/30 p-3.5">
              {selectedTile.ownerId ? (
                <div className="grid gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          selectedTile.ownerAvatarUrl ||
                          "https://cdn.discordapp.com/embed/avatars/0.png"
                        }
                        alt=""
                        width={38}
                        height={38}
                        className="h-9 w-9 shrink-0 rounded-full border border-white/25 object-cover"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">
                          {selectedTile.ownerName}
                        </div>
                        <div className="text-[11px] text-purple-200/65">
                          {isOwnedByMe
                            ? "Đang thuộc sở hữu của bạn"
                            : "Chủ sở hữu hiện tại"}
                        </div>
                      </div>
                    </div>

                    <Link
                      href={`/moonys/u/${selectedTile.ownerId}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1.5 text-[11px] font-semibold text-purple-100 transition hover:bg-white/[0.14]"
                    >
                      <span>Hồ sơ</span>
                      <ExternalLink size={11.5} />
                    </Link>
                  </div>

                  {selectedTile.quote ? (
                    <blockquote
                      className="m-0 rounded-xl border-l-2 bg-white/[0.04] px-3 py-2 text-xs italic text-purple-100"
                      style={{
                        borderColor:
                          MONUMENT_ACCENTS[selectedTile.accentColor].hex,
                      }}
                    >
                      “{selectedTile.quote}”
                    </blockquote>
                  ) : null}
                </div>
              ) : (
                <div className="text-xs text-purple-200/80">
                  Ô pha lê này hiện <strong>chưa có chủ nhân</strong>. Khắc tên
                  ngay với mức giá khởi điểm{" "}
                  <strong className="mapp-mono text-amber-200">
                    {selectedTile.basePrice.toLocaleString("vi-VN")} MC
                  </strong>
                  !
                </div>
              )}
            </div>

            {/* Pricing Breakdown */}
            <div className="mt-3.5 grid gap-1.5 rounded-xl border border-white/10 bg-[#0E0720]/75 p-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-purple-200/70">
                  {selectedTile.ownerId
                    ? "Giá trị định giá hiện tại:"
                    : "Giá khởi điểm vùng:"}
                </span>
                <strong className="mapp-mono text-white">
                  {selectedTile.currentPrice.toLocaleString("vi-VN")} MC
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-purple-200/70">
                  {selectedTile.ownerId
                    ? "Chi phí chiếm lĩnh (1.5×):"
                    : "Chi phí mở khóa đầu tiên:"}
                </span>
                <strong className="mapp-mono text-sm text-amber-200">
                  {selectedTile.actionCost.toLocaleString("vi-VN")} MC
                </strong>
              </div>
              <div className="flex items-center justify-between text-[11px] text-purple-200/60">
                <span>Giá bảo vệ sau khi bạn sở hữu:</span>
                <span className="mapp-mono text-emerald-300">
                  {nextPriceAfterThisClaim.toLocaleString("vi-VN")} MC
                </span>
              </div>
              {isOwnedByOther ? (
                <div className="mt-1 border-t border-white/10 pt-1.5 text-[11px] text-purple-200/65">
                  Cơ chế đốt xu: <strong>80% đốt vĩnh viễn</strong> khỏi lưu
                  thông · <strong>20% hoàn trả</strong> chủ cũ.
                </div>
              ) : null}
            </div>

            {/* Customization Form */}
            <form
              id="monument-claim-form"
              onSubmit={handleClaimOrTakeover}
              className="mt-4 grid gap-3"
            >
              <div>
                <span className="mb-1.5 block text-xs font-semibold text-purple-200/80">
                  Màu hào quang pha lê
                </span>
                <div className="grid grid-cols-5 gap-1.5">
                  {(
                    Object.keys(MONUMENT_ACCENTS) as MonumentAccentKey[]
                  ).map((aKey) => {
                    const acc = MONUMENT_ACCENTS[aKey];
                    const active = accentColor === aKey;
                    return (
                      <button
                        key={aKey}
                        type="button"
                        onClick={() => setAccentColor(aKey)}
                        className="flex flex-col items-center gap-1 rounded-xl border py-2 text-[11px] font-bold transition"
                        style={{
                          borderColor: active
                            ? acc.hex
                            : "rgba(255, 255, 255, 0.12)",
                          background: active
                            ? acc.bgRgba
                            : "rgba(255, 255, 255, 0.04)",
                          color: active ? "#FFFFFF" : "#E2E8F0",
                        }}
                      >
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{
                            backgroundColor: acc.hex,
                            boxShadow: `0 0 8px ${acc.hex}`,
                          }}
                        />
                        <span>{acc.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <label
                    htmlFor="mny-monument-quote"
                    className="font-semibold text-purple-200/80"
                  >
                    Lời khắc danh vọng
                  </label>
                  <span className="mapp-mono text-[11px] text-purple-200/60">
                    {quote.length}/60
                  </span>
                </div>
                <input
                  id="mny-monument-quote"
                  type="text"
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                  maxLength={60}
                  required
                  placeholder="Dấu ấn huyền thoại dưới ánh trăng..."
                  className="w-full rounded-xl border border-purple-300/25 bg-[#0E0720]/85 px-3 py-2.5 text-xs text-white outline-none focus:border-purple-400"
                />
              </div>
            </form>
          </div>

          {/* Alerts & Action Buttons */}
          <div className="grid gap-2.5 border-t border-white/10 pt-3">
            <AnimatePresence>
              {error ? (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 p-2.5 text-xs text-rose-100"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </motion.div>
              ) : null}

              {notice ? (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 p-2.5 text-xs text-emerald-100"
                >
                  <CheckCircle2
                    size={14}
                    className="mt-0.5 shrink-0 text-emerald-300"
                  />
                  <span>{notice}</span>
                </motion.div>
              ) : null}
            </AnimatePresence>

            {isOwnedByMe ? (
              <div className="grid gap-2">
                <button
                  type="button"
                  disabled={submitting || !quote.trim()}
                  onClick={() => void handleFreeCustomize()}
                  className="mapp-btn w-full justify-center text-white"
                  style={{
                    minBlockSize: 46,
                    fontSize: 13.5,
                    fontWeight: 700,
                    background: "linear-gradient(135deg, #059669, #10b981)",
                  }}
                >
                  <PencilLine size={15} />
                  <span>
                    {submitting
                      ? "Đang lưu..."
                      : "Cập Nhật Lời Khắc & Màu (0 MC)"}
                  </span>
                </button>

                <button
                  type="submit"
                  form="monument-claim-form"
                  disabled={
                    loading ||
                    submitting ||
                    !quote.trim() ||
                    inDebt ||
                    isEconomyBanned
                  }
                  className="mapp-btn w-full justify-center border border-amber-300/35 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25"
                  style={{ minBlockSize: 44, fontSize: 12.5, fontWeight: 700 }}
                >
                  <ShieldAlert size={14} />
                  <span>
                    Gia Cố Giá Phòng Thủ 1.5× (
                    {selectedTile.actionCost.toLocaleString("vi-VN")} MC)
                  </span>
                </button>
              </div>
            ) : (
              <SlideToConfirm
                tone={isOwnedByOther ? "gold" : "lavender"}
                label={
                  inDebt
                    ? "Đang âm nợ — Không thể chiếm ô"
                    : isOwnedByOther
                      ? `Kéo để chiếm lĩnh ${selectedTile.coordLabel} (1.5×)`
                      : `Kéo để khắc tên ô ${selectedTile.coordLabel}`
                }
                confirmedLabel={
                  isOwnedByOther ? "Đang chiếm lĩnh..." : "Đang khắc pha lê..."
                }
                costLabel={
                  infiniteBalance
                    ? "Owner"
                    : `${(selectedTile.actionCost / 1_000_000).toFixed(1).replace(/\.0$/, "")}M MC`
                }
                loading={submitting}
                disabled={
                  loading ||
                  submitting ||
                  !quote.trim() ||
                  inDebt ||
                  isEconomyBanned
                }
                onConfirm={executeClaimOrTakeover}
              />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
