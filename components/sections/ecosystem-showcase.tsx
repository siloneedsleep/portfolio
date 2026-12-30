"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Cpu,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  Radio,
  Sparkles,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { profile } from "@/data/profile";
import {
  ScrollDivider,
  ScrollParallax,
  ScrollScaleReveal,
} from "@/components/animations/portfolio-motion";

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

type MarqueeRpcItem = {
  id: string;
  header: string;
  title: string;
  line1: string;
  line2?: string;
  timer: string;
  button?: { label: string; href: string };
  accent: "mono" | "spotify" | "purple" | "emerald";
  progress?: { current: string; total: string; pct: number };
};

const MARQUEE_CARDS: MarqueeRpcItem[] = [
  {
    id: "moonys-watch",
    header: "Watching siloneedsleep.xyz",
    title: "Moonys Hub",
    line1: "AutoPresence & AutoBadge 24/7",
    line2: "Multi-slot · Schedule · GIF",
    timer: "01:24:08",
    button: { label: "Open Moonys Hub", href: "/moonys" },
    accent: "mono",
  },
  {
    id: "furicord-play",
    header: "Playing",
    title: "Furicord v2",
    line1: "Rust + Tauri v2 · Deep Blue",
    line2: "AutoQuest & AutoBadge (2 of 4)",
    timer: "03:12:45",
    accent: "purple",
  },
  {
    id: "spotify-listen",
    header: "Listening to Spotify",
    title: "Nocturne in Blue",
    line1: "Silo · Midnight Coding Mix",
    timer: "2:05",
    accent: "spotify",
    progress: { current: "2:05", total: "3:42", pct: 56 },
  },
  {
    id: "arena-compete",
    header: "Competing in",
    title: "Moonys Arena",
    line1: "Chess · Caro · Connect 4 · UNO",
    line2: "Season Pass · Live Rooms",
    timer: "00:42:19",
    button: { label: "Join Playground", href: "/moonys/playground" },
    accent: "emerald",
  },
];

