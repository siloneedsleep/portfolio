import {
  AlertCircle,
  Award,
  Bot,
  CalendarClock,
  CircleDot,
  Crown,
  Flame,
  FlaskConical,
  Gamepad2,
  Gem,
  Grid3x3,
  Hash,
  HeartHandshake,
  Laugh,
  Layers,
  Medal,
  Moon,
  ShieldCheck,
  Skull,
  Sparkles,
  ThumbsUp,
  Trophy,
} from "lucide-react";
import { cn } from "@/lib/utils";

const EMOJI_STRIP_RE =
  /[\p{Extended_Pictographic}\uFE0E\uFE0F\u200D\u2600-\u27BF]+/gu;

export function stripEmoji(input: string | null | undefined): string {
  if (!input) return "";
  return input
    .replace(EMOJI_STRIP_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function RoleTierIcon({
  tier,
  size = 14,
  className,
}: {
  tier?: string | null;
  size?: number;
  className?: string;
}) {
  const norm = (tier ?? "").toUpperCase();
  if (norm === "OWNER_BOT" || norm === "OWNER_SERVER" || norm === "OWNER") {
    return <Crown size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
  }
  if (norm === "BOT_ADMIN" || norm === "STAFF") {
    return (
      <ShieldCheck size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
    );
  }
  if (norm === "EVENT_MANAGER") {
    return (
      <CalendarClock size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
    );
  }
  if (norm === "TESTER") {
    return (
      <FlaskConical size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
    );
  }
  return <Moon size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
}

export function RingTierIcon({
  ringKey,
  size = 15,
  className,
}: {
  ringKey?: string | null;
  size?: number;
  className?: string;
}) {
  switch (ringKey) {
    case "owner_bot":
      return <Crown size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "diamond_ring":
      return <Gem size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "gold_ring":
      return <Award size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "silver_ring":
      return <Medal size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    default:
      return (
        <HeartHandshake
          size={size}
          strokeWidth={1.5}
          className={className}
          aria-hidden="true"
        />
      );
  }
}

export function UnoEmoteIcon({
  emoteId,
  size = 16,
  className,
}: {
  emoteId: string;
  size?: number;
  className?: string;
}) {
  switch (emoteId) {
    case "\uD83D\uDE02":
    case "laugh":
      return <Laugh size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "\uD83D\uDE31":
    case "shock":
      return (
        <AlertCircle size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
      );
    case "\uD83D\uDD25":
    case "flame":
      return <Flame size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "\uD83D\uDC80":
    case "skull":
      return <Skull size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "\uD83D\uDC4F":
    case "clap":
      return (
        <ThumbsUp size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
      );
    default:
      return (
        <Sparkles size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
      );
  }
}

export function GameKindIcon({
  game,
  size = 16,
  className,
}: {
  game: "uno" | "chess" | "caro" | "connect4" | "2048" | string;
  size?: number;
  className?: string;
}) {
  switch (game) {
    case "uno":
      return <Layers size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "chess":
      return <Crown size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    case "caro":
      return (
        <Grid3x3 size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
      );
    case "connect4":
      return (
        <CircleDot size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
      );
    case "2048":
      return <Hash size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
    default:
      return (
        <Gamepad2 size={size} strokeWidth={1.5} className={className} aria-hidden="true" />
      );
  }
}

export function RankMedalBadge({
  rank,
  className,
}: {
  rank: number;
  className?: string;
}) {
  if (rank === 1) {
    return (
      <span
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-md border border-amber-300/35 bg-amber-300/10 text-amber-200",
          className,
        )}
        title="Hạng 1"
      >
        <Trophy size={14} strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-300/25 bg-slate-300/10 text-slate-200",
          className,
        )}
        title="Hạng 2"
      >
        <Medal size={14} strokeWidth={1.5} aria-hidden="true" />
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span
        className={cn(
          "inline-flex h-7 w-7 items-center justify-center rounded-md border border-orange-300/25 bg-orange-300/10 text-orange-200",
          className,
        )}
        title="Hạng 3"
      >
        <Award size={14} strokeWidth={1.5} className={className} aria-hidden="true" />
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-white/[0.08] bg-[#11131A] px-1.5 font-mono text-xs text-[#8A8F98] tabular-nums",
        className,
      )}
    >
      #{String(rank).padStart(2, "0")}
    </span>
  );
}

export function BotIndicatorIcon({
  size = 13,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return <Bot size={size} strokeWidth={1.5} className={className} aria-hidden="true" />;
}
