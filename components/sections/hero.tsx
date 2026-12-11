"use client";

import Image from "next/image";
import { ArrowRight, Mail } from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { profile } from "@/data/profile";
import { Magnetic } from "@/components/animations/portfolio-motion";

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

const HERO_PARTICLES = [
  { top: "18%", left: "14%", size: 4, delay: "0s", duration: "10s" },
  { top: "32%", left: "44%", size: 3, delay: "1.4s", duration: "12s" },
  { top: "68%", left: "22%", size: 5, delay: "2.2s", duration: "11s" },
  { top: "24%", left: "78%", size: 4, delay: "0.8s", duration: "13s" },
  { top: "74%", left: "68%", size: 3, delay: "3.1s", duration: "9.5s" },
] as const;

export function Hero() {
  const t = useTranslations("hero");

  return (
    <section
      id="hero"
      className="relative flex min-h-[calc(100svh-4rem)] scroll-mt-20 items-center overflow-hidden pt-16"
    >
      <div className="hero-ambient-layer" aria-hidden="true">
        <div className="hero-ambient-orb-a" />
        <div className="hero-ambient-orb-b" />
        {HERO_PARTICLES.map((particle, index) => (
          <span
            key={index}
            className="hero-particle"
            style={{
              top: particle.top,
              left: particle.left,
              width: particle.size,
              height: particle.size,
              animationDelay: particle.delay,
              animationDuration: particle.duration,
            }}
          />
        ))}
      </div>

      <div className="relative z-[1] mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-[1fr_240px] md:py-24">
        <div className="max-w-2xl">
          <motion.p
            initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.44, ease: EASE_OUT_EXPO }}
            className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-primary"
          >
            <span className="status-breathe-dot" aria-hidden="true">
              <span className="animate-beacon absolute inset-0 rounded-full bg-emerald-500/75" />
              <span className="animate-status-breathe relative size-1.5 rounded-full bg-emerald-500" />
            </span>
            <span>{t("greeting")}</span>
          </motion.p>
          <h1 className="text-display hero-name text-foreground" aria-label={t("name")}>
            {t("name").split(" ").map((word, index) => (
              <span key={index} aria-hidden="true" className="hero-word-mask">
                <span className="hero-word" style={{ animationDelay: `${index * 65}ms` }}>{word}</span>
                {" "}
              </span>
            ))}
          </h1>
          <motion.div
            initial={{ opacity: 0, y: 12, filter: "blur(5px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.48, delay: 0.14, ease: EASE_OUT_EXPO }}
            className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground"
          >
            <span className="font-mono">{t("handle")}</span>
            <span aria-hidden="true">·</span>
            <span>{t("title")}</span>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 14, filter: "blur(6px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.52, delay: 0.2, ease: EASE_OUT_EXPO }}
            className="mt-6 text-xl font-medium leading-snug text-foreground sm:text-2xl"
          >
            {t("headline")}
          </motion.p>
          <motion.p
            initial={{ opacity: 0, y: 14, filter: "blur(5px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.52, delay: 0.26, ease: EASE_OUT_EXPO }}
            className="mt-4 max-w-prose text-base leading-relaxed text-muted-foreground"
          >
            {t("summary")}
          </motion.p>

          <motion.blockquote
            initial={{ opacity: 0, y: 14, filter: "blur(5px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.54, delay: 0.32, ease: EASE_OUT_EXPO }}
            className="mt-6 border-l-2 border-primary/35 pl-4"
          >
            <p lang="zh-Hans" className="text-base italic text-foreground/85">
              {t("tagline")}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{t("taglineSub")}</p>
          </motion.blockquote>

          <motion.div
            initial={{ opacity: 0, y: 14, filter: "blur(4px)" }}
            animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
            transition={{ duration: 0.54, delay: 0.38, ease: EASE_OUT_EXPO }}
            className="mt-8 flex flex-wrap gap-3"
          >
            <Magnetic>
              <Button
                size="lg"
                className="group spring-lift min-h-11 active:scale-[0.98]"
                asChild
              >
                <a href="#work">
                  {t("ctaWork")}
                  <ArrowRight
                    className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </a>
              </Button>
            </Magnetic>
            <Button
              size="lg"
              variant="outline"
              className="group spring-lift min-h-11 active:scale-[0.98]"
              asChild
            >
              <a href="#contact">
                <Mail
                  className="size-4 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110"
                  aria-hidden="true"
                />
                {t("ctaContact")}
              </a>
            </Button>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 14, filter: "blur(6px)" }}
          animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
          transition={{ duration: 0.58, delay: 0.16, ease: EASE_OUT_EXPO }}
          className="avatar-shell group relative mx-auto md:mx-0 md:justify-self-end"
        >
          <div
            aria-hidden="true"
            className="avatar-aura absolute -inset-5 rounded-full bg-primary/20 blur-2xl"
          />
          <motion.div
            whileHover={{ scale: 1.025 }}
            whileTap={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 320, damping: 20 }}
            className="animate-silo-float relative"
          >
            <span className="avatar-shimmer-ring" aria-hidden="true" />
            <div className="relative size-36 overflow-hidden rounded-full border-4 border-background shadow-2xl ring-4 ring-primary/20 transition-shadow duration-300 group-hover:ring-primary/45 sm:size-44">
              <Image
                src={profile.avatar}
                alt={t("avatarAlt")}
                width={176}
                height={176}
                priority
                className="size-full object-cover transition-transform duration-500 ease-[var(--ease-out-expo)] group-hover:scale-105"
              />
            </div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
