import { useCallback, useEffect, useRef, useState } from "react";
import { Copy, Heart } from "lucide-react";
import { siDiscord, siFacebook, siInstagram, siTiktok } from "simple-icons";
import { profileConfig } from "../config/profile";
import { useLanyard, type DiscordStatus } from "../hooks/useLanyard";
import { DiscordPresenceWidget } from "./DiscordPresenceWidget";
import { SimpleIcon } from "./SimpleIcon";

interface ProfileCardProps {
  entered: boolean;
  onCopyHandle: (handle: string) => void;
}

const STATUS_RING: Record<DiscordStatus, string> = {
  online: "ring-[#6ee7b7]/60",
  idle: "ring-[#f59e0b]/60",
  dnd: "ring-[#f87171]/60",
  offline: "ring-[#9F7374]/45",
};

const STATUS_PHRASES = profileConfig.statusPhrases;

const GLYPHS = "_/\\{}[]<>01X+*#%";

function useScramble(initialText: string) {
  const [display, setDisplay] = useState(initialText);
  const rafRef = useRef<number>(0);

  const run = useCallback((finalText: string, stepMs = 35, onDone?: () => void) => {
    if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    let start: number | undefined;
    let lastWrite: number | undefined;
    let lastResolved = -1;
    const scrambleInterval = Math.min(stepMs, 33);

    const frame = (now: number) => {
      if (start === undefined) start = now;
      const elapsed = now - start;
      const resolved = Math.max(0, Math.floor(elapsed / stepMs));

      if (resolved >= finalText.length || document.hidden) {
        setDisplay(finalText);
        rafRef.current = 0;
        onDone?.();
        return;
      }

      if (
        resolved !== lastResolved ||
        lastWrite === undefined ||
        now - lastWrite >= scrambleInterval
      ) {
        lastResolved = resolved;
        lastWrite = now;
        let next = finalText.slice(0, resolved);
        for (let i = resolved; i < finalText.length; i++) {
          next +=
            finalText[i] === " "
              ? " "
              : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        }
        setDisplay(next);
      }

      rafRef.current = window.requestAnimationFrame(frame);
    };

    rafRef.current = window.requestAnimationFrame(frame);
  }, []);

  useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  return { display, run };
}