function RpcPreviewMiniCard({ item }: { item: MarqueeRpcItem }) {
  const accentBg =
    item.accent === "spotify"
      ? "bg-[#1DB954]/15 text-[#1DB954] border-[#1DB954]/30"
      : item.accent === "purple"
        ? "bg-violet-500/15 text-violet-300 border-violet-400/30"
        : item.accent === "emerald"
          ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/30"
          : "bg-white/10 text-white border-white/15";

  return (
    <motion.div
      whileHover={{ scale: 1.02, y: -2 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className="w-full max-w-[360px] rounded-2xl border border-white/10 bg-[#111114]/95 p-4 text-left shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-md"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-neutral-300">
          {item.header}
        </span>
        <span className="font-mono text-[11px] tabular-nums text-emerald-400">
          {item.timer}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-3.5">
        <div
          className={`grid size-14 shrink-0 place-items-center rounded-xl border ${accentBg}`}
        >
          {item.accent === "spotify" ? (
            <Headphones className="size-6" aria-hidden="true" />
          ) : item.accent === "purple" ? (
            <Cpu className="size-6" aria-hidden="true" />
          ) : item.accent === "emerald" ? (
            <Sparkles className="size-6" aria-hidden="true" />
          ) : (
            <Radio className="size-6" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{item.title}</p>
          <p className="truncate text-xs text-neutral-300">{item.line1}</p>
          {item.line2 ? (
            <p className="truncate text-xs text-neutral-400">{item.line2}</p>
          ) : null}
        </div>
      </div>

      {item.progress ? (
        <div className="mt-3 space-y-1">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-white"
              style={{ width: `${item.progress.pct}%` }}
            />
          </div>
          <div className="flex justify-between font-mono text-[10px] tabular-nums text-neutral-400">
            <span>{item.progress.current}</span>
            <span>{item.progress.total}</span>
          </div>
        </div>
      ) : null}

      {item.button ? (
        <Link
          href={item.button.href}
          className="mt-3 flex h-8 w-full items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-xs font-medium text-neutral-200 transition-colors hover:bg-white/[0.12] hover:text-white"
        >
          {item.button.label}
        </Link>
      ) : null}
    </motion.div>
  );
}

export function EcosystemShowcase() {
  const t = useTranslations("showcase");

  const [voiceSec, setVoiceSec] = useState(5);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(true);

  useEffect(() => {
    const id = window.setInterval(() => setVoiceSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div id="ecosystem" className="relative z-10 scroll-mt-16">
      <ScrollDivider />

      {/* Section 1: Interactive Discord Voice Card + AutoBadge Copy */}
      <section className="px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Interactive Discord Voice Mockup with Scroll Parallax */}
          <ScrollParallax offset={38} className="order-2 w-full lg:order-1">
            <ScrollScaleReveal className="flex w-full flex-col items-center justify-center gap-6">
              <motion.div
                whileHover={{ y: -4, scale: 1.015 }}
                transition={{ type: "spring", stiffness: 280, damping: 22 }}
                className="w-full max-w-[320px] rounded-[12px] border border-white/10 bg-[#1a1a1a] p-[10px] shadow-[0_24px_70px_rgba(0,0,0,0.55)]"
              >
                <div className="box-border rounded-[10px] bg-[#121214] p-[10px]">
                  <div className="group flex items-center justify-between rounded-[10px] px-2 py-1.5 transition-colors hover:bg-[#212124]">
                    <div className="flex items-center gap-2">
                      <Volume2 className="size-4 text-[#818284]" aria-hidden="true" />
                      <p className="m-0 select-none text-[15px] font-medium text-white">
                        Moonys Lounge
                      </p>
                    </div>
                    <p className="m-0 font-mono text-[12px] tabular-nums text-[#5eb479]">
                      {formatClock(voiceSec)}
                    </p>
                  </div>

                  <ul className="mt-1.5 mb-0 list-none space-y-1.5 pb-[10px] pl-[26px]">
                    <li className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.04]">
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="relative size-6 shrink-0 overflow-hidden rounded-full ring-2 ring-[#5eb479]">
                          <Image
                            src={profile.avatar}
                            alt="Silo"
                            width={24}
                            height={24}
                            className="size-full object-cover"
                          />
                        </div>
                        <span className="truncate text-[14px] font-medium text-white">
                          silo
                        </span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-[5px] bg-[#97979F1F] px-1.5 py-[2px] font-mono text-[10px] font-semibold text-neutral-200">
                          MNY
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        {!micOn ? (
                          <MicOff className="size-3.5 text-[#818284]" aria-hidden="true" />
                        ) : null}
                        {!speakerOn ? (
                          <VolumeX className="size-3.5 text-[#818284]" aria-hidden="true" />
                        ) : null}
                        {camOn ? (
                          <Video className="size-3.5 text-emerald-400" aria-hidden="true" />
                        ) : null}
                        {screenOn ? (
                          <motion.span
                            initial={{ scale: 0.8, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            className="select-none rounded-[15px] bg-[#DA3E44] px-[7px] py-[1px] font-mono text-[10px] font-bold tracking-wider text-white"
                          >
                            LIVE
                          </motion.span>
                        ) : null}
                      </div>
                    </li>
                  </ul>
                </div>
              </motion.div>

              {/* Interactive Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  aria-pressed={speakerOn}
                  onClick={() => setSpeakerOn((v) => !v)}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                    speakerOn
                      ? "border-foreground/25 bg-foreground text-background"
                      : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {speakerOn ? <Volume2 className="size-3.5" /> : <VolumeX className="size-3.5" />}
                  <span>Speaker</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  aria-pressed={micOn}
                  onClick={() => setMicOn((v) => !v)}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                    micOn
                      ? "border-foreground/25 bg-foreground text-background"
                      : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {micOn ? <Mic className="size-3.5" /> : <MicOff className="size-3.5" />}
                  <span>Microphone</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  aria-pressed={camOn}
                  onClick={() => setCamOn((v) => !v)}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                    camOn
                      ? "border-foreground/25 bg-foreground text-background"
                      : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {camOn ? <Video className="size-3.5" /> : <VideoOff className="size-3.5" />}
                  <span>Camera</span>
                </motion.button>
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.94 }}
                  aria-pressed={screenOn}
                  onClick={() => setScreenOn((v) => !v)}
                  className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-4 text-xs font-medium transition-colors ${
                    screenOn
                      ? "border-[#DA3E44]/60 bg-[#DA3E44] text-white"
                      : "border-border bg-card/60 text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <MonitorUp className="size-3.5" />
                  <span>Go Live</span>
                </motion.button>
              </div>
            </ScrollScaleReveal>
          </ScrollParallax>

          {/* Editorial Copy */}
          <ScrollParallax offset={-22} className="order-1 lg:order-2">
            <motion.div
              initial={{ opacity: 0, x: 24, filter: "blur(6px)" }}
              whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="flex max-w-2xl flex-col items-start text-left lg:max-w-none"
            >
              <span className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">
                {t("voiceTag")}
              </span>
              <h2 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-foreground md:text-5xl">
                {t("voiceTitle")}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                {t("voiceSubtitle")}
              </p>
              <div className="mt-9 w-full border-t border-border/70 pt-7">
                <h3 className="font-mono text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                  {t("voiceFeaturesTitle")}
                </h3>
                <ul className="mt-4 space-y-3 font-mono text-xs font-semibold tracking-wider text-muted-foreground sm:text-sm">
                  {[t("voiceF1"), t("voiceF2"), t("voiceF3"), t("voiceF4")].map((line, i) => (
                    <motion.li
                      key={line}
                      initial={{ opacity: 0, x: 14 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ duration: 0.42, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }}
                      className="cursor-default transition-colors hover:text-foreground"
                    >
                      {line}
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </ScrollParallax>
        </div>
      </section>

      <ScrollDivider />

      {/* Section 2: AutoPresence Vertical Marquee Showcase */}
      <section className="px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <ScrollParallax offset={-22}>
            <motion.div
              initial={{ opacity: 0, x: -24, filter: "blur(6px)" }}
              whileInView={{ opacity: 1, x: 0, filter: "blur(0px)" }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="flex max-w-2xl flex-col items-start text-left lg:max-w-none"
            >
              <span className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">
                {t("rpcTag")}
              </span>
              <h2 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-foreground md:text-5xl">
                {t("rpcTitle")}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-muted-foreground md:text-lg">
                {t("rpcSubtitle")}
              </p>
              <div className="mt-9 w-full border-t border-border/70 pt-7">
                <h3 className="font-mono text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                  {t("rpcFeaturesTitle")}
                </h3>
                <ul className="mt-4 space-y-3 font-mono text-xs font-semibold tracking-wider text-muted-foreground sm:text-sm">
                  {[t("rpcF1"), t("rpcF2"), t("rpcF3"), t("rpcF4")].map((line, i) => (
                    <motion.li
                      key={line}
                      initial={{ opacity: 0, x: -14 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true, amount: 0.4 }}
                      transition={{ duration: 0.42, delay: i * 0.07, ease: [0.16, 1, 0.3, 1] }}
                      className="cursor-default transition-colors hover:text-foreground"
                    >
                      {line}
                    </motion.li>
                  ))}
                </ul>
              </div>
            </motion.div>
          </ScrollParallax>

          {/* Infinite Vertical Marquee with Scroll Depth */}
          <ScrollParallax offset={38} className="flex w-full items-center justify-center">
            <ScrollScaleReveal className="w-full max-w-[420px]">
              <div
                className="relative h-[440px] w-full overflow-hidden"
                style={{
                  maskImage:
                    "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
                  WebkitMaskImage:
                    "linear-gradient(to bottom, transparent 0%, black 14%, black 86%, transparent 100%)",
                }}
              >
                <div className="animate-after-marquee-y flex flex-col items-center gap-4">
                  {[...MARQUEE_CARDS, ...MARQUEE_CARDS].map((card, idx) => (
                    <RpcPreviewMiniCard key={`${card.id}-${idx}`} item={card} />
                  ))}
                </div>
              </div>
            </ScrollScaleReveal>
          </ScrollParallax>
        </div>
      </section>
    </div>
  );
}
