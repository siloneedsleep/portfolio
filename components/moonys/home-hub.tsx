"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Bell,
  Briefcase,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  ExternalLink,
  Flame,
  Gamepad2,
  Gift,
  Grid3x3,
  Hash,
  Heart,
  Infinity as InfinityIcon,
  Landmark,
  Layers,
  Lock,
  MessageSquare,
  Moon,
  PieChart,
  Radio,
  Search,
  Snowflake,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  RingTierIcon,
  RoleTierIcon,
  stripEmoji,
} from "@/components/nocturne";
import type { LiveUserProfile } from "@/src/lib/moonys-db";
import { EditorialHeadline } from "@/src/components/moonys/ui/EditorialHeadline";
import { HolographicFoilCard } from "@/src/components/moonys/ui/HolographicFoilCard";
import {
  DashboardAnalyticsSkeleton,
  DashboardGoalsSkeleton,
  DashboardOverviewSkeleton,
} from "@/src/components/moonys/ui/SkeletonShimmer";
import { StatCard } from "@/src/components/moonys/ui/StatCard";
import { useCountUp } from "@/src/components/moonys/ui/useCountUp";
import { CopyProfileButton } from "./copy-profile-button";
import { DebtClearedDialog } from "./debt-cleared-dialog";
import { useDiscordPresence } from "./discord-activity-provider";

type DashboardTab = "overview" | "goals" | "analytics";
type ReportTimeframe = "7D" | "1M" | "1Y";
type LoadingPhase = "skeleton" | "ready";

const HYDRATION_SKELETON_MS = 540;

const DASHBOARD_STAGGER_VARIANTS = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.055,
      delayChildren: 0.015,
    },
  },
};

const DASHBOARD_CARD_DEBLUR_VARIANTS = {
  hidden: { opacity: 0, y: 6, filter: "blur(8px)" },
  visible: {
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: {
      duration: 0.4,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

function formatCountdown(seconds: number): string {
  if (seconds <= 0) return "Sẵn sàng";
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hrs > 0) return `${hrs}g ${mins}p`;
  if (mins > 0) return `${mins}p ${secs}s`;
  return `${secs}s`;
}

function getVietnamGreeting(nowMs: number): string {
  try {
    const hourStr = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour: "numeric",
      hour12: false,
    }).format(new Date(nowMs));
    const hr = Number.parseInt(hourStr, 10) % 24;
    if (hr >= 5 && hr < 12) return "Chào buổi sáng";
    if (hr >= 12 && hr < 18) return "Chào buổi chiều";
    return "Chào buổi tối";
  } catch {
    return "Xin chào";
  }
}

interface RadialGoalRingProps {
  label: string;
  sublabel: string;
  detail: string;
  percent: number;
  color: string;
  hydrated: boolean;
  replayKey: number;
}

