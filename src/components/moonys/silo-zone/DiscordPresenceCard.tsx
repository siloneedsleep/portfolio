"use client";

import { ExternalLink, Radio } from "lucide-react";
import React, { useEffect, useState } from "react";
import type {
  SiloPresenceButton,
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

export type DiscordPresenceCardProps = {
  presenceEnabled: boolean;
  status: SiloPresenceStatus;
  type: SiloPresenceType;
  name: string;
  details: string;
  state: string;
  largeImage: string;
  smallImage: string;
  applicationId?: string;
  streamUrl?: string;
  buttons: SiloPresenceButton[];
  userTag?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  startedAt?: string | null;
  isLivePreview?: boolean;
  isHostOnline?: boolean;
  isStreamActive?: boolean;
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

function formatElapsed(startedAt: string | null | undefined, nowMs: number): string | null {
  if (!startedAt) return null;
  const parsed = Date.parse(startedAt);
  if (Number.isNaN(parsed)) return null;
  const totalSec = Math.max(0, Math.floor((nowMs - parsed) / 1000));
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
  applicationId,
  streamUrl,
  buttons,
  userTag,
  displayName,
  avatarUrl,
  startedAt,
  isLivePreview = false,
  isHostOnline = false,
  isStreamActive = false,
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
    if (!startedAt) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  const effectiveStatus: SiloPresenceStatus = isHostOnline || isLivePreview ? status : "invisible";
  const statusMeta = STATUS_META[effectiveStatus];
  const resolvedName = (displayName || "Silo").trim() || "Silo";
  const resolvedTag = (userTag || "@siloneedsleep").trim() || "@siloneedsleep";
  const largeSrc = resolvePresenceImagePreviewUrl(largeImage, applicationId);
  const smallSrc = resolvePresenceImagePreviewUrl(smallImage, applicationId);
  const elapsed = formatElapsed(startedAt, nowMs);
  const visibleButtons = (buttons || []).filter((b) => b.label.trim() && b.url.trim()).slice(0, 2);

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] border-t-white/[0.16] bg-[#11131A]">
      {/* Profile Banner */}
      <div className="relative h-24 bg-[#181B26]">
        <div
          className="absolute inset-0"
          style={{
            background:
              type === 1 && presenceEnabled
                ? "linear-gradient(125deg, #27173E 0%, #141622 65%, #11131A 100%)"
                : "linear-gradient(125deg, #1B1E2E 0%, #12141D 60%, #0C0E14 100%)",
          }}
        />
        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          {isStreamActive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F23F43]/40 bg-[#F23F43]/15 px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#FECACA]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F23F43]" />
              Live trên Discord
            </span>
          ) : isLivePreview ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.12] bg-[#08090D]/75 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#EDEDEF]">
              Xem trước trực tiếp
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.10] bg-[#08090D]/70 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#8A8F98]">
              Hồ sơ Discord
            </span>
          )}
        </div>
      </div>

      {/* Avatar & Identity */}
      <div className="px-5 pb-5">
        <div className="-mt-11 mb-3 flex items-end justify-between gap-3">
          <div className="relative h-20 w-20 shrink-0 rounded-full bg-[#11131A] p-1">
            {avatarUrl && !avatarErr ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={avatarUrl}
                alt={resolvedName}
                width={72}
                height={72}
                onError={() => setAvatarErr(true)}
                className="h-[72px] w-[72px] rounded-full object-cover"
              />
            ) : (
              <div className="grid h-[72px] w-[72px] place-items-center rounded-full border border-white/[0.08] bg-[#191C28] text-xl font-semibold text-[#EDEDEF]">
                {resolvedName.charAt(0).toUpperCase()}
              </div>
            )}

            {/* Authentic Discord Status Dot */}
            <span
              title={statusMeta.label}
              className="absolute bottom-1 right-1 grid h-6 w-6 place-items-center rounded-full bg-[#11131A]"
            >
              {effectiveStatus === "online" ? (
                <span className="h-4 w-4 rounded-full bg-[#23A55A]" />
              ) : effectiveStatus === "idle" ? (
                <span className="relative h-4 w-4 rounded-full bg-[#F0B232]">
                  <span className="absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full bg-[#11131A]" />
                </span>
              ) : effectiveStatus === "dnd" ? (
                <span className="grid h-4 w-4 place-items-center rounded-full bg-[#F23F43]">
                  <span className="h-[3px] w-2.5 rounded-full bg-[#11131A]" />
                </span>
              ) : (
                <span className="h-4 w-4 rounded-full border-[3px] border-[#80848E] bg-[#11131A]" />
              )}
            </span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] text-[#8A8F98]">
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
          <div className="truncate font-mono text-xs text-[#8A8F98]">
            {resolvedTag}
          </div>
        </div>

        {/* Custom Status (type 4) */}
        {presenceEnabled && type === 4 ? (
          <div className="mt-4 rounded-lg border border-white/[0.08] bg-[#0B0D12] px-3.5 py-2.5">
            <div className="text-[11px] font-medium uppercase tracking-wider text-[#8A8F98]">
              {ACTIVITY_TYPE_LABELS[4]}
            </div>
            <div className="mt-1 text-sm text-[#EDEDEF]">
              {state.trim() || name.trim() || "Đang hoạt động tại Silo Zone"}
            </div>
          </div>
        ) : null}

        {/* Rich Activity Block (types 0, 1, 2, 3, 5) */}
        {presenceEnabled && type !== 4 ? (
          <div className="mt-4 rounded-lg border border-white/[0.08] bg-[#0B0D12] p-3.5">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#EDEDEF]">
                {type === 1 ? (
                  <span className="h-2 w-2 rounded-full bg-[#9147FF]" />
                ) : (
                  <Radio size={12} strokeWidth={1.5} className="text-[#8A8F98]" />
                )}
                {ACTIVITY_TYPE_LABELS[type]}
              </span>
              {elapsed ? (
                <span className="font-mono text-[11px] tabular-nums text-[#8A8F98]">
                  {elapsed}
                </span>
              ) : null}
            </div>

            <div className="flex items-start gap-3">
              <div className="relative h-16 w-16 shrink-0">
                {largeSrc && !largeErr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={largeSrc}
                    alt={name || "Activity"}
                    width={64}
                    height={64}
                    onError={() => setLargeErr(true)}
                    className="h-16 w-16 rounded-lg border border-white/[0.08] object-cover"
                  />
                ) : (
                  <div className="grid h-16 w-16 place-items-center rounded-lg border border-white/[0.08] bg-[#161923] text-[#8A8F98]">
                    <Radio size={22} strokeWidth={1.5} />
                  </div>
                )}

                {smallSrc && !smallErr ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={smallSrc}
                    alt=""
                    width={24}
                    height={24}
                    onError={() => setSmallErr(true)}
                    className="absolute -bottom-1 -right-1 h-6 w-6 rounded-full border-2 border-[#0B0D12] bg-[#161923] object-cover"
                  />
                ) : null}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="truncate text-sm font-semibold text-[#EDEDEF]">
                  {name.trim() || "Moonys Hub"}
                </div>
                {details.trim() ? (
                  <div className="truncate text-xs text-[#C7CAD1]">{details.trim()}</div>
                ) : null}
                {state.trim() ? (
                  <div className="truncate text-xs text-[#8A8F98]">{state.trim()}</div>
                ) : null}
                {type === 1 && streamUrl?.trim() ? (
                  <div className="truncate pt-0.5 font-mono text-[10.5px] text-[#8A8F98]">
                    {streamUrl.trim()}
                  </div>
                ) : null}
              </div>
            </div>

            {visibleButtons.length > 0 ? (
              <div className="mt-3 grid gap-2">
                {visibleButtons.map((btn, idx) => (
                  <a
                    key={`${btn.label}-${idx}`}
                    href={btn.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.06] px-3 text-xs font-medium text-[#EDEDEF] transition-colors hover:border-white/[0.16] hover:bg-white/[0.10]"
                  >
                    <span className="truncate">{btn.label}</span>
                    <ExternalLink size={11.5} strokeWidth={1.5} className="shrink-0 opacity-70" />
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}

        {!presenceEnabled ? (
          <div className="mt-4 rounded-lg border border-dashed border-white/[0.10] bg-[#0B0D12]/60 px-3.5 py-4 text-center text-xs text-[#8A8F98]">
            Custom Presence đang tắt. Tài khoản chỉ hiển thị trạng thái mặc định của Discord.
          </div>
        ) : null}
      </div>
    </div>
  );
}
