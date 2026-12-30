"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Mail, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { profile } from "@/data/profile";
import { Magnetic } from "@/components/animations/portfolio-motion";

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

export function Hero() {
  const t = useTranslations("hero");

  return (
    <section
      id="hero"
      className="relative flex min-h-[calc(100svh-4rem)] scroll-mt-20 items-center justify-center overflow-hidden px-6 pt-24 pb-20 md:px-10"
    >
      <div className="relative z-[1] mx-auto flex w-full max-w-4xl flex-col items-center text-center">
        {/* Compact Identity Pill */}
        <motion.div
          initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.44, ease: EASE_OUT_EXPO }}
          className="inline-flex items-center gap-2.5 rounded-full border border-border bg-card/50 py-1.5 pr-4 pl-1.5 text-xs text-muted-foreground backdrop-blur-md"
        >
          <div className="relative size-6 overflow-hidden rounded-full border border-border/80">
            <Image
              src={profile.avatar}
              alt={t("avatarAlt")}
              width={24}
              height={24}
              priority
              className="size-full object-cover"
            />
          </div>
          <span className="font-mono font-medium text-foreground">{t("handle")}</span>
          <span aria-hidden="true" className="text-border">
            ·
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="relative flex size-1.5">
              <span className="animate-beacon absolute inset-0 rounded-full bg-emerald-500/75" />
              <span className="relative size-1.5 rounded-full bg-emerald-500" />
            </span>
            <span>{t("title")}</span>
          </span>
        </motion.div>

        {/* Bold Monochrome Editorial Headline */}
        <motion.h1
          initial={{ opacity: 0, y: 16, filter: "blur(6px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.56, delay: 0.08, ease: EASE_OUT_EXPO }}
          className="hero-name mt-8 text-4xl leading-[1.04] font-semibold tracking-tight text-foreground sm:text-6xl md:text-7xl"
          aria-label={t("name")}
        >
          {t("name")}
          <br />
          <span className="text-muted-foreground">{t("headline")}</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 14, filter: "blur(5px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.54, delay: 0.18, ease: EASE_OUT_EXPO }}
          className="mt-6 max-w-2xl text-base leading-relaxed text-muted-foreground md:text-lg"
        >
          {t("summary")}
        </motion.p>

        {/* Pill Action Buttons */}
        <motion.div
          initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.54, delay: 0.26, ease: EASE_OUT_EXPO }}
          className="mt-9 flex flex-wrap items-center justify-center gap-3"
        >
          <Magnetic>
            <Link
              href="/moonys"
              className="group inline-flex h-11 items-center justify-center gap-2 rounded-full bg-foreground px-6 text-sm font-medium text-background transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              <Sparkles className="size-4" aria-hidden="true" />
              <span>{t("ctaMoonys")}</span>
              <ArrowRight
                className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </Link>
          </Magnetic>
          <a
            href="#work"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-card/40 px-6 text-sm font-medium text-foreground backdrop-blur-md transition-colors hover:bg-secondary/70"
          >
            {t("ctaWork")}
          </a>
          <a
            href="#contact"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-border/70 bg-transparent px-5 text-sm font-medium text-muted-foreground transition-colors hover:border-border hover:text-foreground"
          >
            <Mail className="size-4" aria-hidden="true" />
            <span>{t("ctaContact")}</span>
          </a>
        </motion.div>

        {/* Minimal Motto Quote */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.54, delay: 0.36, ease: EASE_OUT_EXPO }}
          className="mt-14 flex flex-col items-center gap-1 border-t border-border/60 pt-6"
        >
          <p lang="zh-Hans" className="font-mono text-xs tracking-wide text-foreground/80">
            {t("tagline")}
          </p>
          <p className="text-xs text-muted-foreground">{t("taglineSub")}</p>
        </motion.div>
      </div>
    </section>
  );
}
