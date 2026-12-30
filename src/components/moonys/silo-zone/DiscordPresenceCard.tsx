"use client";

import { ExternalLink, Radio } from "lucide-react";
import React, { useEffect, useState } from "react";
import type {
  SiloPresenceButton,
  SiloPresenceMode,
  SiloPresenceStatus,
  SiloPresenceType,
} from "@/src/lib/silo-zone";

function resolvePresenceImagePreviewUrl(
  raw: string | null | undefined,
  appId?: string | null,
): string | null {
  const val = String(raw ?? "").trim();
  if (!val) return null;
  if (/^https:\/\//i.test(val) || /^http:\/\//i.test(val)) return val;
  if (val.startsWith("mp:attachments/")) {
    return `https://media.discordapp.net/attachments/${val.slice("mp:attachments/".length)}`;
  }
  if (val.startsWith("mp:external/")) {
    return `https://media.discordapp.net/external/${val.slice("mp:external/".length)}`;
  }
  if (appId && /^\d{17,20}$/.test(appId.trim()) && /^[a-zA-Z0-9_-]{1,128}$/.test(val)) {
    return `https://cdn.discordapp.com/app-assets/${appId.trim()}/${val}.png`;
  }
  return null;
}

function parseDiscordEmojiPreview(
  raw: string | null | undefined,
): { kind: "custom"; url: string; name: string } | { kind: "unicode"; text: string } | null {
  const val = String(raw ?? "").trim();
  if (!val) return null;
  const m = val.match(/^<(a?):([a-zA-Z0-9_]{1,32}):(\d{17,20})>$/);
  if (m) {
    const ext = m[1] === "a" ? "gif" : "png";
    return {
      kind: "custom",
      name: m[2],
      url: `https://cdn.discordapp.com/emojis/${m[3]}.${ext}?size=48`,
    };
  }
  return { kind: "unicode", text: val };
}

export type DiscordPresenceCardProps = {
  presenceEnabled: boolean;
  status: SiloPresenceStatus;
  type: SiloPresenceType;
  name: string;
  details: string;
  state: string;
  largeImage: string;
  smallImage: string;
  largeText?: string | null;
  smallText?: string | null;
  detailsUrl?: string | null;
  stateUrl?: string | null;
  applicationId?: string;
  streamUrl?: string;
  buttons: SiloPresenceButton[];
  userTag?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  startedAt?: string | null;
  endAt?: string | null;
  partySize?: number | null;
  partyMax?: number | null;
  platform?: string | null;
  customStatusText?: string | null;
  customStatusEmoji?: string | null;
  activeRichMode?: SiloPresenceMode | null;
  activeSlotLabel?: string | null;
  isLivePreview?: boolean;
  isHostOnline?: boolean;
  isStreamActive?: boolean;
  brandName?: string;
};

const ACTIVITY_TYPE_LABELS: Record<SiloPresenceType, string> = {
  0: "Đang chơi",
  1: "Đang phát trực tiếp",
  2: "Đang nghe",
  3: "Đang xem",
  4: "Trạng thái tùy chỉnh",
  5: "Đang thi đấu trong",
};

const STATUS_META: Record<SiloPresenceStatus, { label: string; color: string }> = {
  online: { label: "Trực tuyến", color: "#23A55A" },
  idle: { label: "Vắng mặt", color: "#F0B232" },
  dnd: { label: "Không làm phiền", color: "#F23F43" },
  invisible: { label: "Ẩn danh", color: "#80848E" },
};

const MODE_LABELS: Record<SiloPresenceMode, string> = {
  off: "Tắt",
  static: "Cố định",
  loop: "Xoay vòng",
  random: "Ngẫu nhiên",
  schedule: "Lịch trình",
};

function formatClock(totalSecRaw: number): string {
  const totalSec = Math.max(0, Math.floor(totalSecRaw));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

export function DiscordPresenceCard({
  presenceEnabled,
  status,
  type,
  name,
  details,
  state,
  largeImage,
  smallImage,
  largeText,
  smallText,
  detailsUrl,
  stateUrl,
  applicationId,
  streamUrl,
  buttons,
  userTag,
  displayName,
  avatarUrl,
  startedAt,
  endAt,
  partySize,
  partyMax,
  platform,
  customStatusText,
  customStatusEmoji,
  activeRichMode,
  activeSlotLabel,
  isLivePreview = false,
  isHostOnline = false,
  isStreamActive = false,
  brandName = "Playground",
}: DiscordPresenceCardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [largeErr, setLargeErr] = useState(false);
  const [smallErr, setSmallErr] = useState(false);
  const [avatarErr, setAvatarErr] = useState(false);

  useEffect(() => {
    setLargeErr(false);
  }, [largeImage, applicationId]);

  useEffect(() => {
    setSmallErr(false);
  }, [smallImage, applicationId]);

  useEffect(() => {
    setAvatarErr(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (!startedAt && !endAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt, endAt]);

  const effectiveStatus: SiloPresenceStatus = isHostOnline || isLivePreview ? status : "invisible";
  const statusMeta = STATUS_META[effectiveStatus];
  const resolvedName = (displayName || "Silo").trim() || "Silo";
  const resolvedTag = (userTag || "@siloneedsleep").trim() || "@siloneedsleep";
  const largeSrc = resolvePresenceImagePreviewUrl(largeImage, applicationId);
  const smallSrc = resolvePresenceImagePreviewUrl(smallImage, applicationId);
  const visibleButtons = (buttons || []).filter((b) => b.label.trim() && b.url.trim()).slice(0, 2);

  const startMs = startedAt ? Date.parse(startedAt) : Number.NaN;
  const endMs = endAt ? Date.parse(endAt) : Number.NaN;
  const hasStart = !Number.isNaN(startMs);
  const hasEnd = !Number.isNaN(endMs) && endMs > (hasStart ? startMs : 0);

  const elapsedStr = hasStart ? formatClock((nowMs - startMs) / 1000) : null;
  const remainingStr = hasEnd ? formatClock((endMs - nowMs) / 1000) : null;
  const progressInfo =
    hasStart && hasEnd
      ? {
          current: formatClock(Math.min(endMs - startMs, Math.max(0, nowMs - startMs)) / 1000),
          total: formatClock((endMs - startMs) / 1000),
          pct: Math.max(0, Math.min(100, ((nowMs - startMs) / (endMs - startMs)) * 100)),
        }
      : null;

  const emojiObj = parseDiscordEmojiPreview(customStatusEmoji);
  const hasCustomBubble = Boolean(
    (customStatusText && customStatusText.trim()) || emojiObj,
  );
  const showParty =
    typeof partySize === "number" &&
    partySize > 0 &&
    typeof partyMax === "number" &&
    partyMax >= partySize;

  return (
    <div className="mapp-v2-glass-panel overflow-hidden">
      {/* Translucent Liquid Glass Banner */}
      <div className="relative h-24 border-b border-white/[0.12]">
        <div
          className="absolute inset-0"
          style={{
            background:
              type === 1 && presenceEnabled
                ? "linear-gradient(135deg, rgba(168, 85, 247, 0.34) 0%, rgba(59, 25, 112, 0.36) 55%, rgba(16, 10, 34, 0.45) 100%)"
                : type === 2 && presenceEnabled
                  ? "linear-gradient(135deg, rgba(29, 185, 84, 0.25) 0%, rgba(20, 44, 34, 0.36) 58%, rgba(12, 16, 20, 0.45) 100%)"
                  : "linear-gradient(135deg, rgba(184, 169, 255, 0.22) 0%, rgba(42, 24, 78, 0.32) 58%, rgba(15, 10, 32, 0.42) 100%)",
          }}
        />
        <div className="absolute right-3 top-3 flex flex-wrap items-center justify-end gap-1.5">
          {activeRichMode && activeRichMode !== "off" ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#B8A9FF]/35 bg-[#B8A9FF]/15 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#DDD6FE] backdrop-blur-md">
              {MODE_LABELS[activeRichMode]}
              {activeSlotLabel ? ` · ${activeSlotLabel}` : ""}
            </span>
          ) : null}
          {isStreamActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F23F43]/45 bg-[#F23F43]/20 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#FECACA] backdrop-blur-md">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F23F43]" />
              Live trên Discord
            </span>
          ) : isLivePreview ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.2] bg-white/[0.08] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#EDEDEF] backdrop-blur-md">
              Xem trước trực tiếp
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.16] bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#C7CAD1] backdrop-blur-md">
              Hồ sơ Discord
            </span>
          )}
        </div>
      </div>

      {/* Avatar & Identity */}
      <div className="px-5 pb-5">
        <div className="-mt-11 mb-3 flex items-end justify-between gap-3">
          <div className="relative h-20 w-20 shrink-0 rounded-full border border-white/[0.22] bg-[#160E2B]/80 p-1 backdrop-blur-xl">
            {avatarUrl && !avatarErr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={resolvedName}
                width={72}
                height={72}
                onError={() => setAvatarErr(true)}
                className="h-[70px] w-[70px] rounded-full object-cover"
              />
            ) : (
              <div className="grid h-[70px] w-[70px] place-items-center rounded-full border border-white/[0.14] bg-white/[0.06] text-xl font-semibold text-[#EDEDEF]">
                {resolvedName.charAt(0).toUpperCase()}
              </div>
            )}

            {/* Discord Status Dot */}
            <span
              title={statusMeta.label}
              className="absolute bottom-0.5 right-0.5 grid h-6 w-6 place-items-center rounded-full bg-[#150E2A]"
            >
              {effectiveStatus === "online" ? (
                <span className="h-4 w-4 rounded-full bg-[#23A55A]" />
              ) : effectiveStatus === "idle" ? (
                <span className="relative h-4 w-4 rounded-full bg-[#F0B232]">
                  <span className="absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#150E2A]" />
                </span>
              ) : effectiveStatus === "dnd" ? (
                <span className="grid h-4 w-4 place-items-center rounded-full bg-[#F23F43]">
                  <span className="h-[3px] w-2.5 rounded-full bg-[#150E2A]" />
                </span>
              ) : (
                <span className="h-4 w-4 rounded-full border-[3px] border-[#80848E] bg-[#150E2A]" />
              )}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.15] bg-white/[0.06] px-3 py-1 text-[11px] text-[#E2E4EC] backdrop-blur-md">
            <span
              className="h-2 w-2 rounded-full"
              style={{ backgroundColor: statusMeta.color }}
            />
            {statusMeta.label}
          </span>
        </div>

        <div className="min-w-0">
          <div className="truncate text-lg font-semibold tracking-tight text-[#EDEDEF]">
            {resolvedName}
          </div>
          <div className="truncate font-mono text-xs text-[#A3A8B8]">{resolvedTag}</div>
        </div>

        {/* Simultaneous Custom Status Bubble (type 4 — runs alongside Rich Presence!) */}
        {hasCustomBubble ? (
          <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/[0.14] border-t-white/[0.24] bg-white/[0.05] px-3.5 py-2.5 text-xs text-[#EDEDEF] backdrop-blur-md">
            {emojiObj?.kind === "custom" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={emojiObj.url}
                alt={emojiObj.name}
                width={18}
                height={18}
                className="h-[18px] w-[18px] shrink-0 object-contain"
              />
            ) : emojiObj?.kind === "unicode" ? (
              <span className="shrink-0 text-sm leading-none">{emojiObj.text}</span>
            ) : null}
            <span className="min-w-0 truncate">
              {customStatusText?.trim() || `Đang hoạt động tại ${brandName}`}
            </span>
          </div>
        ) : null}

        {/* Legacy Custom Status only (when type === 4 and no simultaneous bubble) */}
        {presenceEnabled && type === 4 && !hasCustomBubble ? (
          <div className="mt-4 rounded-2xl border border-white/[0.14] border-t-white/[0.24] bg-white/[0.05] px-4 py-3 backdrop-blur-md">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#A3A8B8]">
              {ACTIVITY_TYPE_LABELS[4]}
            </div>
            <div className="mt-1 text-sm text-[#EDEDEF]">
              {state.trim() || name.trim() || `Đang hoạt động tại ${brandName}`}
            </div>
          </div>
        ) : null}

        {/* Rich Activity Block (types 0, 1, 2, 3, 5) */}
        {presenceEnabled && type !== 4 ? (
          <div className="mt-4 rounded-2xl border border-white/[0.14] border-t-white/[0.24] bg-white/[0.05] p-3.5 backdrop-blur-md">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#EDEDEF]">
                {type === 1 ? (
                  <span className="h-2 w-2 rounded-full bg-[#9147FF]" />
                ) : type === 2 ? (
                  <span className="h-2 w-2 rounded-full bg-[#1DB954]" />
                ) : (
                  <Radio size={12} strokeWidth={1.5} className="text-[#C7CAD1]" />
                )}
                {ACTIVITY_TYPE_LABELS[type]}
                {platform ? (
                  <span className="rounded bg-white/[0.10] px-1.5 py-0.5 font-mono text-[9.5px] text-[#D5D8E2]">
                    {platform}
                  </span>
                ) : null}
              </span>
              {!progressInfo && (remainingStr || elapsedStr) ? (
                <span className="font-mono text-[11px] tabular-nums text-[#A3A8B8]">
                  {remainingStr ? `${remainingStr} còn lại` : elapsedStr}
                </span>
              ) : null}
            </div>

            <div className="flex items-start gap-3">
              <div className="relative h-16 w-16 shrink-0" title={largeText || undefined}>
                {largeSrc && !largeErr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={largeSrc}
                    alt={largeText || name || "Activity"}
                    width={64}
                    height={64}
                    onError={() => setLargeErr(true)}
                    className="h-16 w-16 rounded-xl border border-white/[0.16] object-cover"
                  />
                ) : (
                  <div className="grid h-16 w-16 place-items-center rounded-xl border border-white/[0.14] bg-white/[0.06] text-[#A3A8B8]">
                    <Radio size={22} strokeWidth={1.5} />
                  </div>
                )}

                {smallSrc && !smallErr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={smallSrc}
                    alt={smallText || ""}
                    title={smallText || undefined}
                    width={24}
                    height={24}
                    onError={() => setSmallErr(true)}
                    className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full border-2 border-[#170F2E] bg-[#1E1438] object-cover"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="truncate text-sm font-semibold text-[#EDEDEF]">
                  {name.trim() || "Moonys Hub"}
                </div>
                {details.trim() ? (
                  detailsUrl?.trim() ? (
                    <a
                      href={detailsUrl.trim()}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="block truncate text-xs text-[#D5D8E2] hover:underline"
                    >
                      {details.trim()}
                    </a>
                  ) : (
                    <div className="truncate text-xs text-[#D5D8E2]">{details.trim()}</div>
                  )
                ) : null}
                {state.trim() || showParty ? (
                  <div className="truncate text-xs text-[#A3A8B8]">
                    {stateUrl?.trim() && state.trim() ? (
                      <a
                        href={stateUrl.trim()}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="hover:underline"
                      >
                        {state.trim()}
                      </a>
                    ) : (
                      state.trim()
                    )}
                    {showParty ? (
                      <span className="ml-1 font-mono text-[11px] text-[#C7CAD1]">
                        ({partySize} trên {partyMax})
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {type === 1 && streamUrl?.trim() ? (
                  <div className="truncate pt-0.5 font-mono text-[10.5px] text-[#A3A8B8]">
                    {streamUrl.trim()}
                  </div>
                ) : null}
              </div>
            </div>

            {progressInfo ? (
              <div className="mt-3 space-y-1">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.12]">
                  <div
                    className="h-full rounded-full bg-[#EDEDEF] transition-all duration-500"
                    style={{ width: `${progressInfo.pct}%` }}
                  />
                </div>
                <div className="flex justify-between font-mono text-[10px] tabular-nums text-[#A3A8B8]">
                  <span>{progressInfo.current}</span>
                  <span>{progressInfo.total}</span>
                </div>
              </div>
            ) : null}

            {visibleButtons.length > 0 ? (
              <div className="mt-3 grid gap-2">
                {visibleButtons.map((btn, idx) => (
                  <a
                    key={`${btn.label}-${idx}`}
                    href={btn.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.16] border-t-white/[0.26] bg-white/[0.08] px-3 text-xs font-medium text-[#EDEDEF] backdrop-blur-md transition-colors hover:bg-white/[0.14]"
                  >
                    <span className="truncate">{btn.label}</span>
                    <ExternalLink size={11.5} strokeWidth={1.5} className="shrink-0 opacity-75" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {!presenceEnabled && !hasCustomBubble ? (
          <div className="mt-4 rounded-2xl border border-dashed border-white/[0.16] bg-white/[0.03] px-3.5 py-4 text-center text-xs text-[#A3A8B8]">
            AutoPresence đang tắt. Tài khoản chỉ hiển thị trạng thái mặc định của Discord.
          </div>
        ) : null}
      </div>
    </div>
  );
}
