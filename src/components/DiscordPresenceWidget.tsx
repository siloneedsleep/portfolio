import { useEffect, useState } from "react";
import { Code2, ExternalLink, Gamepad2 } from "lucide-react";
import { siDiscord, siSpotify } from "simple-icons";
import { profileConfig } from "../config/profile";
import type { DiscordStatus, LanyardActivity, LanyardData } from "../hooks/useLanyard";
import { SimpleIcon } from "./SimpleIcon";

interface DiscordPresenceWidgetProps {
  data: LanyardData | null;
  status: DiscordStatus;
  monitored: boolean;
  loading: boolean;
}

const STATUS_LABEL: Record<DiscordStatus, string> = {
  online: "Online",
  idle: "Idle",
  dnd: "Do Not Disturb",
  offline: "Offline",
};

const STATUS_DOT: Record<DiscordStatus, string> = {
  online: "bg-[#6ee7b7]",
  idle: "bg-[#f59e0b]",
  dnd: "bg-[#f87171]",
  offline: "bg-[#9F7374]/60",
};

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

function resolveActivityAsset(
  raw: string | undefined,
  applicationId: string | undefined,
): string | null {
  if (!raw) return null;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("mp:external/")) {
    return `https://media.discordapp.net/external/${raw.slice("mp:external/".length)}`;
  }
  if (raw.startsWith("mp:attachments/")) {
    return `https://media.discordapp.net/attachments/${raw.slice("mp:attachments/".length)}`;
  }
  if (raw.startsWith("spotify:")) {
    return `https://i.scdn.co/image/${raw.slice("spotify:".length)}`;
  }
  if (applicationId) {
    return `https://cdn.discordapp.com/app-assets/${applicationId}/${raw}.png`;
  }
  return null;
}

function pickPrimaryActivity(activities: LanyardActivity[]): LanyardActivity | null {
  return activities.find((a) => a.type !== 4 && a.name && a.name !== "Spotify") ?? null;
}

function pickCustomStatus(activities: LanyardActivity[]): LanyardActivity | null {
  return activities.find((a) => a.type === 4 && Boolean(a.state?.trim())) ?? null;
}

function activityVerb(type: number): string {
  switch (type) {
    case 1:
      return "Streaming";
    case 2:
      return "Listening to";
    case 3:
      return "Watching";
    case 5:
      return "Competing in";
    default:
      return "Playing";
  }
}

