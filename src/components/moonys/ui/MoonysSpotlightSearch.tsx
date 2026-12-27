"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BookOpen,
  CircleDot,
  Compass,
  CornerDownLeft,
  Crown,
  Disc3,
  Gamepad2,
  Gem,
  Gift,
  Grid3x3,
  Hash,
  Home,
  Layers,
  Radio,
  Search,
  Shield,
  Sparkles,
  Ticket,
  Trophy,
  UserRound,
  X,
  type LucideIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

interface SpotlightMember {
  userId: string;
  displayName: string;
  avatarUrl: string;
}

interface SpotlightItem {
  id: string;
  group: "pages" | "members";
  label: string;
  sub: string;
  href: string;
  icon?: LucideIcon;
  avatarUrl?: string;
}

let cachedMembersMemory: SpotlightMember[] | null = null;

export interface MoonysSpotlightSearchProps {
  open: boolean;
  onClose: () => void;
  userId: string;
  isAdmin: boolean;
}

/**
 * MoonysSpotlightSearch — Global Spotlight Command Palette (Cmd+K / Ctrl+K)
 * with keyboard navigation (ArrowUp, ArrowDown, Enter, Esc), quick game/page jumps,
 * and instant Discord ID / member profile lookup.
 */
export function MoonysSpotlightSearch({
  open,
  onClose,
  userId,
  isAdmin,
}: MoonysSpotlightSearchProps) {
  const router = useRouter();
  const prefersReduced = useReducedMotion();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [members, setMembers] = useState<SpotlightMember[]>(() => cachedMembersMemory ?? []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSelectedIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);

    if (cachedMembersMemory) return;
    let cancelled = false;
    fetch("/moonys/api/leaderboard", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          payload: {
            mooncoin?: Array<{ userId: string; displayName: string; avatarUrl: string }>;
            level?: Array<{ userId: string; displayName: string; avatarUrl: string }>;
          } | null,
        ) => {
          if (cancelled || !payload) return;
          const map = new Map<string, SpotlightMember>();
          for (const row of [...(payload.mooncoin ?? []), ...(payload.level ?? [])]) {
            if (row.userId && !map.has(row.userId)) {
              map.set(row.userId, {
                userId: row.userId,
                displayName: row.displayName,
                avatarUrl: row.avatarUrl,
              });
            }
          }
          const list = Array.from(map.values());
          cachedMembersMemory = list;
          setMembers(list);
        },
      )
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [open]);

  const items = useMemo<SpotlightItem[]>(() => {
    const pages: SpotlightItem[] = [
      { id: "home", group: "pages", label: "Trang Chủ", sub: "Ví MoonCoin, điểm danh & tổng quan", href: "/moonys", icon: Home },
      { id: "uno", group: "pages", label: "UNO Cổ Điển", sub: "Bàn bài 108 lá, 1:1, 2v2 & Bot AI", href: "/moonys/games/uno", icon: Layers },
      { id: "chess", group: "pages", label: "Cờ Vua", sub: "Luật FIDE & bảng xếp hạng Elo", href: "/moonys/games/chess", icon: Crown },
      { id: "caro", group: "pages", label: "Cờ Caro", sub: "Bàn 15×15 đấu người & máy", href: "/moonys/games/caro", icon: Grid3x3 },
      { id: "c4", group: "pages", label: "Nối 4", sub: "Khung 7×6 chiến thuật nhanh", href: "/moonys/games/connect4", icon: CircleDot },
      { id: "2048", group: "pages", label: "2048", sub: "Ghép ô nhận thưởng MoonCoin", href: "/moonys/games/2048", icon: Hash },
      { id: "games", group: "pages", label: "Kho Trò Chơi", sub: "Tất cả phòng game Moonys", href: "/moonys/games", icon: Gamepad2 },
      { id: "tet", group: "pages", label: "Sự Kiện Tết", sub: "Lì xì, Gieo quẻ & Lời chúc", href: "/moonys/tet", icon: Sparkles },
      { id: "redeem", group: "pages", label: "Kho Giftcode", sub: "Mở két sắt nhập mã & vòng quay Gacha", href: "/moonys/redeem", icon: Gift },
      { id: "pass", group: "pages", label: "Season Pass", sub: "Mùa 1 Đêm Đông Ánh Trăng · 30 cấp Miễn phí & VIP Cosmic", href: "/moonys/pass", icon: Ticket },
      { id: "album", group: "pages", label: "Sổ Thẻ Bài", sub: "Xé gói thẻ 3D Hologram, ghép 3 lá trùng & ghim Hồ sơ", href: "/moonys/album", icon: BookOpen },
      { id: "constellation", group: "pages", label: "Chòm Sao", sub: "Thắp sao thiên hà & mở khóa Tinh Ấn hồ sơ", href: "/moonys/constellation", icon: Compass },
      { id: "astral-pets", group: "pages", label: "Hái Sao Linh Thú", sub: "Đài thiên văn hái sao, tiến hóa 10 Linh Thú & kỹ năng đồng hành", href: "/moonys/constellation?tab=pets", icon: Sparkles },
      { id: "jukebox", group: "pages", label: "Đĩa Than", sub: "Nhạc Lo-Fi, Loa Toàn Web & Pháo Hoa server", href: "/moonys/jukebox", icon: Disc3 },
      { id: "monument", group: "pages", label: "Tường Danh Vọng", sub: "100 ô pha lê vĩnh cửu & chiếm lĩnh 1.5×", href: "/moonys/monument", icon: Gem },
      { id: "lb", group: "pages", label: "Bảng Xếp Hạng", sub: "Bục Top 3 & bảng điểm toàn server", href: "/moonys/leaderboard", icon: Trophy },
      {
        id: "silo-zone",
        group: "pages" as const,
        label: userId === "914831312295165982" ? "Silo Zone" : "Playground",
        sub: "Go Live 24/7, Game Playtime & Custom Presence (20M MC/tháng)",
        href: userId === "914831312295165982" ? "/moonys/silo-zone" : "/moonys/playground",
        icon: Radio,
      },
      { id: "me", group: "pages", label: "Hồ Sơ Của Tôi", sub: `Xem thẻ công khai ID ${userId}`, href: `/moonys/u/${userId}`, icon: UserRound },
      ...(isAdmin
        ? [{ id: "admin", group: "pages" as const, label: "Quản Trị", sub: "Bảng điều khiển BQT Moonys", href: "/moonys/admin", icon: Shield }]
        : []),
    ];

    const q = query.trim().toLowerCase();
    const filteredPages = q
      ? pages.filter(
          (p) => p.label.toLowerCase().includes(q) || p.sub.toLowerCase().includes(q),
        )
      : pages;

    const memberResults: SpotlightItem[] = [];
    const rawTrim = query.trim();
    if (/^\d{17,20}$/.test(rawTrim)) {
      memberResults.push({
        id: `direct-${rawTrim}`,
        group: "members",
        label: `Mở hồ sơ Discord ID ${rawTrim}`,
        sub: `Đi thẳng tới /moonys/u/${rawTrim}`,
        href: `/moonys/u/${rawTrim}`,
        icon: UserRound,
      });
    }

    const matchedMembers = (q
      ? members.filter(
          (m) =>
            m.displayName.toLowerCase().includes(q) ||
            m.userId.includes(rawTrim),
        )
      : members
    ).slice(0, 5);

    for (const m of matchedMembers) {
      memberResults.push({
        id: `m-${m.userId}`,
        group: "members",
        label: m.displayName,
        sub: `ID ${m.userId}`,
        href: `/moonys/u/${m.userId}`,
        avatarUrl: m.avatarUrl,
      });
    }

    return [...filteredPages, ...memberResults];
  }, [isAdmin, members, query, userId]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  const navigateTo = (href: string) => {
    onClose();
    router.push(href);
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0,
        );
      } else if (e.key === "Enter" && items[selectedIndex]) {
        e.preventDefault();
        navigateTo(items[selectedIndex].href);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, items, selectedIndex]);

  if (!mounted) return null;

  const pageItems = items.filter((i) => i.group === "pages");
  const memberItems = items.filter((i) => i.group === "members");

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Tìm kiếm nhanh Moonys"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[12vh] backdrop-blur-md"
        >
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="liquid-glass w-full max-w-[560px] overflow-hidden rounded-2xl"
          >
            {/* Input Row */}
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-3.5">
              <Search size={17} strokeWidth={1.7} className="shrink-0 text-purple-300" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm trang, trò chơi, tên thành viên hoặc nhập Discord ID..."
                className="w-full min-w-0 border-0 bg-transparent text-sm text-white outline-none placeholder:text-purple-200/50"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng tìm kiếm"
                className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-purple-200 transition hover:bg-white/10"
              >
                <X size={14} strokeWidth={1.8} />
              </button>
            </div>

            {/* Results List */}
            <div className="max-h-[56vh] overflow-y-auto p-2.5">
              {items.length === 0 ? (
                <p className="py-8 text-center text-xs text-purple-200/65">
                  Không tìm thấy kết quả khớp. Bạn có thể dán trực tiếp Discord ID 17–20 chữ số để mở hồ sơ.
                </p>
              ) : (
                <div className="grid gap-3">
                  {pageItems.length > 0 ? (
                    <div>
                      <div className="mapp-mono px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-purple-200/55">
                        Trang &amp; Trò Chơi
                      </div>
                      <div className="grid gap-1">
                        {pageItems.map((item) => {
                          const globalIdx = items.indexOf(item);
                          const active = globalIdx === selectedIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setSelectedIndex(globalIdx)}
                              onClick={() => navigateTo(item.href)}
                              className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                                active
                                  ? "border border-purple-300/30 bg-purple-500/25 text-white"
                                  : "border border-transparent bg-transparent text-purple-100/85 hover:bg-white/5"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                {Icon ? (
                                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-purple-200">
                                    <Icon size={15} strokeWidth={1.6} aria-hidden="true" />
                                  </span>
                                ) : null}
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-medium text-white">
                                    {item.label}
                                  </div>
                                  <div className="truncate text-xs text-purple-200/65">
                                    {item.sub}
                                  </div>
                                </div>
                              </div>
                              {active ? (
                                <CornerDownLeft size={13} strokeWidth={1.7} className="shrink-0 text-purple-200" aria-hidden="true" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {memberItems.length > 0 ? (
                    <div>
                      <div className="mapp-mono px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-widest text-purple-200/55">
                        Tra Cứu Hồ Sơ Thành Viên
                      </div>
                      <div className="grid gap-1">
                        {memberItems.map((item) => {
                          const globalIdx = items.indexOf(item);
                          const active = globalIdx === selectedIndex;
                          const Icon = item.icon;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onMouseEnter={() => setSelectedIndex(globalIdx)}
                              onClick={() => navigateTo(item.href)}
                              className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                                active
                                  ? "border border-purple-300/30 bg-purple-500/25 text-white"
                                  : "border border-transparent bg-transparent text-purple-100/85 hover:bg-white/5"
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-3">
                                {item.avatarUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img
                                    src={item.avatarUrl}
                                    alt=""
                                    width={32}
                                    height={32}
                                    className="h-8 w-8 shrink-0 rounded-full border border-white/15 object-cover"
                                  />
                                ) : Icon ? (
                                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5 text-purple-200">
                                    <Icon size={15} strokeWidth={1.6} aria-hidden="true" />
                                  </span>
                                ) : null}
                                <div className="min-w-0">
                                  <div className="truncate text-sm font-medium text-white">
                                    {item.label}
                                  </div>
                                  <div className="mapp-mono truncate text-xs text-purple-200/65">
                                    {item.sub}
                                  </div>
                                </div>
                              </div>
                              {active ? (
                                <CornerDownLeft size={13} strokeWidth={1.7} className="shrink-0 text-purple-200" aria-hidden="true" />
                              ) : null}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Footer Hints */}
            <div className="flex items-center justify-between border-t border-white/10 px-4 py-2 text-[11px] text-purple-200/60">
              <span>↑↓ Di chuyển · Enter Mở nhanh</span>
              <span className="mapp-mono">ESC Đóng</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