function RadialGoalRingCard({
  label,
  sublabel,
  detail,
  percent,
  color,
  hydrated,
  replayKey,
}: RadialGoalRingProps) {
  const prefersReduced = useReducedMotion();
  const safePct = Math.max(0, Math.min(100, Math.round(percent)));
  const countedPct = useCountUp(safePct, {
    durationMs: 900,
    enabled: hydrated,
    replayKey,
  });

  const size = 112;
  const stroke = 8;
  const radius = (size - stroke * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const targetOffset = circumference - (safePct / 100) * circumference;

  return (
    <motion.article
      variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
      whileHover={prefersReduced ? undefined : { y: -2.5 }}
      transition={{ duration: 0.18 }}
      className="mapp-v2-glass-panel"
      style={{
        padding: "20px 18px",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        textAlign: "center",
        gap: 12,
      }}
    >
      <div style={{ position: "relative", width: size, height: size, display: "grid", placeItems: "center" }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ transform: "rotate(-90deg)" }}
          aria-hidden="true"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="rgba(255, 255, 255, 0.1)"
            strokeWidth={stroke}
          />
          <motion.circle
            key={`ring-${label}-${replayKey}`}
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={prefersReduced ? false : { strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: hydrated ? targetOffset : circumference }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            style={{ filter: `drop-shadow(0 0 8px ${color}66)` }}
          />
        </svg>
        <div style={{ position: "absolute", display: "grid", placeItems: "center" }}>
          <span
            className="mapp-mono"
            style={{
              fontSize: 20,
              fontWeight: 700,
              color: "#FFFFFF",
              lineHeight: 1.1,
            }}
          >
            {countedPct}%
          </span>
          <span
            style={{
              fontSize: 10,
              color: "rgba(226, 232, 240, 0.64)",
              marginTop: 2,
            }}
          >
            {sublabel}
          </span>
        </div>
      </div>

      <div>
        <strong style={{ display: "block", fontSize: 13.5, color: "#F8FAFC" }}>{label}</strong>
        <span
          className="mapp-mono"
          style={{
            display: "block",
            marginTop: 4,
            fontSize: 11.5,
            color: "rgba(203, 213, 225, 0.72)",
          }}
        >
          {detail}
        </span>
      </div>
    </motion.article>
  );
}

export function HomeHub({
  initialProfile,
  adminDenied = false,
}: {
  initialProfile: LiveUserProfile;
  adminDenied?: boolean;
}) {
  const prefersReduced = useReducedMotion();
  useDiscordPresence({
    details: "Đang ở Sảnh Moonys",
    state: "Xem ví MoonCoin & phòng game",
  });

  const [profile, setProfile] = useState<LiveUserProfile>(initialProfile);
  const [busyAction, setBusyAction] = useState<"daily" | "work" | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; tone: "good" | "error" } | null>(
    null,
  );
  const [debtClearedOpen, setDebtClearedOpen] = useState(false);
  const [nowSec, setNowSec] = useState(() => Math.floor(Date.now() / 1000));

  // Two-stage Skeleton Shimmer -> De-Blur Data Hydration state
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [timeframe, setTimeframe] = useState<ReportTimeframe>("7D");
  const [loadingPhase, setLoadingPhase] = useState<LoadingPhase>("skeleton");
  const [replayKey, setReplayKey] = useState(1);
  const hydrationTimerRef = useRef<number | null>(null);

  // Header search & notification popovers
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [hoveredAreaIdx, setHoveredAreaIdx] = useState<number | null>(null);
  const [avatarErr, setAvatarErr] = useState(false);
  const [copiedUserId, setCopiedUserId] = useState(false);

  const handleCopyUserId = async () => {
    try {
      await navigator.clipboard.writeText(profile.userId);
      setCopiedUserId(true);
      window.setTimeout(() => setCopiedUserId(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  useEffect(() => {
    setProfile(initialProfile);
    setAvatarErr(false);
  }, [initialProfile]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowSec(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const triggerHydration = useCallback(() => {
    if (hydrationTimerRef.current !== null) {
      window.clearTimeout(hydrationTimerRef.current);
    }
    setLoadingPhase("skeleton");
    hydrationTimerRef.current = window.setTimeout(() => {
      setLoadingPhase("ready");
      setReplayKey((prev) => prev + 1);
      hydrationTimerRef.current = null;
    }, prefersReduced ? 160 : HYDRATION_SKELETON_MS);
  }, [prefersReduced]);

  useEffect(() => {
    triggerHydration();
    return () => {
      if (hydrationTimerRef.current !== null) {
        window.clearTimeout(hydrationTimerRef.current);
      }
    };
  }, [triggerHydration]);

  const handleSelectTab = (nextTab: DashboardTab) => {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    setHoveredAreaIdx(null);
    triggerHydration();
  };

  const handleSelectTimeframe = (nextTf: ReportTimeframe) => {
    if (nextTf === timeframe) return;
    setTimeframe(nextTf);
    setHoveredAreaIdx(null);
    triggerHydration();
  };

  const workWaitSec = Math.max(0, profile.workReadyAtTs - nowSec);
  const dailyWaitSec = profile.dailyClaimedToday
    ? Math.max(0, profile.dailyNextResetTs - nowSec)
    : 0;
  const readyCount = (dailyWaitSec === 0 ? 1 : 0) + (workWaitSec === 0 ? 1 : 0);

  async function runQuickEarn(kind: "daily" | "work") {
    setBusyAction(kind);
    setFeedback(null);
    try {
      const response = await fetch(`/moonys/api/economy/${kind}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = (await response.json()) as {
        ok?: boolean;
        error?: string;
        debt_cleared?: boolean;
        profile?: LiveUserProfile;
        result?: Record<string, unknown>;
      };

      if (!response.ok || !data.ok) {
        const msg =
          data.error || "Chưa thực hiện được thao tác lúc này. Bạn thử lại sau nhé.";
        setFeedback({
          text: msg,
          tone: "error",
        });
        toast.error(msg);
        return;
      }

      if (data.profile) {
        setProfile(data.profile);
      }

      if (kind === "daily" && data.result) {
        const added = Number(data.result.totalCoinsAdded ?? 0).toLocaleString("vi-VN");
        const streak = Number(data.result.streak ?? 1);
        const msg = `Đã điểm danh ngày: +${added} MoonCoin · +${String(data.result.xpAdded ?? 100)} EXP · Chuỗi ${streak} ngày`;
        setFeedback({
          text: msg,
          tone: "good",
        });
        toast.success(msg);
      } else if (kind === "work" && data.result) {
        const added = Number(data.result.totalCoinsAdded ?? 0).toLocaleString("vi-VN");
        const job = stripEmoji(String(data.result.jobTitle ?? profile.workTierTitle));
        const msg = `Hoàn thành ca làm (${job}): +${added} MoonCoin`;
        setFeedback({
          text: msg,
          tone: "good",
        });
        toast.success(msg);
      }

      if (data.debt_cleared) {
        setDebtClearedOpen(true);
      }
    } catch {
      const msg = "Kết nối tới máy chủ tạm gián đoạn. Bạn thử lại nhé.";
      setFeedback({
        text: msg,
        tone: "error",
      });
      toast.error(msg);
    } finally {
      setBusyAction(null);
    }
  }

  const isOwnerBot = profile.role === "OWNER_BOT";
  const isGoldAvatar = profile.roleBadge.tone === "gold";
  const isCyanAvatar = profile.roleBadge.tone === "cyan";
  const isEconomyBanned = profile.botBan?.scope === "economy";
  const isAdminUser =
    profile.role === "OWNER_BOT" ||
    profile.role === "OWNER_SERVER" ||
    profile.role === "BOT_ADMIN" ||
    profile.role === "EVENT_MANAGER";

  const resolvedDisplayName =
    (profile.displayName || profile.username || "Thành viên").trim() || "Thành viên";
  const greetingText = getVietnamGreeting(nowSec * 1000);
  const monogram = (resolvedDisplayName.charAt(0) || "M").toUpperCase();

  // Live aggregated stats from authenticated user profile
  const totalGameWins =
    (profile.uno?.wins ?? 0) +
    (profile.gameHub?.chessWins ?? 0) +
    (profile.gameHub?.caroWins ?? 0) +
    (profile.gameHub?.connect4Wins ?? 0);

  const totalGamesPlayed =
    (profile.uno?.games ?? 0) +
    (profile.gameHub?.chessGames ?? 0) +
    (profile.gameHub?.caroGames ?? 0) +
    (profile.gameHub?.connect4Games ?? 0) +
    (profile.gameHub?.games2048 ?? 0);

  const coupleBank = profile.marriage?.coupleBank ?? 0;
  const liquidWallet = profile.infiniteBalance ? 0 : Math.max(0, profile.wallet);
  const totalSavingsAndWallet = liquidWallet + profile.bank + coupleBank;

  const isHydrated = loadingPhase === "ready";
  const walletCountUp = useCountUp(profile.infiniteBalance ? 0 : profile.wallet, {
    durationMs: 850,
    enabled: isHydrated && !profile.infiniteBalance,
    replayKey,
  });
  const totalSavingsCountUp = useCountUp(totalSavingsAndWallet, {
    durationMs: 850,
    enabled: isHydrated && !profile.infiniteBalance,
    replayKey,
  });
  const coupleBankCountUp = useCountUp(coupleBank, {
    durationMs: 850,
    enabled: isHydrated,
    replayKey,
  });
  const snowflakesCountUp = useCountUp(profile.winter.snowflakes, {
    durationMs: 850,
    enabled: isHydrated,
    replayKey,
  });

  // Searchable quick routes
  const quickRoutes = useMemo(() => {
    const base = [
      { label: "UNO Cổ Điển (1:1 & 2v2)", sub: "Bàn bài UNO thời gian thực", href: "/moonys/games/uno" },
      { label: "Cờ Vua Elo", sub: `Elo hiện tại: ${profile.gameHub?.chessElo ?? 1200}`, href: "/moonys/games/chess" },
      { label: "Caro Chiến Thuật 15×15", sub: "Đấu PvP hoặc Bot AI", href: "/moonys/games/caro" },
      { label: "Nối 4 (Connect 4)", sub: "Thả đĩa chiến thuật", href: "/moonys/games/connect4" },
      { label: "2048 Ánh Trăng", sub: `Kỷ lục: ${(profile.gameHub?.best2048 ?? 0).toLocaleString("vi-VN")}`, href: "/moonys/games/2048" },
      { label: "Sự Kiện Tết", sub: "Lì xì, Gieo quẻ & Lời chúc", href: "/moonys/tet" },
      { label: "Đổi Giftcode", sub: "Nhập mã nhận MoonCoin", href: "/moonys/redeem" },
      { label: "Bảng Xếp Hạng Server", sub: "Top MoonCoin, Cấp độ & Elo", href: "/moonys/leaderboard" },
      { label: "Hồ Sơ Công Khai", sub: `@${profile.username}`, href: `/moonys/u/${profile.userId}` },
    ];
    if (isAdminUser) {
      base.push({ label: " Trung Tâm Quản Trị", sub: "Điều phối số dư, Giftcode & Sự kiện", href: "/moonys/admin" });
    }
    return base;
  }, [isAdminUser, profile.gameHub?.best2048, profile.gameHub?.chessElo, profile.userId, profile.username]);

  const filteredRoutes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return quickRoutes.slice(0, 5);
    return quickRoutes.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q),
    );
  }, [quickRoutes, searchQuery]);

  // Tab 1 Right Card: Paired vertical activity bars normalized from live profile metrics
  const activityBars = useMemo(() => {
    const rows = [
      {
        key: "msg",
        label: "Tin nhắn",
        raw: profile.totalMessages,
        cap: Math.max(100, profile.totalMessages, 500),
        secondaryPct: Math.min(100, Math.max(16, profile.xpProgressPercent)),
      },
      {
        key: "voice",
        label: "Voice",
        raw: profile.voiceMinutes,
        cap: Math.max(60, profile.voiceMinutes, 300),
        secondaryPct: Math.min(100, Math.max(18, Math.round((profile.dailyStreak / 14) * 100))),
      },
      {
        key: "work",
        label: "Ca làm",
        raw: profile.workJobs,
        cap: Math.max(15, profile.workJobs, 50),
        secondaryPct: workWaitSec === 0 ? 100 : 48,
      },
      {
        key: "wins",
        label: "Thắng",
        raw: totalGameWins,
        cap: Math.max(10, totalGameWins, Math.max(1, totalGamesPlayed)),
        secondaryPct:
          totalGamesPlayed > 0
            ? Math.max(20, Math.round((totalGameWins / totalGamesPlayed) * 100))
            : 22,
      },
      {
        key: "snow",
        label: "Tuyết",
        raw: profile.winter.snowflakes,
        cap: Math.max(50, profile.winter.snowflakes + profile.winter.snowflakesDonated, 200),
        secondaryPct: Math.min(
          100,
          Math.max(
            18,
            Math.round(
              (profile.winter.snowflakesDonated /
                Math.max(1, profile.winter.snowflakes + profile.winter.snowflakesDonated)) *
                100,
            ),
          ),
        ),
      },
    ];
    return rows.map((r) => ({
      ...r,
      primaryPct: r.raw <= 0 ? 14 : Math.max(20, Math.min(100, Math.round((r.raw / r.cap) * 100))),
    }));
  }, [
    profile.dailyStreak,
    profile.totalMessages,
    profile.voiceMinutes,
    profile.winter.snowflakes,
    profile.winter.snowflakesDonated,
    profile.workJobs,
    profile.xpProgressPercent,
    totalGameWins,
    totalGamesPlayed,
    workWaitSec,
  ]);

  // Tab 3 Area Chart: User-bound deterministic progression curve across 7D / 1M / 1Y
  const areaChartData = useMemo(() => {
    const labels =
      timeframe === "7D"
        ? ["N-6", "N-5", "N-4", "N-3", "N-2", "Hôm qua", "Hôm nay"]
        : timeframe === "1M"
          ? ["Tuần 1", "Tuần 2", "Tuần 3", "Tuần 4", "Tuần 5", "Hiện tại"]
          : ["Q1", "Q2", "Q3", "T10", "T11", "Hiện tại"];

    const currentWealth = profile.infiniteBalance
      ? Math.max(250_000, profile.bank + coupleBank + profile.level * 25_000)
      : Math.max(0, liquidWallet + profile.bank + coupleBank);

    const currentActivityScore =
      profile.level * 150 +
      profile.xp +
      profile.totalMessages * 3 +
      profile.workJobs * 45 +
      totalGameWins * 120;

    const count = labels.length;
    const baseRatio = timeframe === "7D" ? 0.64 : timeframe === "1M" ? 0.42 : 0.22;

    return labels.map((label, index) => {
      const t = count <= 1 ? 1 : index / (count - 1);
      const wave = Math.sin((index + 1) * 1.35) * 0.045 * (1 - t);
      const factor = Math.min(1, Math.max(0.08, baseRatio + (1 - baseRatio) * Math.pow(t, 0.86) + wave));
      const actFactor = Math.min(1, Math.max(0.1, baseRatio * 0.9 + (1 - baseRatio * 0.9) * t));
      return {
        label,
        coins: index === count - 1 ? currentWealth : Math.round(currentWealth * factor),
        activity: index === count - 1 ? currentActivityScore : Math.round(currentActivityScore * actFactor),
      };
    });
  }, [
    coupleBank,
    liquidWallet,
    profile.bank,
    profile.infiniteBalance,
    profile.level,
    profile.totalMessages,
    profile.workJobs,
    profile.xp,
    timeframe,
    totalGameWins,
  ]);

  // Tab 3 Donut Chart segments from real live profile distribution
  const donutSegments = useMemo(() => {
    const walletPart = profile.infiniteBalance ? 100_000 : Math.max(0, profile.wallet);
    const bankPart = Math.max(0, profile.bank);
    const couplePart = Math.max(0, coupleBank);
    const activityEquiv = Math.max(
      0,
      profile.workJobs * 500 + totalGameWins * 600 + profile.dailyStreak * 300,
    );

    const rawTotal = walletPart + bankPart + couplePart + activityEquiv;
    const safeTotal = rawTotal > 0 ? rawTotal : 1;

    const items = [
      {
        key: "wallet",
        label: "Ví MoonCoin",
        value: walletPart,
        display: profile.infiniteBalance ? "∞ Vô hạn" : `${walletPart.toLocaleString("vi-VN")} MC`,
        color: "#a855f7",
      },
      {
        key: "bank",
        label: "Ngân Hàng",
        value: bankPart,
        display: `${bankPart.toLocaleString("vi-VN")} MC`,
        color: "#7c3aed",
      },
      {
        key: "couple",
        label: "Quỹ Cặp Đôi",
        value: couplePart,
        display: `${couplePart.toLocaleString("vi-VN")} MC`,
        color: "#e879f9",
      },
      {
        key: "activity",
        label: "Giá Trị Cày Cuốc",
        value: activityEquiv,
        display: `${activityEquiv.toLocaleString("vi-VN")} điểm`,
        color: "#c084fc",
      },
    ];

    let cumulative = 0;
    return items.map((item) => {
      const pct = rawTotal > 0 ? (item.value / safeTotal) * 100 : item.key === "wallet" ? 100 : 0;
      const startPct = cumulative;
      cumulative += pct;
      return {
        ...item,
        pct: Math.round(pct),
        rawPct: pct,
        startPct,
      };
    });
  }, [
    coupleBank,
    profile.bank,
    profile.dailyStreak,
    profile.infiniteBalance,
    profile.wallet,
    profile.workJobs,
    totalGameWins,
  ]);

  // Area chart SVG paths
  const chartGeom = useMemo(() => {
    const w = 520;
    const h = 190;
    const padX = 24;
    const padTop = 20;
    const padBot = 30;
    const plotW = w - padX * 2;
    const plotH = h - padTop - padBot;

    const maxCoins = Math.max(1, ...areaChartData.map((d) => d.coins));
    const maxAct = Math.max(1, ...areaChartData.map((d) => d.activity));

    const pts = areaChartData.map((d, idx) => {
      const x =
        areaChartData.length <= 1
          ? padX + plotW / 2
          : padX + (idx / (areaChartData.length - 1)) * plotW;
      const yCoins = padTop + plotH - (d.coins / maxCoins) * plotH;
      const yAct = padTop + plotH - (d.activity / maxAct) * (plotH * 0.86);
      return { x, yCoins, yAct, data: d };
    });

    const buildSmoothLine = (key: "yCoins" | "yAct") => {
      if (pts.length === 0) return "";
      let d = `M ${pts[0].x.toFixed(1)} ${pts[0][key].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i += 1) {
        const p0 = pts[i];
        const p1 = pts[i + 1];
        const midX = ((p0.x + p1.x) / 2).toFixed(1);
        d += ` C ${midX} ${p0[key].toFixed(1)}, ${midX} ${p1[key].toFixed(1)}, ${p1.x.toFixed(1)} ${p1[key].toFixed(1)}`;
      }
      return d;
    };

    const coinsLine = buildSmoothLine("yCoins");
    const actLine = buildSmoothLine("yAct");
    const baselineY = (padTop + plotH).toFixed(1);
    const coinsArea =
      pts.length > 0
        ? `${coinsLine} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`
        : "";
    const actArea =
      pts.length > 0
        ? `${actLine} L ${pts[pts.length - 1].x.toFixed(1)} ${baselineY} L ${pts[0].x.toFixed(1)} ${baselineY} Z`
        : "";

    return { w, h, padTop, plotH, pts, coinsLine, actLine, coinsArea, actArea };
  }, [areaChartData]);

  // Goals percentages
  const nextLevelPct = profile.infiniteExp ? 100 : profile.xpProgressPercent;
  const streakGoalPct = Math.min(100, Math.round((profile.dailyStreak / 30) * 100));
  const workGoalCap = profile.workJobs < 20 ? 20 : profile.workJobs < 60 ? 60 : 150;
  const workGoalPct = Math.min(100, Math.round((profile.workJobs / workGoalCap) * 100));
  const savingsCap =
    totalSavingsAndWallet < 50_000
      ? 50_000
      : totalSavingsAndWallet < 250_000
        ? 250_000
        : 1_000_000;
  const savingsGoalPct = profile.infiniteBalance
    ? 100
    : Math.min(100, Math.round((totalSavingsAndWallet / savingsCap) * 100));

  return (
    <div className="mapp-v2-dashboard">
      <DebtClearedDialog
        open={debtClearedOpen}
        formattedBalance={profile.formattedWallet}
        onClose={() => setDebtClearedOpen(false)}
      />

      {adminDenied ? (
        <p
          className="error"
          role="alert"
          style={{ marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}
        >
          <Lock size={15} strokeWidth={1.5} aria-hidden="true" />
          <span>Khu vực Quản trị chỉ mở cho Owner, Admin BOT và Quản lý Sự kiện.</span>
        </p>
      ) : null}

      {profile.inDebt ? (
        <section className="mapp-debt-banner" role="alert" style={{ marginBottom: 18 }}>
          <AlertTriangle
            size={20}
            strokeWidth={1.5}
            aria-hidden="true"
            style={{ color: "#FDA4AF", flexShrink: 0, marginTop: 2 }}
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <strong style={{ color: "#EDEDEF", fontSize: 14.5 }}>
              Tài khoản đang âm{" "}
              <span className="mapp-mono" style={{ color: "#FDA4AF" }}>
                {profile.debtAmount.toLocaleString("vi-VN")}
              </span>{" "}
              MoonCoin
            </strong>
            <p className="muted" style={{ margin: "6px 0 12px", fontSize: 13 }}>
              Các bàn chơi <strong>giao hữu 0đ</strong>, <strong>Điểm danh ngày</strong>,{" "}
              <strong>Làm việc</strong> và <strong>Đổi Giftcode</strong> vẫn hoạt động để bạn cày bù
              khoản âm. Phòng cược sẽ tự mở lại ngay khi số dư đạt <code>&ge; 0</code>.
            </p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                className="mapp-btn mapp-btn-emerald"
                style={{ minBlockSize: 36, padding: "6px 12px", fontSize: 12 }}
                disabled={busyAction !== null || dailyWaitSec > 0 || isEconomyBanned}
                onClick={() => runQuickEarn("daily")}
              >
                <CalendarCheck2 size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>{dailyWaitSec > 0 ? "Đã điểm danh hôm nay" : "Điểm danh trả nợ"}</span>
              </button>
              <Link
                href="/moonys/redeem"
                className="mapp-btn mapp-btn-ghost"
                style={{ minBlockSize: 36, padding: "6px 12px", fontSize: 12 }}
              >
                <Gift size={14} strokeWidth={1.5} aria-hidden="true" />
                <span>Đổi Giftcode</span>
              </Link>
            </div>
          </div>
        </section>
      ) : null}

      <header className="mapp-v2-topbar relative overflow-hidden">
        <div className="relative z-10" style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
            <span
              className="mapp-mono"
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                color: isOwnerBot ? "#E5C158" : "#B8A9FF",
              }}
            >
              {isOwnerBot ? "OWNER BOT · MOONYS" : "MOONYS DASHBOARD"}
            </span>
            <span className="mapp-role-pill" data-tone={profile.roleBadge.tone}>
              <RoleTierIcon tier={profile.roleBadge.tier} size={11} />
              <span>{stripEmoji(profile.roleBadge.label)}</span>
            </span>
          </div>

          <EditorialHeadline
            className="mt-1.5"
            title={`${greetingText}, ${resolvedDisplayName}`}
            titleClassName="text-[21px] sm:text-[26px]"
          />
          <div
            style={{
              marginTop: 6,
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 8,
              fontSize: 12.5,
              color: "rgba(233, 213, 255, 0.78)",
            }}
          >
            <span>@{profile.username}</span>
            <button
              type="button"
              onClick={handleCopyUserId}
              title="Bấm để sao chép Discord ID"
              className="mapp-mono inline-flex items-center gap-1.5 rounded-full border border-purple-300/25 bg-purple-500/15 px-2.5 py-0.5 text-[11px] text-purple-100 transition hover:bg-purple-500/25"
            >
              {copiedUserId ? (
                <Check size={11} strokeWidth={1.8} className="text-emerald-300" aria-hidden="true" />
              ) : (
                <Copy size={11} strokeWidth={1.6} aria-hidden="true" />
              )}
              <span>{copiedUserId ? "Đã chép ID" : `ID: ${profile.userId}`}</span>
            </button>
          </div>
        </div>

        {/* Interactive Search, Notification Status & User Profile Pills */}
        <div className="mapp-v2-topbar-actions relative z-10">
          {/* Quick Route Search */}
          <div style={{ position: "relative" }}>
            <div className="mapp-v2-search-pill">
              <Search
                size={14}
                strokeWidth={1.7}
                aria-hidden="true"
                style={{ color: "rgba(226, 232, 240, 0.65)", flexShrink: 0 }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => {
                  setSearchFocused(true);
                  setNotifOpen(false);
                }}
                onBlur={() => {
                  window.setTimeout(() => setSearchFocused(false), 160);
                }}
                placeholder="Tìm nhanh bàn chơi, tính năng..."
                aria-label="Tìm nhanh tính năng Moonys"
              />
              {searchQuery ? (
                <button
                  type="button"
                  aria-label="Xóa tìm kiếm"
                  onClick={() => setSearchQuery("")}
                  style={{
                    border: 0,
                    background: "transparent",
                    color: "rgba(226, 232, 240, 0.7)",
                    padding: 2,
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <X size={13} strokeWidth={1.8} />
                </button>
              ) : null}
            </div>

            <AnimatePresence>
              {searchFocused ? (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="mapp-v2-popover"
                  style={{ left: 0, right: 0, minWidth: 260 }}
                >
                  {filteredRoutes.length > 0 ? (
                    filteredRoutes.map((route) => (
                      <Link
                        key={route.href}
                        href={route.href}
                        className="mapp-v2-popover-item"
                      >
                        <strong style={{ fontSize: 12.5, color: "#F8FAFC" }}>
                          {route.label}
                        </strong>
                        <span style={{ fontSize: 11, color: "rgba(203, 213, 225, 0.68)" }}>
                          {route.sub}
                        </span>
                      </Link>
                    ))
                  ) : (
                    <div style={{ padding: "10px 12px", fontSize: 12, color: "rgba(203,213,225,0.7)" }}>
                      Không tìm thấy mục phù hợp.
                    </div>
                  )}
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          {/* Live Status / Rewards Bell Pill */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              onClick={() => setNotifOpen((prev) => !prev)}
              aria-label="Trạng thái nhận thưởng"
              aria-expanded={notifOpen}
              className="mapp-v2-icon-pill"
            >
              <Bell size={15.5} strokeWidth={1.65} aria-hidden="true" />
              {readyCount > 0 ? (
                <span className="mapp-v2-notif-dot">{readyCount}</span>
              ) : null}
            </button>

            <AnimatePresence>
              {notifOpen ? (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.98 }}
                  transition={{ duration: 0.15 }}
                  className="mapp-v2-popover"
                  style={{ right: 0, width: 280 }}
                >
                  <div
                    style={{
                      padding: "6px 10px 8px",
                      borderBottom: "1px solid rgba(255,255,255,0.1)",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <strong style={{ fontSize: 12.5, color: "#FFFFFF" }}>
                      Nhịp độ tài khoản
                    </strong>
                    <span className="mapp-mono" style={{ fontSize: 10.5, color: "#A7F3D0" }}>
                      LIVE
                    </span>
                  </div>
                  <div style={{ padding: "8px 10px", display: "grid", gap: 8, fontSize: 12 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ color: "rgba(226,232,240,0.8)" }}>Điểm danh ngày</span>
                      <strong
                        className="mapp-mono"
                        style={{ color: dailyWaitSec === 0 ? "#34D399" : "#94A3B8" }}
                      >
                        {formatCountdown(dailyWaitSec)}
                      </strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ color: "rgba(226,232,240,0.8)" }}>Ca làm tiếp theo</span>
                      <strong
                        className="mapp-mono"
                        style={{ color: workWaitSec === 0 ? "#34D399" : "#94A3B8" }}
                      >
                        {formatCountdown(workWaitSec)}
                      </strong>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ color: "rgba(226,232,240,0.8)" }}>Chuỗi hiện tại</span>
                      <strong className="mapp-mono" style={{ color: "#FDE68A" }}>
                        {profile.dailyStreak} ngày
                      </strong>
                    </div>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>

          <CopyProfileButton userId={profile.userId} label="Chép hồ sơ" />

          <Link
            href={`/moonys/u/${profile.userId}`}
            className="mapp-v2-user-pill"
            title="Mở hồ sơ công khai"
          >
            <span
              className="mapp-avatar-ring"
              data-gold={isGoldAvatar ? "true" : "false"}
              data-cyan={isCyanAvatar ? "true" : "false"}
            >
              {profile.avatarUrl && !avatarErr ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={profile.avatarUrl}
                  alt={resolvedDisplayName}
                  width={30}
                  height={30}
                  onError={() => setAvatarErr(true)}
                />
              ) : (
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 999,
                    display: "grid",
                    placeItems: "center",
                    background: "rgba(255, 255, 255, 0.1)",
                    color: "#FFFFFF",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  {monogram}
                </span>
              )}
            </span>
            <ExternalLink
              size={13.5}
              strokeWidth={1.6}
              aria-hidden="true"
              style={{ color: "rgba(226, 232, 240, 0.72)" }}
            />
          </Link>
        </div>
      </header>

      {/* Feedback Banner */}
      <AnimatePresence>
        {feedback ? (
          <motion.div
            key={feedback.text}
            initial={prefersReduced ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="status"
            className={feedback.tone === "good" ? "success" : "error"}
            style={{
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 10,
              fontWeight: 500,
            }}
          >
            {feedback.tone === "good" ? (
              <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <AlertTriangle size={16} strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Spatial Window Chrome Row: Window Dots + Segmented Tabs + Timeframe */}
      <div className="mapp-v2-tab-row">
        <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <div className="mapp-v2-window-dots" aria-hidden="true">
            <span style={{ background: "#ff5f56" }} />
            <span style={{ background: "#ffbd2e" }} />
            <span style={{ background: "#27c93f" }} />
          </div>
          <div className="mapp-v2-tabs" role="tablist" aria-label="Chế độ xem bảng điều khiển">
          {(
            [
              { id: "overview", label: "Tổng Quan", icon: Activity },
              { id: "goals", label: "Mục Tiêu & Tiến Độ", icon: Target },
              { id: "analytics", label: "Thống Kê", icon: PieChart },
            ] as const
          ).map((tab) => {
            const isSelected = activeTab === tab.id;
            const TabIcon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleSelectTab(tab.id)}
                className="mapp-v2-tab-btn"
                data-active={isSelected ? "true" : "false"}
              >
                {isSelected ? (
                  <motion.span
                    layoutId={prefersReduced ? undefined : "moonys-dashboard-v2-tab"}
                    className="mapp-v2-tab-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                ) : null}
                <TabIcon size={14.5} strokeWidth={1.7} aria-hidden="true" style={{ position: "relative", zIndex: 1 }} />
                <span style={{ position: "relative", zIndex: 1 }}>{tab.label}</span>
              </button>
            );
          })}
          </div>
        </div>

        {activeTab === "analytics" ? (
          <div className="mapp-v2-tf-pills" role="group" aria-label="Khung thời gian thống kê">
            {(["7D", "1M", "1Y"] as const).map((tf) => {
              const active = timeframe === tf;
              return (
                <button
                  key={tf}
                  type="button"
                  onClick={() => handleSelectTimeframe(tf)}
                  className="mapp-v2-tf-btn mapp-mono"
                  data-active={active ? "true" : "false"}
                >
                  {tf}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      {/* Two-Stage Choreography: Stage 1 (Skeleton Shimmer) -> Stage 2 (De-Blur Data Hydration) */}
      <AnimatePresence mode="wait">
        {loadingPhase === "skeleton" ? (
          <motion.div
            key={`skeleton-${activeTab}-${timeframe}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            {activeTab === "overview" ? (
              <DashboardOverviewSkeleton />
            ) : activeTab === "goals" ? (
              <DashboardGoalsSkeleton />
            ) : (
              <DashboardAnalyticsSkeleton />
            )}
          </motion.div>
        ) : (
          <motion.div
            key={`ready-${activeTab}-${timeframe}-${replayKey}`}
            variants={prefersReduced ? undefined : DASHBOARD_STAGGER_VARIANTS}
            initial={prefersReduced ? { opacity: 0 } : "hidden"}
            animate={prefersReduced ? { opacity: 1 } : "visible"}
            exit={{ opacity: 0, transition: { duration: 0.14 } }}
          >
            {/* ==================== TAB 1: TỔNG QUAN ==================== */}
            {activeTab === "overview" ? (
              <>
              <div className="mapp-v2-overview-grid">
                {/* Left Column: Wallet Hero Card & Quick Earn Actions */}
                <motion.section
                  variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                  whileHover={prefersReduced ? undefined : { y: -2 }}
                  id="moonys-quick-earn"
                  className="mapp-v2-glass-panel mapp-v2-hero-wallet"
                  data-gold={profile.infiniteBalance || isOwnerBot ? "true" : "false"}
                  data-debt={profile.inDebt ? "true" : "false"}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <span className="eyebrow" style={{ color: "rgba(226, 232, 240, 0.78)" }}>
                        SỐ DƯ VÍ MOONCOIN
                      </span>
                      <span
                        style={{
                          width: 36,
                          height: 36,
                          borderRadius: 12,
                          display: "grid",
                          placeItems: "center",
                          background: "rgba(255, 255, 255, 0.1)",
                          border: "1px solid rgba(255, 255, 255, 0.2)",
                          color: profile.infiniteBalance ? "#FDE68A" : "#DDD6FE",
                        }}
                      >
                        <Coins size={17} strokeWidth={1.65} aria-hidden="true" />
                      </span>
                    </div>

                    <div style={{ marginTop: 14 }}>
                      {profile.infiniteBalance ? (
                        <div
                          className="mapp-mono"
                          style={{
                            fontSize: 32,
                            fontWeight: 700,
                            color: "#FDE68A",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 8,
                            lineHeight: 1.15,
                          }}
                        >
                          <InfinityIcon size={30} strokeWidth={1.8} aria-hidden="true" />
                          <span>Vô hạn</span>
                        </div>
                      ) : (
                        <div
                          className="mapp-mono"
                          style={{
                            fontSize: "clamp(26px, 2.6vw, 33px)",
                            fontWeight: 700,
                            letterSpacing: "-0.025em",
                            lineHeight: 1.15,
                            color: profile.inDebt ? "#FDA4AF" : "#FFFFFF",
                          }}
                        >
                          {walletCountUp.toLocaleString("vi-VN")}
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 500,
                              color: "rgba(226, 232, 240, 0.74)",
                              marginLeft: 7,
                            }}
                          >
                            MoonCoin
                          </span>
                        </div>
                      )}

                      <div style={{ marginTop: 10, display: "flex", flexWrap: "wrap", gap: 8 }}>
                        {profile.inDebt ? (
                          <span className="badge badge-bad">Đang âm số dư</span>
                        ) : profile.infiniteBalance ? (
                          <span className="mapp-role-pill" data-tone="gold">
                            <Crown size={12} strokeWidth={1.6} aria-hidden="true" />
                            <span>Số dư không giới hạn</span>
                          </span>
                        ) : (
                          <span className="mapp-sync-pill">
                            <span className="mapp-sync-dot" aria-hidden="true" />
                            <span>Đồng bộ trực tiếp với /bal</span>
                          </span>
                        )}
                      </div>

                      <div
                        className="liquid-glass-subtle"
                        style={{
                          marginTop: 14,
                          padding: "10px 12px",
                          borderRadius: 13,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 8,
                            fontSize: 12,
                          }}
                        >
                          <strong style={{ color: "#FFFFFF", display: "inline-flex", alignItems: "center", gap: 5 }}>
                            <Sparkles size={13} strokeWidth={1.6} style={{ color: "#C084FC" }} aria-hidden="true" />
                            <span>{profile.infiniteExp ? "Cấp ∞" : `Cấp ${profile.level}`}</span>
                          </strong>
                          <span className="mapp-mono" style={{ fontSize: 11, color: "rgba(233, 213, 255, 0.8)" }}>
                            {profile.infiniteExp
                              ? "EXP Vô hạn (100%)"
                              : `${profile.xp.toLocaleString("vi-VN")} / ${profile.xpRequired.toLocaleString("vi-VN")} EXP (${profile.xpProgressPercent}%)`}
                          </span>
                        </div>
                        <div className="mapp-xp-track" style={{ marginTop: 7 }}>
                          <motion.div
                            className="mapp-xp-fill"
                            initial={prefersReduced ? false : { width: 0 }}
                            animate={{ width: `${profile.infiniteExp ? 100 : profile.xpProgressPercent}%` }}
                            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Live Daily & Work Quick-Earn Glass Rows */}
                    <div style={{ marginTop: 18, display: "grid", gap: 9 }}>
                      <div className="mapp-v2-earn-row">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <CalendarCheck2
                              size={14}
                              strokeWidth={1.65}
                              aria-hidden="true"
                              style={{ color: "#C4B5FD", flexShrink: 0 }}
                            />
                            <strong style={{ fontSize: 12.5, color: "#F8FAFC" }}>
                              Điểm danh ngày
                            </strong>
                          </div>
                          <span
                            className="mapp-mono"
                            style={{
                              display: "block",
                              marginTop: 2,
                              fontSize: 11,
                              color: dailyWaitSec === 0 ? "#6EE7B7" : "rgba(203, 213, 225, 0.68)",
                            }}
                          >
                            {dailyWaitSec === 0
                              ? "Sẵn sàng nhận thưởng"
                              : `Hồi sau ${formatCountdown(dailyWaitSec)}`}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="mapp-v2-mini-btn"
                          disabled={busyAction !== null || dailyWaitSec > 0 || isEconomyBanned}
                          onClick={() => runQuickEarn("daily")}
                        >
                          {isEconomyBanned
                            ? "Tạm khóa"
                            : busyAction === "daily"
                              ? "Đang nhận..."
                              : dailyWaitSec > 0
                                ? "Đã nhận"
                                : "Điểm danh"}
                        </button>
                      </div>

                      <div className="mapp-v2-earn-row">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <Briefcase
                              size={14}
                              strokeWidth={1.65}
                              aria-hidden="true"
                              style={{ color: "#D8B4FE", flexShrink: 0 }}
                            />
                            <strong style={{ fontSize: 12.5, color: "#F8FAFC" }}>
                              Nhận ca làm
                            </strong>
                          </div>
                          <span
                            className="mapp-mono"
                            style={{
                              display: "block",
                              marginTop: 2,
                              fontSize: 11,
                              color: workWaitSec === 0 ? "#6EE7B7" : "rgba(203, 213, 225, 0.68)",
                            }}
                          >
                            {workWaitSec === 0
                              ? `${stripEmoji(profile.workTierTitle)}`
                              : `Hồi sau ${formatCountdown(workWaitSec)}`}
                          </span>
                        </div>

                        <button
                          type="button"
                          className="mapp-v2-mini-btn"
                          disabled={busyAction !== null || workWaitSec > 0 || isEconomyBanned}
                          onClick={() => runQuickEarn("work")}
                        >
                          {isEconomyBanned
                            ? "Tạm khóa"
                            : busyAction === "work"
                              ? "Đang làm..."
                              : workWaitSec > 0
                                ? formatCountdown(workWaitSec)
                                : "Làm việc"}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Single Primary Moonlit Lavender CTA + Secondary Quick Links */}
                  <div
                    style={{
                      marginTop: 18,
                      paddingTop: 14,
                      borderTop: "1px solid rgba(255, 255, 255, 0.12)",
                      display: "grid",
                      gap: 8,
                    }}
                  >
                    <Link href="/moonys/games" className="mapp-btn mapp-cta-btn">
                      <Gamepad2 size={16} strokeWidth={1.65} aria-hidden="true" />
                      <span>Mở Game Hub</span>
                    </Link>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                      <Link href="/moonys/redeem" className="mapp-v2-secondary-link">
                        <Gift size={13.5} strokeWidth={1.6} aria-hidden="true" />
                        <span>Giftcode</span>
                      </Link>
                      <Link href="/moonys/leaderboard" className="mapp-v2-secondary-link">
                        <Trophy size={13.5} strokeWidth={1.6} aria-hidden="true" />
                        <span>Xếp hạng</span>
                      </Link>
                    </div>
                  </div>
                </motion.section>

                {/* Center Column: 2x2 StatCard Grid (Top-Left Mint-Emerald Featured) */}
                <div className="mapp-v2-stat-quad">
                  <StatCard
                    title="Ngân Hàng Tích Lũy"
                    value={profile.bank}
                    suffix="MC"
                    change={`${profile.lootboxes + profile.weaponCrates} vật phẩm`}
                    subtext={`${profile.lootboxes} hộp thú · ${profile.weaponCrates} hộp VK`}
                    icon={Landmark}
                    gradient="mint"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="Chuỗi Điểm Danh"
                    value={profile.dailyStreak}
                    suffix="ngày"
                    change={profile.dailyClaimedToday ? "Đã điểm danh" : "Đang mở"}
                    subtext="Đặt lại 00:00 (UTC+7)"
                    icon={Flame}
                    gradient="glass"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="Cấp Độ Thành Viên"
                    value={profile.level}
                    prefix="Cấp "
                    displayOverride={
                      profile.infiniteExp ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 6,
                            color: "#FDE68A",
                          }}
                        >
                          <span>Cấp</span>
                          <InfinityIcon size={22} strokeWidth={1.8} aria-label="Vô cực" />
                        </span>
                      ) : undefined
                    }
                    change={`${profile.infiniteExp ? 100 : profile.xpProgressPercent}%`}
                    subtext={
                      profile.infiniteExp
                        ? "EXP Vô hạn"
                        : `${profile.xp.toLocaleString("vi-VN")} / ${profile.xpRequired.toLocaleString("vi-VN")} EXP`
                    }
                    icon={Sparkles}
                    gradient={profile.infiniteExp ? "gold" : "violet"}
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="Bông tuyết Mùa Đông"
                    value={profile.winter.snowflakes}
                    change={`Đã góp ${profile.winter.snowflakesDonated.toLocaleString("vi-VN")}`}
                    subtext={`Ném trúng ${profile.winter.snowballsHit.toLocaleString("vi-VN")} lần`}
                    icon={Snowflake}
                    gradient="glass"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />
                </div>

                {/* Right Column: Paired Vertical SVG Bar Chart + Marriage Certificate Sub-Card */}
                <motion.section
                  variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                  whileHover={prefersReduced ? undefined : { y: -2 }}
                  className="mapp-v2-glass-panel"
                  style={{ padding: 20, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 16 }}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <div>
                        <span className="eyebrow" style={{ color: "rgba(226, 232, 240, 0.72)" }}>
                          NHỊP ĐỘ HOẠT ĐỘNG
                        </span>
                        <h2 style={{ fontSize: 16.5, margin: "4px 0 0", color: "#FFFFFF" }}>
                          Chỉ số tương tác thực
                        </h2>
                      </div>
                      <span
                        className="mapp-mono"
                        style={{
                          padding: "3px 9px",
                          borderRadius: 999,
                          fontSize: 11,
                          background: "rgba(139, 92, 246, 0.2)",
                          border: "1px solid rgba(196, 181, 253, 0.34)",
                          color: "#EDE9FE",
                        }}
                      >
                        {profile.workJobs.toLocaleString("vi-VN")} ca làm
                      </span>
                    </div>

                    <div
                      className="liquid-glass-subtle"
                      style={{
                        marginTop: 16,
                        padding: "14px 12px 10px",
                        borderRadius: 15,
                      }}
                    >
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
                          gap: 10,
                          alignItems: "end",
                          height: 118,
                        }}
                      >
                        {activityBars.map((bar, idx) => (
                          <div
                            key={bar.key}
                            title={`${bar.label}: ${bar.raw.toLocaleString("vi-VN")}`}
                            style={{
                              height: "100%",
                              display: "flex",
                              flexDirection: "column",
                              justifyContent: "flex-end",
                              alignItems: "center",
                              gap: 6,
                            }}
                          >
                            <span
                              className="mapp-mono"
                              style={{
                                fontSize: 10,
                                color: "rgba(226, 232, 240, 0.78)",
                              }}
                            >
                              {bar.raw.toLocaleString("vi-VN")}
                            </span>
                            <div
                              style={{
                                width: "100%",
                                height: 78,
                                display: "flex",
                                alignItems: "flex-end",
                                justifyContent: "center",
                                gap: 4,
                              }}
                            >
                              <motion.span
                                initial={prefersReduced ? false : { scaleY: 0 }}
                                animate={{ scaleY: isHydrated ? 1 : 0 }}
                                transition={{
                                  duration: 0.65,
                                  delay: idx * 0.05,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                style={{
                                  width: 9,
                                  height: `${bar.primaryPct}%`,
                                  borderRadius: 999,
                                  transformOrigin: "bottom",
                                  background:
                                    "linear-gradient(180deg, #e879f9 0%, #9333ea 100%)",
                                  boxShadow: "0 0 10px rgba(168, 85, 247, 0.52)",
                                }}
                              />
                              <motion.span
                                initial={prefersReduced ? false : { scaleY: 0 }}
                                animate={{ scaleY: isHydrated ? 1 : 0 }}
                                transition={{
                                  duration: 0.65,
                                  delay: idx * 0.05 + 0.06,
                                  ease: [0.22, 1, 0.36, 1],
                                }}
                                style={{
                                  width: 7,
                                  height: `${bar.secondaryPct}%`,
                                  borderRadius: 999,
                                  transformOrigin: "bottom",
                                  background:
                                    "linear-gradient(180deg, rgba(192, 132, 252, 0.9) 0%, rgba(124, 58, 237, 0.42) 100%)",
                                }}
                              />
                            </div>
                            <span
                              style={{
                                fontSize: 10.5,
                                color: "rgba(203, 213, 225, 0.72)",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {bar.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Compact Live Marriage / Couple Status Sub-Card (Holographic Foil) */}
                  <HolographicFoilCard
                    variant={profile.marriage?.isRoyalGold ? "royal-gold" : "cosmic"}
                    style={{
                      padding: "12px 14px",
                      borderRadius: 16,
                      background: profile.marriage?.isRoyalGold
                        ? "linear-gradient(135deg, rgba(245, 158, 11, 0.2) 0%, rgba(28, 14, 54, 0.72) 100%)"
                        : "rgba(28, 14, 54, 0.62)",
                    }}
                  >
                    {profile.marriage ? (
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                          <span
                            className="mapp-avatar-ring"
                            data-gold={profile.marriage.isRoyalGold ? "true" : "false"}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={profile.marriage.partnerAvatarUrl}
                              alt=""
                              width={36}
                              height={36}
                            />
                          </span>
                          <div style={{ minWidth: 0 }}>
                            <Link
                              href={`/moonys/u/${profile.marriage.partnerId}`}
                              style={{
                                display: "block",
                                fontSize: 13.5,
                                fontWeight: 600,
                                color: profile.marriage.isRoyalGold ? "#FDE68A" : "#FFFFFF",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                              }}
                            >
                              {profile.marriage.partnerName}
                            </Link>
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 5,
                                fontSize: 11.5,
                                color: "rgba(226, 232, 240, 0.74)",
                              }}
                            >
                              <RingTierIcon ringKey={profile.marriage.ringKey} size={12} />
                              <span>{stripEmoji(profile.marriage.ringName)}</span>
                            </span>
                          </div>
                        </div>

                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <strong className="mapp-mono" style={{ display: "block", fontSize: 12.5, color: "#FDA4AF" }}>
                            {profile.marriage.daysTogether.toLocaleString("vi-VN")} ngày
                          </strong>
                          <span className="mapp-mono" style={{ fontSize: 11, color: "rgba(203, 213, 225, 0.7)" }}>
                            {profile.marriage.coupleBank.toLocaleString("vi-VN")} MC
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Moon size={16} strokeWidth={1.6} aria-hidden="true" style={{ color: "#C4B5FD", flexShrink: 0 }} />
                        <div style={{ fontSize: 12, color: "rgba(226, 232, 240, 0.78)" }}>
                          <strong>Chưa kết hôn</strong> · Dùng <code>/marry</code> trên Discord để mở quỹ đôi &amp; nâng cấp nhà.
                        </div>
                      </div>
                    )}
                  </HolographicFoilCard>
                </motion.section>
              </div>

              {/* Matching 4-Card Thành tích bàn chơi Bento Strip (Synced with /moonys/u/[userId]) */}
              <motion.section
                variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                className="mt-4 grid gap-3"
                aria-label="Thành tích bàn chơi"
              >
                <div className="flex items-center justify-between px-1">
                  <h2 className="m-0 inline-flex items-center gap-2 text-sm font-semibold text-white">
                    <Gamepad2 size={15} strokeWidth={1.6} className="text-purple-300" aria-hidden="true" />
                    <span>Thành tích bàn chơi</span>
                  </h2>
                  <Link
                    href="/moonys/games"
                    className="text-xs font-medium text-purple-200/80 transition hover:text-white"
                  >
                    Danh sách phòng chơi →
                  </Link>
                </div>

                <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                  <StatCard
                    title="Elo Cờ Vua"
                    value={profile.gameHub?.chessElo ?? 1200}
                    change={
                      (profile.gameHub?.chessGames ?? 0) > 0
                        ? `${profile.gameHub.chessWins}T / ${profile.gameHub.chessLosses}B / ${profile.gameHub.chessDraws}H`
                        : "Chưa xếp hạng"
                    }
                    icon={Crown}
                    gradient="violet"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="UNO"
                    value={profile.uno?.wins ?? 0}
                    suffix="thắng"
                    change={
                      (profile.uno?.games ?? 0) > 0
                        ? `Tỉ lệ ${profile.uno.winRatePercent}%`
                        : "Chưa có ván"
                    }
                    icon={Layers}
                    gradient="glass"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="Caro / Nối 4"
                    value={(profile.gameHub?.caroWins ?? 0) + (profile.gameHub?.connect4Wins ?? 0)}
                    suffix="thắng"
                    change={`Caro ${profile.gameHub?.caroWins ?? 0} · Nối 4 ${profile.gameHub?.connect4Wins ?? 0}`}
                    icon={Grid3x3}
                    gradient="glass"
                    hydrated={isHydrated}
                    replayKey={replayKey}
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
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />
                </div>
              </motion.section>

              {profile.userId === "914831312295165982" ? (
                <motion.section
                  variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                  className="mapp-v2-glass-panel"
                  style={{ padding: "16px 20px" }}
                >
                  <Link
                    href="/moonys/silo-zone"
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                      <span
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 10,
                          display: "grid",
                          placeItems: "center",
                          border: "1px solid rgba(255,255,255,0.12)",
                          background: "rgba(184,169,255,0.10)",
                          color: "#B8A9FF",
                          flexShrink: 0,
                        }}
                      >
                        <Radio size={17} strokeWidth={1.5} aria-hidden="true" />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: "block", fontSize: 14, color: "#EDEDEF" }}>
                          Silo Zone · AutoBadge &amp; Custom Presence
                        </strong>
                        <span style={{ fontSize: 12, color: "#8A8F98" }}>
                          Theo dõi trạng thái Go Live 24/7, tiến độ huy hiệu Stream và đồng bộ Presence trực tiếp với Pterodactyl.
                        </span>
                      </div>
                    </div>
                    <span
                      className="mapp-mono"
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        fontSize: 11.5,
                        color: "#B8A9FF",
                        whiteSpace: "nowrap",
                      }}
                    >
                      <span>Mở Silo Zone</span>
                      <ExternalLink size={13} strokeWidth={1.5} aria-hidden="true" />
                    </span>
                  </Link>
                </motion.section>
              ) : null}
              </>
            ) : null}

            {/* ==================== TAB 2: MỤC TIÊU & TIẾN ĐỘ ==================== */}
            {activeTab === "goals" ? (
              <div style={{ display: "grid", gap: 18 }}>
                <motion.section
                  variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                  className="mapp-v2-glass-panel"
                  style={{ padding: 22 }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 12,
                      marginBottom: 16,
                    }}
                  >
                    <div>
                      <span className="eyebrow" style={{ color: "rgba(226, 232, 240, 0.74)" }}>
                        TÍCH LŨY &amp; MỐC THÀNH TỰU
                      </span>
                      <h2 style={{ fontSize: 18, margin: "4px 0 0", color: "#FFFFFF" }}>
                        Tiến độ phát triển tài khoản của {resolvedDisplayName}
                      </h2>
                    </div>
                    <Link href={`/moonys/u/${profile.userId}`} className="mapp-v2-secondary-link">
                      <ExternalLink size={13.5} strokeWidth={1.6} aria-hidden="true" />
                      <span>Xem thẻ hồ sơ đầy đủ</span>
                    </Link>
                  </div>

                  <div className="mapp-v2-kpi-row">
                    <div className="mapp-v2-subcard">
                      <span style={{ fontSize: 12, color: "rgba(203, 213, 225, 0.72)", display: "flex", alignItems: "center", gap: 6 }}>
                        <Landmark size={13.5} strokeWidth={1.6} aria-hidden="true" style={{ color: "#34D399" }} />
                        <span>Tổng tài sản tích lũy</span>
                      </span>
                      <strong className="mapp-mono" style={{ display: "block", marginTop: 6, fontSize: 21, color: "#FFFFFF" }}>
                        {profile.infiniteBalance
                          ? "∞ MoonCoin"
                          : `${totalSavingsCountUp.toLocaleString("vi-VN")} MC`}
                      </strong>
                    </div>

                    <div className="mapp-v2-subcard">
                      <span style={{ fontSize: 12, color: "rgba(203, 213, 225, 0.72)", display: "flex", alignItems: "center", gap: 6 }}>
                        <Heart size={13.5} strokeWidth={1.6} aria-hidden="true" style={{ color: "#FB7185" }} />
                        <span>Quỹ chung &amp; Tổ ấm</span>
                      </span>
                      <strong className="mapp-mono" style={{ display: "block", marginTop: 6, fontSize: 21, color: "#FFFFFF" }}>
                        {coupleBankCountUp.toLocaleString("vi-VN")} MC
                      </strong>
                      <span style={{ fontSize: 11, color: "rgba(203, 213, 225, 0.65)" }}>
                        {profile.marriage ? stripEmoji(profile.marriage.houseName) : "Chưa mở tổ ấm"}
                      </span>
                    </div>

                    <div className="mapp-v2-subcard">
                      <span style={{ fontSize: 12, color: "rgba(203, 213, 225, 0.72)", display: "flex", alignItems: "center", gap: 6 }}>
                        <Snowflake size={13.5} strokeWidth={1.6} aria-hidden="true" style={{ color: "#93C5FD" }} />
                        <span>Bông tuyết sự kiện</span>
                      </span>
                      <strong className="mapp-mono" style={{ display: "block", marginTop: 6, fontSize: 21, color: "#FFFFFF" }}>
                        {snowflakesCountUp.toLocaleString("vi-VN")}
                      </strong>
                      <span style={{ fontSize: 11, color: "rgba(203, 213, 225, 0.65)" }}>
                        Đã góp {profile.winter.snowflakesDonated.toLocaleString("vi-VN")} bông tuyết
                      </span>
                    </div>
                  </div>
                </motion.section>

                {/* 4 Animated SVG Radial Progress Rings (Purple Palette) */}
                <div className="mapp-v2-rings-grid">
                  <RadialGoalRingCard
                    label="Tiến Độ Cấp Tiếp Theo"
                    sublabel={profile.infiniteExp ? "Cấp ∞" : `Cấp ${profile.level}`}
                    detail={
                      profile.infiniteExp
                        ? "EXP Vô hạn"
                        : `${profile.xp.toLocaleString("vi-VN")} / ${profile.xpRequired.toLocaleString("vi-VN")} EXP`
                    }
                    percent={nextLevelPct}
                    color="#a855f7"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <RadialGoalRingCard
                    label="Mốc Chuỗi 30 Ngày"
                    sublabel="Điểm danh"
                    detail={`${profile.dailyStreak.toLocaleString("vi-VN")} / 30 ngày liên tiếp`}
                    percent={streakGoalPct}
                    color="#c084fc"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <RadialGoalRingCard
                    label="Thâm Niên Ca Làm"
                    sublabel="Nghề nghiệp"
                    detail={`${profile.workJobs.toLocaleString("vi-VN")} / ${workGoalCap} ca · ${stripEmoji(profile.workTierTitle)}`}
                    percent={workGoalPct}
                    color="#e879f9"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <RadialGoalRingCard
                    label="Mục Tiêu Tích Sản"
                    sublabel="Ví & Ngân hàng"
                    detail={
                      profile.infiniteBalance
                        ? "Hạn mức Vô hạn"
                        : `${totalSavingsAndWallet.toLocaleString("vi-VN")} / ${savingsCap.toLocaleString("vi-VN")} MC`
                    }
                    percent={savingsGoalPct}
                    color="#8b5cf6"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />
                </div>
              </div>
            ) : null}

            {/* ==================== TAB 3: THỐNG KÊ ==================== */}
            {activeTab === "analytics" ? (
              <div style={{ display: "grid", gap: 18 }}>
                <div className="mapp-v2-kpi-row">
                  <StatCard
                    title="Tổng Tài Sản Ròng"
                    value={totalSavingsAndWallet}
                    suffix="MC"
                    displayOverride={
                      profile.infiniteBalance ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "#FDE68A" }}>
                          <InfinityIcon size={22} strokeWidth={1.8} />
                          <span>Vô hạn</span>
                        </span>
                      ) : undefined
                    }
                    change={`Khung ${timeframe}`}
                    subtext="Ví + Ngân hàng + Quỹ đôi"
                    icon={TrendingUp}
                    gradient="mint"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="Tổng Ván Mini App"
                    value={totalGamesPlayed}
                    suffix="ván"
                    change={`${totalGameWins} trận thắng`}
                    subtext={`Elo Cờ Vua ${profile.gameHub?.chessElo ?? 1200}`}
                    icon={Gamepad2}
                    gradient="violet"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />

                  <StatCard
                    title="Tương Tác Máy Chủ"
                    value={profile.totalMessages}
                    suffix="tin nhắn"
                    change={`${profile.voiceMinutes.toLocaleString("vi-VN")} phút voice`}
                    subtext="Đồng bộ trực tiếp từ Discord"
                    icon={MessageSquare}
                    gradient="glass"
                    hydrated={isHydrated}
                    replayKey={replayKey}
                  />
                </div>

                <div className="mapp-v2-analytics-grid">
                  {/* Dual-Series Animated SVG Area Chart (pathLength: 0 -> 1 + hover tooltip) */}
                  <motion.section
                    variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                    className="mapp-v2-glass-panel"
                    style={{ padding: 22 }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        marginBottom: 14,
                      }}
                    >
                      <div>
                        <span className="eyebrow" style={{ color: "rgba(226, 232, 240, 0.72)" }}>
                          BIỂU ĐỒ TĂNG TRƯỞNG ({timeframe})
                        </span>
                        <h2 style={{ fontSize: 17, margin: "4px 0 0", color: "#FFFFFF" }}>
                          Xu hướng Tài sản &amp; Điểm hoạt động
                        </h2>
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 11.5 }}>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "#DDD6FE" }}>
                          <span style={{ width: 8, height: 8, borderRadius: 999, background: "#a855f7" }} />
                          <span>MoonCoin</span>
                        </span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: "#F5D0FE" }}>
                          <span style={{ width: 8, height: 8, borderRadius: 999, background: "#e879f9" }} />
                          <span>Hoạt động</span>
                        </span>
                      </div>
                    </div>

                    <div style={{ position: "relative", width: "100%" }}>
                      <svg
                        viewBox={`0 0 ${chartGeom.w} ${chartGeom.h}`}
                        style={{ width: "100%", height: "auto", overflow: "visible" }}
                        role="img"
                        aria-label="Biểu đồ xu hướng tài sản và hoạt động"
                      >
                        <defs>
                          <linearGradient id="mny-area-violet" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.44" />
                            <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
                          </linearGradient>
                          <linearGradient id="mny-area-cyan" x1="0%" y1="0%" x2="0%" y2="100%">
                            <stop offset="0%" stopColor="#e879f9" stopOpacity="0.34" />
                            <stop offset="100%" stopColor="#e879f9" stopOpacity="0" />
                          </linearGradient>
                        </defs>

                        {[0, 0.33, 0.66, 1].map((step) => {
                          const y = chartGeom.padTop + chartGeom.plotH * step;
                          return (
                            <line
                              key={step}
                              x1={24}
                              y1={y}
                              x2={chartGeom.w - 24}
                              y2={y}
                              stroke="rgba(255, 255, 255, 0.08)"
                              strokeDasharray="3 4"
                            />
                          );
                        })}

                        <motion.path
                          d={chartGeom.actArea}
                          fill="url(#mny-area-cyan)"
                          initial={prefersReduced ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.55 }}
                        />
                        <motion.path
                          d={chartGeom.coinsArea}
                          fill="url(#mny-area-violet)"
                          initial={prefersReduced ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ duration: 0.55 }}
                        />

                        <motion.path
                          key={`act-line-${timeframe}-${replayKey}`}
                          d={chartGeom.actLine}
                          fill="none"
                          stroke="#e879f9"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          initial={prefersReduced ? false : { pathLength: 0 }}
                          animate={{ pathLength: isHydrated ? 1 : 0 }}
                          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                        />

                        <motion.path
                          key={`coin-line-${timeframe}-${replayKey}`}
                          d={chartGeom.coinsLine}
                          fill="none"
                          stroke="#c084fc"
                          strokeWidth="2.8"
                          strokeLinecap="round"
                          initial={prefersReduced ? false : { pathLength: 0 }}
                          animate={{ pathLength: isHydrated ? 1 : 0 }}
                          transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
                          style={{ filter: "drop-shadow(0 0 8px rgba(168, 85, 247, 0.55))" }}
                        />

                        {chartGeom.pts.map((pt, idx) => {
                          const isHovered = hoveredAreaIdx === idx;
                          return (
                            <g
                              key={pt.data.label}
                              onPointerEnter={() => setHoveredAreaIdx(idx)}
                              onPointerLeave={() => setHoveredAreaIdx(null)}
                              style={{ cursor: "pointer" }}
                            >
                              <rect
                                x={pt.x - 24}
                                y={0}
                                width={48}
                                height={chartGeom.h}
                                fill="transparent"
                              />
                              {isHovered ? (
                                <line
                                  x1={pt.x}
                                  y1={chartGeom.padTop}
                                  x2={pt.x}
                                  y2={chartGeom.padTop + chartGeom.plotH}
                                  stroke="rgba(255, 255, 255, 0.32)"
                                  strokeWidth="1"
                                />
                              ) : null}
                              <circle
                                cx={pt.x}
                                cy={pt.yCoins}
                                r={isHovered ? 5.5 : 3.5}
                                fill="#F5D0FE"
                                stroke="#7e22ce"
                                strokeWidth="2"
                              />
                              <text
                                x={pt.x}
                                y={chartGeom.h - 6}
                                textAnchor="middle"
                                fill="rgba(203, 213, 225, 0.7)"
                                fontSize="10.5"
                              >
                                {pt.data.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>

                      {hoveredAreaIdx !== null && chartGeom.pts[hoveredAreaIdx] ? (
                        <div
                          className="mapp-mono"
                          style={{
                            marginTop: 8,
                            padding: "7px 12px",
                            borderRadius: 11,
                            background: "rgba(32, 20, 62, 0.52)",
                            backdropFilter: "blur(18px) saturate(175%)",
                            border: "1px solid rgba(255, 255, 255, 0.16)",
                            display: "flex",
                            flexWrap: "wrap",
                            justifyContent: "space-between",
                            gap: 10,
                            fontSize: 11.5,
                            color: "#F8FAFC",
                          }}
                        >
                          <span>{chartGeom.pts[hoveredAreaIdx].data.label}</span>
                          <span style={{ color: "#E9D5FF" }}>
                            {profile.infiniteBalance &&
                            hoveredAreaIdx === chartGeom.pts.length - 1
                              ? "∞ MoonCoin"
                              : `${chartGeom.pts[hoveredAreaIdx].data.coins.toLocaleString("vi-VN")} MC`}
                          </span>
                          <span style={{ color: "#F5D0FE" }}>
                            {chartGeom.pts[hoveredAreaIdx].data.activity.toLocaleString("vi-VN")} điểm HĐ
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </motion.section>

                  {/* Multi-Segment Animated SVG Donut Chart */}
                  <motion.section
                    variants={prefersReduced ? undefined : DASHBOARD_CARD_DEBLUR_VARIANTS}
                    className="mapp-v2-glass-panel"
                    style={{ padding: 22, display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 14 }}
                  >
                    <div>
                      <span className="eyebrow" style={{ color: "rgba(226, 232, 240, 0.72)" }}>
                        CƠ CẤU TÀI KHOẢN
                      </span>
                      <h2 style={{ fontSize: 17, margin: "4px 0 0", color: "#FFFFFF" }}>
                        Phân bổ nguồn lực thực
                      </h2>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: 16,
                      }}
                    >
                      {(() => {
                        const size = 148;
                        const stroke = 16;
                        const r = (size - stroke * 2) / 2;
                        const circ = 2 * Math.PI * r;
                        return (
                          <div style={{ position: "relative", width: size, height: size, display: "grid", placeItems: "center" }}>
                            <svg
                              width={size}
                              height={size}
                              viewBox={`0 0 ${size} ${size}`}
                              style={{ transform: "rotate(-90deg)" }}
                              aria-hidden="true"
                            >
                              <circle
                                cx={size / 2}
                                cy={size / 2}
                                r={r}
                                fill="none"
                                stroke="rgba(255, 255, 255, 0.08)"
                                strokeWidth={stroke}
                              />
                              {donutSegments.map((seg, idx) => {
                                const segLen = (seg.rawPct / 100) * circ;
                                if (segLen <= 0) return null;
                                const startOffset = -(seg.startPct / 100) * circ;
                                return (
                                  <motion.circle
                                    key={`${seg.key}-${replayKey}`}
                                    cx={size / 2}
                                    cy={size / 2}
                                    r={r}
                                    fill="none"
                                    stroke={seg.color}
                                    strokeWidth={stroke}
                                    strokeDasharray={`${segLen} ${circ}`}
                                    initial={
                                      prefersReduced
                                        ? false
                                        : { strokeDashoffset: circ }
                                    }
                                    animate={{
                                      strokeDashoffset: isHydrated ? startOffset : circ,
                                    }}
                                    transition={{
                                      duration: 0.85,
                                      delay: idx * 0.07,
                                      ease: [0.22, 1, 0.36, 1],
                                    }}
                                  />
                                );
                              })}
                            </svg>
                            <div style={{ position: "absolute", textAlign: "center" }}>
                              <span
                                className="mapp-mono"
                                style={{
                                  display: "block",
                                  fontSize: 16,
                                  fontWeight: 700,
                                  color: "#FFFFFF",
                                }}
                              >
                                {profile.infiniteExp ? "Cấp ∞" : `Cấp ${profile.level}`}
                              </span>
                              <span style={{ fontSize: 10.5, color: "rgba(203, 213, 225, 0.68)" }}>
                                @{profile.username}
                              </span>
                            </div>
                          </div>
                        );
                      })()}

                      <div style={{ width: "100%", display: "grid", gap: 7 }}>
                        {donutSegments.map((seg) => (
                          <div
                            key={seg.key}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              gap: 8,
                              fontSize: 12,
                              padding: "5px 8px",
                              borderRadius: 9,
                              background: "rgba(255, 255, 255, 0.04)",
                            }}
                          >
                            <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: "rgba(241, 245, 249, 0.86)" }}>
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: 999,
                                  background: seg.color,
                                  boxShadow: `0 0 8px ${seg.color}`,
                                }}
                              />
                              <span>{seg.label}</span>
                            </span>
                            <span className="mapp-mono" style={{ fontSize: 11.5, color: "#E2E8F0" }}>
                              {seg.display} ({seg.pct}%)
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.section>
                </div>
              </div>
            ) : null}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