export function DiscordPresenceWidget({
  data,
  status,
  monitored,
  loading,
}: DiscordPresenceWidgetProps) {
  const [now, setNow] = useState(() => Date.now());
  const [imgErr, setImgErr] = useState(false);

  const hasTimedActivity = Boolean(
    data?.spotify?.timestamps || data?.activities.some((a) => a.timestamps?.start),
  );

  useEffect(() => {
    if (!hasTimedActivity) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasTimedActivity]);

  const spotify = data?.listening_to_spotify ? data.spotify : null;
  const activity = data && status !== "offline" ? pickPrimaryActivity(data.activities) : null;
  const customStatus = data && status !== "offline" ? pickCustomStatus(data.activities) : null;
  const handle = data?.discord_user?.username
    ? `@${data.discord_user.username}`
    : profileConfig.handle;

  useEffect(() => {
    setImgErr(false);
  }, [activity?.assets?.large_image, spotify?.album_art_url]);

  if (spotify) {
    const duration = Math.max(1, spotify.timestamps.end - spotify.timestamps.start);
    const elapsed = Math.min(duration, Math.max(0, now - spotify.timestamps.start));
    const progressPct = Math.min(100, (elapsed / duration) * 100);

    return (
      <div className="rounded-xl border border-[#9F7374]/22 bg-[#21120F]/70 p-3.5 transition-colors hover:border-[#9F7374]/35">
        <div className="flex items-center gap-3">
          <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#9F7374]/25 bg-[#1a0d0b]">
            <img
              src={spotify.album_art_url}
              alt={spotify.album}
              className="h-full w-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-wider text-emerald-400">
              <SimpleIcon icon={siSpotify} className="h-3 w-3 shrink-0 text-emerald-400" />
              Listening to Spotify
            </div>
            <div className="truncate text-[13px] font-medium text-[#f5e6e6]">{spotify.song}</div>
            <div className="truncate text-xs text-[#b89b9b]">by {spotify.artist}</div>
          </div>
        </div>

        <div className="mt-3 space-y-1.5">
          <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#9F7374]/20">
            <div
              className="h-full rounded-full bg-[#d4a5a6] transition-[width] duration-700 ease-linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-[10px] tabular-nums text-[#b89b9b]/80">
            <span>{formatDuration(elapsed)}</span>
            <span>{formatDuration(duration)}</span>
          </div>
        </div>
      </div>
    );
  }

  if (activity) {
    const largeSrc = resolveActivityAsset(activity.assets?.large_image, activity.application_id);
    const smallSrc = resolveActivityAsset(activity.assets?.small_image, activity.application_id);
    const isCode = /visual studio|vscode|cursor|neovim|intellij|webstorm/i.test(activity.name);
    const startTs = activity.timestamps?.start;
    const endTs = activity.timestamps?.end;
    const hasProgressBar = Boolean(startTs && endTs && endTs > startTs);
    const durationMs = hasProgressBar ? Math.max(1, endTs! - startTs!) : 0;
    const elapsedMs = startTs
      ? hasProgressBar
        ? Math.min(durationMs, Math.max(0, now - startTs))
        : now - startTs
      : null;
    const progressPct = hasProgressBar && elapsedMs !== null
      ? Math.min(100, (elapsedMs / durationMs) * 100)
      : 0;

    return (
      <div className="rounded-xl border border-[#9F7374]/22 bg-[#21120F]/70 p-3.5 transition-colors hover:border-[#9F7374]/35">
        <div className="flex items-center gap-3">
          <div className="relative h-11 w-11 shrink-0">
            {largeSrc && !imgErr ? (
              <img
                src={largeSrc}
                alt={activity.name}
                onError={() => setImgErr(true)}
                className="h-11 w-11 rounded-lg border border-[#9F7374]/25 object-cover"
              />
            ) : (
              <div className="grid h-11 w-11 place-items-center rounded-lg border border-[#9F7374]/25 bg-[#1a0d0b] text-[#d4a5a6]">
                {isCode ? (
                  <Code2 className="h-5 w-5" strokeWidth={1.5} />
                ) : (
                  <Gamepad2 className="h-5 w-5" strokeWidth={1.5} />
                )}
              </div>
            )}
            {smallSrc ? (
              <img
                src={smallSrc}
                alt=""
                className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border border-[#21120F] bg-[#1a0d0b] object-cover"
              />
            ) : null}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-mono text-[10.5px] uppercase tracking-wider text-[#d4a5a6]">
                {activityVerb(activity.type)}
              </span>
              {!hasProgressBar && elapsedMs !== null && elapsedMs >= 0 ? (
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#b89b9b]/80">
                  {formatDuration(elapsedMs)}
                </span>
              ) : null}
            </div>
            <div className="truncate text-[13px] font-medium text-[#f5e6e6]">{activity.name}</div>
            {activity.details ? (
              <div className="truncate text-xs text-[#e6d0d0]">{activity.details}</div>
            ) : null}
            {activity.state ? (
              <div className="truncate text-[11px] text-[#b89b9b]">{activity.state}</div>
            ) : null}
          </div>
        </div>

        {hasProgressBar && elapsedMs !== null ? (
          <div className="mt-3 space-y-1.5">
            <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#9F7374]/20">
              <div
                className="h-full rounded-full bg-[#d4a5a6] transition-[width] duration-700 ease-linear"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between font-mono text-[10px] tabular-nums text-[#b89b9b]/80">
              <span>{formatDuration(elapsedMs)}</span>
              <span>{formatDuration(durationMs)}</span>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  if (customStatus) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#9F7374]/22 bg-[#21120F]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[status]}`} />
          <div className="min-w-0">
            <div className="font-mono text-[10.5px] text-[#b89b9b]">
              Discord • {STATUS_LABEL[status]}
            </div>
            <div className="truncate text-xs text-[#f3e3e3]">{customStatus.state}</div>
          </div>
        </div>
        <a
          href={profileConfig.socials.discord}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Discord profile"
          className="shrink-0 text-[#b89b9b] transition-colors hover:text-[#f5e6e6]"
        >
          <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} />
        </a>
      </div>
    );
  }

  return (
    <a
      href={profileConfig.socials.discord}
      target="_blank"
      rel="noopener noreferrer"
      className="group flex items-center justify-between gap-3 rounded-xl border border-[#9F7374]/20 bg-[#21120F]/65 px-3.5 py-2.5 transition-colors hover:border-[#9F7374]/38 hover:bg-[#21120F]/90"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-[#9F7374]/22 bg-[#180c0a] text-[#b89b9b] transition-colors group-hover:text-[#f3e3e3]">
          <SimpleIcon icon={siDiscord} className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#f3e3e3]/90">
            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[status]}`} />
            <span>Discord • {loading ? "Connecting..." : STATUS_LABEL[status]}</span>
          </div>
          <div className="truncate font-mono text-[10.5px] text-[#b89b9b]/80">
            {monitored
              ? `${handle} — ${status === "offline" ? "Away or dreaming quietly" : "Active on Discord"}`
              : `${handle} — Away or dreaming quietly`}
          </div>
        </div>
      </div>
      <ExternalLink
        className="h-3.5 w-3.5 shrink-0 text-[#9F7374]/70 transition-colors group-hover:text-[#f3e3e3]"
        strokeWidth={1.5}
      />
    </a>
  );
}