export function ProfileCard({ entered, onCopyHandle }: ProfileCardProps) {
  const [clock, setClock] = useState("");
  const [avatarErr, setAvatarErr] = useState(false);
  const lanyard = useLanyard(profileConfig.discordUserId);

  const nameScramble = useScramble(profileConfig.displayName);
  const statusScramble = useScramble(STATUS_PHRASES[0]);
  const coupleScramble = useScramble(profileConfig.coupleLink.label);

  // Sync live Discord avatar if available from Lanyard, fallback to local /avatar.png
  const liveAvatar =
    !avatarErr && lanyard.data?.discord_user?.id && lanyard.data?.discord_user?.avatar
      ? `https://cdn.discordapp.com/avatars/${lanyard.data.discord_user.id}/${lanyard.data.discord_user.avatar}.webp?size=256`
      : profileConfig.avatarUrl;

  const activeUsername = lanyard.data?.discord_user?.username || profileConfig.handle.replace(/^@/, "");

  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("en-GB", {
      timeZone: profileConfig.timezone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    let timerId = 0;
    const tick = () => {
      setClock(fmt.format(new Date()));
      timerId = window.setTimeout(tick, 60000 - (Date.now() % 60000));
    };
    tick();
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    if (!entered) return;
    const t = window.setTimeout(() => nameScramble.run(profileConfig.displayName, 75), 260);
    return () => window.clearTimeout(t);
  }, [entered, nameScramble.run]);

  useEffect(() => {
    if (!entered) return;
    let idx = 0;
    let timerId = 0;

    const schedule = (ms: number) => {
      if (!document.hidden) {
        timerId = window.setTimeout(() => {
          idx = (idx + 1) % STATUS_PHRASES.length;
          statusScramble.run(STATUS_PHRASES[idx], 35, () => schedule(2800));
        }, ms);
      }
    };

    const onVis = () => {
      window.clearTimeout(timerId);
      schedule(2600);
    };

    schedule(2600);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [entered, statusScramble.run]);

  return (
    <article
      className={`relative flex w-full max-w-[460px] flex-col items-center text-center ${
        entered ? "opacity-100" : "opacity-0"
      }`}
    >
      {/* Circular Avatar */}
      <div
        className={`relative ${entered ? "reveal-step" : ""}`}
        style={{ animationDelay: "160ms" }}
      >
        <img
          src={liveAvatar}
          alt={`${profileConfig.displayName} avatar`}
          width={88}
          height={88}
          onError={() => setAvatarErr(true)}
          className={`h-[88px] w-[88px] rounded-full object-cover ring-1 ring-offset-2 ring-offset-[#140a08] transition-transform duration-200 hover:scale-[1.04] active:scale-[0.97] ${STATUS_RING[lanyard.status]}`}
        />
      </div>

      {/* Valky Display Name */}
      <h1
        aria-label={profileConfig.displayName}
        onPointerEnter={() => entered && nameScramble.run(profileConfig.displayName, 75)}
        className={`mt-5 cursor-default select-none text-[56px] font-normal leading-[0.95] tracking-[0.02em] text-[#f5e6e6] ${
          entered ? "reveal-step" : ""
        }`}
        style={{ fontFamily: "var(--font-serif)", animationDelay: "240ms" }}
      >
        {nameScramble.display}
      </h1>

      {/* Thin 28px hairline divider */}
      <div
        className={`my-4 h-[1px] w-7 bg-[#9F7374]/50 ${entered ? "hairline-step" : ""}`}
        style={{ animationDelay: "320ms" }}
        aria-hidden="true"
      />

      {/* Location + Clock + Cycling Scramble Status */}
      <p
        className={`m-0 flex flex-wrap items-baseline justify-center gap-1.5 text-[15px] tracking-[0.02em] text-[#f3e3e3] ${
          entered ? "reveal-step" : ""
        }`}
        style={{ fontFamily: "var(--font-serif)", animationDelay: "360ms" }}
      >
        <span className="text-[#b89b9b]">
          {profileConfig.location} <time className="font-mono text-[12.5px] tabular-nums">{clock || "--:--"}</time>
        </span>
        <span className="text-[#9F7374]/70" aria-hidden="true">
          ·
        </span>
        <span className="inline-flex items-baseline">
          <span className="whitespace-nowrap">{statusScramble.display}</span>
          <span className="terminal-cursor ml-[1px] text-[#9F7374]" aria-hidden="true">
            _
          </span>
        </span>
      </p>

      {/* Live Discord Presence Widget */}
      <div
        className={`mt-5 w-full max-w-[360px] text-left ${entered ? "reveal-step" : ""}`}
        style={{ animationDelay: "430ms" }}
      >
        <DiscordPresenceWidget
          data={lanyard.data}
          status={lanyard.status}
          monitored={lanyard.monitored}
          loading={lanyard.loading}
        />
      </div>

      {/* Borderless Discord + Copy Handle + Couple Cross-link to silo.name.vn */}
      <nav
        aria-label="Links"
        className={`mt-4 flex flex-wrap items-center justify-center gap-3.5 ${
          entered ? "reveal-step" : ""
        }`}
        style={{ animationDelay: "490ms" }}
      >
        <div className="flex items-center gap-1.5">
          <a
            href={profileConfig.socials.discord}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Discord"
            className="group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#b89b9b] transition-all duration-150 hover:-translate-y-0.5 hover:text-[#f5e6e6] active:scale-95"
          >
            <SimpleIcon icon={siDiscord} className="h-[19px] w-[19px]" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#21120F] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e3e3] opacity-0 shadow-md transition-all duration-150 group-hover:-top-7 group-hover:opacity-100"
            >
              Discord
            </span>
          </a>

          <button
            type="button"
            onClick={() => onCopyHandle(activeUsername)}
            aria-label="Copy Discord username"
            className="group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#b89b9b] transition-all duration-150 hover:-translate-y-0.5 hover:text-[#f5e6e6] active:scale-95"
          >
            <Copy className="h-[17px] w-[17px]" strokeWidth={1.6} />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#21120F] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e3e3] opacity-0 shadow-md transition-all duration-150 group-hover:-top-7 group-hover:opacity-100"
            >
              Copy Discord
            </span>
          </button>

          {profileConfig.socials.instagram ? (
            <a
              href={profileConfig.socials.instagram}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#b89b9b] transition-all duration-150 hover:-translate-y-0.5 hover:text-[#f5e6e6] active:scale-95"
            >
              <SimpleIcon icon={siInstagram} className="h-[18px] w-[18px]" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#21120F] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e3e3] opacity-0 shadow-md transition-all duration-150 group-hover:-top-7 group-hover:opacity-100"
              >
                Instagram
              </span>
            </a>
          ) : null}

          {profileConfig.socials.facebook ? (
            <a
              href={profileConfig.socials.facebook}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#b89b9b] transition-all duration-150 hover:-translate-y-0.5 hover:text-[#f5e6e6] active:scale-95"
            >
              <SimpleIcon icon={siFacebook} className="h-[18px] w-[18px]" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#21120F] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e3e3] opacity-0 shadow-md transition-all duration-150 group-hover:-top-7 group-hover:opacity-100"
              >
                Facebook
              </span>
            </a>
          ) : null}

          {profileConfig.socials.tiktok ? (
            <a
              href={profileConfig.socials.tiktok}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="group relative inline-flex h-10 w-10 cursor-pointer items-center justify-center text-[#b89b9b] transition-all duration-150 hover:-translate-y-0.5 hover:text-[#f5e6e6] active:scale-95"
            >
              <SimpleIcon icon={siTiktok} className="h-[18px] w-[18px]" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-[#21120F] px-2 py-0.5 font-mono text-[9.5px] text-[#f3e3e3] opacity-0 shadow-md transition-all duration-150 group-hover:-top-7 group-hover:opacity-100"
              >
                TikTok
              </span>
            </a>
          ) : null}
        </div>

        <span className="h-3 w-[1px] bg-[#9F7374]/30" aria-hidden="true" />

        <a
          href={profileConfig.coupleLink.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="silo.name.vn"
          onPointerEnter={() => entered && coupleScramble.run(profileConfig.coupleLink.label, 40)}
          className="inline-flex items-center gap-1.5 py-2 font-mono text-[11.5px] text-[#d4a5a6] transition-colors duration-150 hover:text-[#f5e6e6] active:scale-95"
        >
          <Heart className="h-3 w-3 text-[#9F7374]" strokeWidth={1.75} />
          <span>{coupleScramble.display}</span>
        </a>
      </nav>
    </article>
  );
}
