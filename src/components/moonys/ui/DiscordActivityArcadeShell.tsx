"use client";

import { Check, Coins, Home, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import React, { useState } from "react";
import {
  EconomyBotBanBanner,
  FullBotBanLockCard,
} from "@/components/moonys/bot-ban-banner";
import { useDiscordActivity } from "@/components/moonys/discord-activity-provider";
import type { BotBanInfo } from "@/src/lib/bot-ban";
import type { LiveUserProfile } from "@/src/lib/moonys-db";

export function DiscordActivityArcadeShell({
  displayName,
  avatarUrl,
  isAdmin,
  effectiveBan,
  profile,
  children,
}: {
  displayName: string;
  avatarUrl: string;
  isAdmin: boolean;
  effectiveBan: BotBanInfo | null;
  profile: LiveUserProfile | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const activity = useDiscordActivity();
  const [inviteState, setInviteState] = useState<"idle" | "inviting" | "done">("idle");

  const resolvedProfile = profile ?? activity.profile;
  const walletText =
    resolvedProfile?.formattedWallet ??
    (typeof resolvedProfile?.wallet === "number"
      ? `${resolvedProfile.wallet.toLocaleString("vi-VN")} MC`
      : "— MC");
  const resolvedName =
    resolvedProfile?.displayName || displayName || resolvedProfile?.username || "Người chơi";
  const resolvedAvatar = resolvedProfile?.avatarUrl || avatarUrl || "/moonys/moonys-avatar.jpg";

  const isLobby = pathname === "/moonys" || pathname === "/moonys/";
  const showFullBanLock = effectiveBan?.scope === "full";
  const showEconomyBanBanner = effectiveBan?.scope === "economy";

  async function handleInviteFriends() {
    if (inviteState === "inviting") return;
    setInviteState("inviting");
    try {
      await activity.shareRoomInvite({
        gameTitle: "Moonys Arcade",
        roomId: activity.instanceId ? activity.instanceId.slice(0, 8).toUpperCase() : "LOBBY",
        roomPath: pathname || "/moonys",
      });
      setInviteState("done");
      window.setTimeout(() => setInviteState("idle"), 2200);
    } catch {
      setInviteState("idle");
    }
  }

  return (
    <div
      className="h-[100dvh] w-full overflow-hidden flex flex-col bg-[#0B0616]/90 text-[#EDEDEF]"
      data-activity-arcade="true"
      data-pip={activity.isPip ? "true" : "false"}
    >
      {/* Ultra-compact 48px Discord Activity Top Bar */}
      <header
        className="h-12 min-h-[48px] max-h-[48px] shrink-0 w-full px-2.5 sm:px-3.5 flex items-center justify-between gap-2 border-b border-purple-300/15 bg-[#120922]/90 backdrop-blur-xl z-20"
        aria-label="Thanh điều hướng Moonys Discord Activity"
      >
        {/* Left: Moonys Avatar + Sảnh Game button */}
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href="/moonys"
            className="inline-flex items-center gap-2 shrink-0 group focus:outline-none"
            title="Về Sảnh Game Moonys"
          >
            <span className="relative h-7 w-7 rounded-full overflow-hidden ring-1 ring-purple-300/40 shadow-[0_0_12px_rgba(168,85,247,0.35)] shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/moonys/moonys-avatar.jpg"
                alt="Moonys"
                width={28}
                height={28}
                className="h-full w-full object-cover"
              />
            </span>
            <span className="hidden md:inline-flex items-center gap-1.5 font-mono text-[11px] font-bold tracking-[0.16em] text-purple-100/95">
              MOONYS
              <span className="rounded px-1.5 py-0.5 text-[9px] font-semibold tracking-wider bg-purple-500/20 text-purple-200 border border-purple-400/30">
                ARCADE
              </span>
            </span>
          </Link>

          <Link
            href="/moonys"
            className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold transition-all border shrink-0 ${
              isLobby
                ? "bg-purple-500/25 border-purple-300/40 text-white shadow-[0_0_12px_rgba(168,85,247,0.28)]"
                : "bg-white/[0.06] hover:bg-white/[0.12] border-white/15 text-purple-100"
            }`}
            aria-current={isLobby ? "page" : undefined}
          >
            <Home size={14} strokeWidth={1.8} aria-hidden="true" />
            <span>Sảnh Game</span>
          </Link>
        </div>

        {/* Right: Live MoonCoin Wallet Pill + Invite Friends Button + User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full bg-amber-400/12 border border-amber-300/30 text-amber-200 text-xs font-semibold tabular-nums shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            title={`Ví MoonCoin của ${resolvedName}`}
          >
            <Coins size={14} strokeWidth={1.9} className="text-amber-300 shrink-0" aria-hidden="true" />
            <span className="max-w-[110px] sm:max-w-[150px] truncate">{walletText}</span>
          </div>

          <button
            type="button"
            onClick={() => void handleInviteFriends()}
            disabled={inviteState === "inviting"}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-xs font-semibold bg-gradient-to-r from-indigo-500/90 to-purple-500/90 hover:from-indigo-400 hover:to-purple-400 text-white border border-purple-200/30 shadow-[0_0_14px_rgba(139,92,246,0.38)] transition-all active:scale-[0.98]"
            title="Mời bạn bè trong Discord vào chơi cùng"
          >
            {inviteState === "done" ? (
              <>
                <Check size={14} strokeWidth={2.2} aria-hidden="true" />
                <span className="hidden xs:inline">Đã mời</span>
              </>
            ) : (
              <>
                <Users size={14} strokeWidth={1.9} aria-hidden="true" />
                <span>Mời bạn</span>
              </>
            )}
          </button>

          <span
            className="hidden sm:inline-flex h-7 w-7 rounded-full overflow-hidden ring-1 ring-white/20 shrink-0"
            title={resolvedName}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolvedAvatar}
              alt={resolvedName}
              width={28}
              height={28}
              className="h-full w-full object-cover"
            />
          </span>
        </div>
      </header>

      {/* Main Activity Viewport */}
      <main
        className={`flex-1 min-h-0 w-full overflow-y-auto overflow-x-hidden relative z-10 ${
          isLobby ? "p-2.5 sm:p-4" : "p-2.5 sm:p-4"
        }`}
      >
        {showFullBanLock && effectiveBan ? (
          <div className="max-w-xl mx-auto py-4">
            <FullBotBanLockCard ban={effectiveBan} isAdmin={isAdmin} />
          </div>
        ) : (
          <div className="h-full w-full max-w-[1360px] mx-auto flex flex-col">
            {showEconomyBanBanner && effectiveBan ? (
              <div className="mb-2.5 shrink-0">
                <EconomyBotBanBanner ban={effectiveBan} />
              </div>
            ) : null}
            <div className="flex-1 min-h-0">{children}</div>
          </div>
        )}
      </main>
    </div>
  );
}
