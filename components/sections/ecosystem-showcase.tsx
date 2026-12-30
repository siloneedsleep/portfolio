"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ChevronDown,
  Cloud,
  Cpu,
  Database,
  Globe,
  Headphones,
  Mic,
  MicOff,
  MonitorUp,
  Radio,
  Server,
  Shield,
  Sparkles,
  User,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
} from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { profile } from "@/data/profile";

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
    <div className="w-full max-w-[360px] rounded-2xl border border-white/10 bg-[#111114]/95 p-4 text-left shadow-[0_18px_50px_rgba(0,0,0,0.45)] backdrop-blur-md">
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
    </div>
  );
}

export function EcosystemShowcase() {
  const t = useTranslations("showcase");

  const [voiceSec, setVoiceSec] = useState(5);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [screenOn, setScreenOn] = useState(true);
  const [openFaq, setOpenFaq] = useState<number>(0);

  useEffect(() => {
    const id = window.setInterval(() => setVoiceSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, []);

  const faqItems = [
    { q: t("q1"), a: t("a1") },
    { q: t("q2"), a: t("a2") },
    { q: t("q3"), a: t("a3") },
  ];

  return (
    <div id="ecosystem" className="relative z-10 scroll-mt-16">
      {/* Section 1: Interactive Discord Voice Card + AutoBadge Copy */}
      <section className="border-t border-border/70 px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          {/* Interactive Discord Voice Mockup */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
            className="order-2 flex w-full flex-col items-center justify-center gap-6 lg:order-1"
          >
            <div className="w-full max-w-[320px] rounded-[12px] border border-white/10 bg-[#1a1a1a] p-[10px] shadow-[0_24px_70px_rgba(0,0,0,0.55)]">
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
                        <span className="select-none rounded-[15px] bg-[#DA3E44] px-[7px] py-[1px] font-mono text-[10px] font-bold tracking-wider text-white">
                          LIVE
                        </span>
                      ) : null}
                    </div>
                  </li>
                </ul>
              </div>
            </div>

            {/* Interactive Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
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
              </button>
              <button
                type="button"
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
              </button>
              <button
                type="button"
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
              </button>
              <button
                type="button"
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
              </button>
            </div>
          </motion.div>

          {/* Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="order-1 flex max-w-2xl flex-col items-start text-left lg:order-2 lg:max-w-none"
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
            <div className="mt-10 w-full border-t border-border/70 pt-8">
              <h3 className="font-mono text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                {t("voiceFeaturesTitle")}
              </h3>
              <ul className="mt-5 space-y-3.5 font-mono text-xs font-semibold tracking-wider text-muted-foreground sm:text-sm">
                {[t("voiceF1"), t("voiceF2"), t("voiceF3"), t("voiceF4")].map((line) => (
                  <li
                    key={line}
                    className="cursor-default transition-colors hover:text-foreground"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Section 2: AutoPresence Vertical Marquee Showcase */}
      <section className="border-t border-border/70 px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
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
            <div className="mt-10 w-full border-t border-border/70 pt-8">
              <h3 className="font-mono text-xs font-bold tracking-[0.2em] text-muted-foreground uppercase">
                {t("rpcFeaturesTitle")}
              </h3>
              <ul className="mt-5 space-y-3.5 font-mono text-xs font-semibold tracking-wider text-muted-foreground sm:text-sm">
                {[t("rpcF1"), t("rpcF2"), t("rpcF3"), t("rpcF4")].map((line) => (
                  <li
                    key={line}
                    className="cursor-default transition-colors hover:text-foreground"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>

          {/* Infinite Vertical Marquee */}
          <div className="flex w-full items-center justify-center">
            <div
              className="relative h-[440px] w-full max-w-[420px] overflow-hidden"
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
          </div>
        </div>
      </section>

      {/* Section 3: Infrastructure Backbone Flow */}
      <section className="border-t border-border/70 px-6 py-24 md:px-10 md:py-32">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <span className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">
              {t("infraTag")}
            </span>
            <h2 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-foreground md:text-5xl">
              {t("infraTitle")}
            </h2>
            <p className="mt-4 text-base text-muted-foreground md:text-lg">
              {t("infraSubtitle")}
            </p>
          </div>

          <div className="mt-16 flex flex-col items-center justify-center gap-6 md:flex-row md:gap-4 lg:gap-8">
            {/* Node 1: Client */}
            <div className="relative flex min-h-[176px] w-full max-w-[290px] flex-col items-center justify-center rounded-2xl border border-border bg-card/40 px-8 py-6 text-center backdrop-blur-md">
              <div className="grid size-14 place-items-center rounded-2xl border border-border bg-secondary/60 text-foreground">
                <User className="size-7" aria-hidden="true" />
              </div>
              <span className="mt-5 font-mono text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                {t("infraClient")}
              </span>
            </div>

            {/* Connector 1 */}
            <div className="flex h-10 w-8 items-center justify-center md:h-auto md:w-20 md:flex-1">
              <svg
                viewBox="0 0 120 16"
                className="hidden h-4 w-full overflow-visible md:block"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="8"
                  x2="120"
                  y2="8"
                  stroke="currentColor"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                  className="animate-flow-horizontal text-foreground"
                />
              </svg>
              <svg
                viewBox="0 0 16 48"
                className="h-10 w-4 overflow-visible md:hidden"
                aria-hidden="true"
              >
                <line
                  x1="8"
                  y1="0"
                  x2="8"
                  y2="48"
                  stroke="currentColor"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                  className="animate-flow-vertical text-foreground"
                />
              </svg>
            </div>

            {/* Node 2: Backbone Grid */}
            <div className="relative flex min-h-[176px] w-full max-w-[320px] flex-col items-center justify-center rounded-2xl border border-border bg-card/40 px-7 py-6 text-center backdrop-blur-md">
              <div className="grid w-full grid-cols-2 gap-3 text-xs font-mono text-foreground/90">
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-secondary/40 px-3 py-2">
                  <Globe className="size-3.5 text-muted-foreground" />
                  <span>Next.js</span>
                </div>
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-secondary/40 px-3 py-2">
                  <Cpu className="size-3.5 text-muted-foreground" />
                  <span>Rust</span>
                </div>
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-secondary/40 px-3 py-2">
                  <Database className="size-3.5 text-muted-foreground" />
                  <span>MongoDB</span>
                </div>
                <div className="flex items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-secondary/40 px-3 py-2">
                  <Shield className="size-3.5 text-muted-foreground" />
                  <span>AES-GCM</span>
                </div>
              </div>
              <span className="mt-4 font-mono text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                {t("infraBackbone")}
              </span>
            </div>

            {/* Connector 2 */}
            <div className="flex h-10 w-8 items-center justify-center md:h-auto md:w-20 md:flex-1">
              <svg
                viewBox="0 0 120 16"
                className="hidden h-4 w-full overflow-visible md:block"
                aria-hidden="true"
              >
                <line
                  x1="0"
                  y1="8"
                  x2="120"
                  y2="8"
                  stroke="currentColor"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                  className="animate-flow-horizontal text-foreground"
                />
              </svg>
              <svg
                viewBox="0 0 16 48"
                className="h-10 w-4 overflow-visible md:hidden"
                aria-hidden="true"
              >
                <line
                  x1="8"
                  y1="0"
                  x2="8"
                  y2="48"
                  stroke="currentColor"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                  strokeDasharray="6 6"
                  className="animate-flow-vertical text-foreground"
                />
              </svg>
            </div>

            {/* Node 3: Moonys Cloud */}
            <div className="relative flex min-h-[176px] w-full max-w-[290px] flex-col items-center justify-center rounded-2xl border border-border bg-card/40 px-8 py-6 text-center backdrop-blur-md">
              <div className="grid size-14 place-items-center rounded-2xl border border-border bg-secondary/60 text-foreground">
                <div className="relative">
                  <Server className="size-7" aria-hidden="true" />
                  <Cloud className="absolute -right-2 -top-2 size-4 text-muted-foreground" aria-hidden="true" />
                </div>
              </div>
              <span className="mt-5 font-mono text-xs font-semibold tracking-[0.2em] text-muted-foreground uppercase">
                {t("infraCloud")}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Minimal Q&A Accordion */}
      <section className="border-t border-border/70 px-6 py-24 md:px-10 md:py-28">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <span className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">
              {t("faqTag")}
            </span>
            <h2 className="mt-4 text-3xl leading-tight font-semibold tracking-tight text-foreground md:text-5xl">
              {t("faqTitle")}
            </h2>
            <p className="mt-3 text-base text-muted-foreground">{t("faqSubtitle")}</p>
          </div>

          <div className="mt-12 divide-y divide-border/70 border-y border-border/70">
            {faqItems.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="py-5">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="flex w-full cursor-pointer items-center justify-between gap-4 text-left text-base font-medium text-foreground transition-colors hover:text-foreground/80"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted-foreground transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-foreground" : ""
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen ? (
                    <p className="mt-3 pr-8 text-sm leading-relaxed text-muted-foreground">
                      {item.a}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 5: High-Impact Closing CTA */}
      <section className="border-t border-border/70 px-6 py-28 md:px-10 md:py-36">
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-4xl leading-tight font-semibold tracking-tight text-foreground md:text-6xl">
            {t("closingTitle")}
          </h2>
          <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground md:text-lg">
            {t("closingSubtitle")}
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/moonys"
              className="inline-flex h-11 items-center justify-center rounded-full bg-foreground px-7 text-sm font-medium text-background transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              {t("closingPrimary")}
            </Link>
            <a
              href="#contact"
              className="inline-flex h-11 items-center justify-center rounded-full border border-border bg-card/40 px-7 text-sm font-medium text-foreground backdrop-blur-md transition-colors hover:bg-secondary/70"
            >
              {t("closingSecondary")}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
