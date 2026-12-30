"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Lenis from "lenis";
import { ArrowUp } from "lucide-react";
import { motion, useScroll, useSpring, useTransform } from "motion/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Reveal({
  children,
  className,
  variant = "up",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  variant?: "up" | "left" | "right" | "scale";
  delay?: number;
}) {
  const initialMap = {
    up: { opacity: 0, y: 28, filter: "blur(6px)" },
    left: { opacity: 0, x: -32, filter: "blur(6px)" },
    right: { opacity: 0, x: 32, filter: "blur(6px)" },
    scale: { opacity: 0, scale: 0.94, filter: "blur(6px)" },
  } as const;

  return (
    <motion.div
      initial={initialMap[variant]}
      whileInView={{ opacity: 1, x: 0, y: 0, scale: 1, filter: "blur(0px)" }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.62,
        delay: delay / 1000,
        ease: [0.16, 1, 0.3, 1],
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Scrubbed vertical parallax tied directly to scroll progress.
 */
export function ScrollParallax({
  children,
  className,
  offset = 44,
}: {
  children: ReactNode;
  className?: string;
  offset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 26,
    mass: 0.35,
  });
  const y = useTransform(smooth, [0, 1], [offset, -offset]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

/**
 * Scroll-scrubbed scale + elevation entrance as the element enters viewport.
 */
export function ScrollScaleReveal({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.96", "start 0.48"],
  });
  const smooth = useSpring(scrollYProgress, {
    stiffness: 160,
    damping: 28,
    mass: 0.3,
  });
  const y = useTransform(smooth, [0, 1], [40, 0]);
  const scale = useTransform(smooth, [0, 1], [0.95, 1]);
  const opacity = useTransform(smooth, [0, 1], [0.25, 1]);

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y, scale, opacity }}>{children}</motion.div>
    </div>
  );
}

/**
 * Hairline divider that draws itself smoothly across the viewport on scroll.
 */
export function ScrollDivider({ className }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start 0.95", "start 0.5"],
  });
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 150,
    damping: 28,
    mass: 0.3,
  });

  return (
    <div ref={ref} className={cn("mx-auto max-w-6xl px-4 sm:px-6", className)} aria-hidden="true">
      <motion.div
        style={{ scaleX }}
        className="h-px origin-left bg-gradient-to-r from-border via-foreground/30 to-border"
      />
    </div>
  );
}

export function PortfolioMotion() {
  const [showTop, setShowTop] = useState(false);
  const lenisRef = useRef<Lenis | null>(null);
  const t = useTranslations("common");
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const root = document.documentElement;
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const y = window.scrollY;
      root.classList.toggle("nav-scrolled", y > 12);
      root.classList.toggle("nav-hidden", y > lastY && y > 96);
      setShowTop(y > 420);
      lastY = y;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });

    let rafId = 0;
    let lenis: Lenis | null = null;
    if (!prefersReducedMotion()) {
      lenis = new Lenis({
        duration: 1.15,
        easing: (x) => Math.min(1, 1.001 - Math.pow(2, -10 * x)),
        smoothWheel: true,
        touchMultiplier: 1.5,
      });
      lenisRef.current = lenis;

      const raf = (time: number) => {
        lenis?.raf(time);
        rafId = requestAnimationFrame(raf);
      };
      rafId = requestAnimationFrame(raf);
    }

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
      if (rafId) cancelAnimationFrame(rafId);
      if (lenis) {
        lenis.destroy();
        lenisRef.current = null;
      }
    };
  }, []);

  return (
    <>
      <motion.div
        style={{ scaleX: smoothProgress }}
        className="fixed inset-x-0 top-0 z-[100] h-[2px] origin-left bg-gradient-to-r from-foreground/40 via-foreground to-foreground/60 pointer-events-none"
        aria-hidden="true"
      />
      <motion.button
        type="button"
        aria-label={t("scrollToTop")}
        whileHover={{ scale: 1.08, y: -2 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => {
          if (lenisRef.current) {
            lenisRef.current.scrollTo(0, { duration: 1.1 });
          } else {
            window.scrollTo({
              top: 0,
              behavior: prefersReducedMotion() ? "auto" : "smooth",
            });
          }
        }}
        className={cn("scroll-top cursor-pointer", showTop && "scroll-top-visible")}
      >
        <ArrowUp aria-hidden="true" />
      </motion.button>
    </>
  );
}

export function Magnetic({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      className={cn("magnetic", className)}
      onPointerMove={(event) => {
        if (window.innerWidth < 768 || prefersReducedMotion() || !ref.current) return;
        const rect = ref.current.getBoundingClientRect();
        ref.current.style.transform = `translate3d(${
          (event.clientX - rect.left - rect.width / 2) * 0.1
        }px, ${(event.clientY - rect.top - rect.height / 2) * 0.1}px, 0)`;
      }}
      onPointerLeave={() => {
        if (ref.current) ref.current.style.transform = "translate3d(0, 0, 0)";
      }}
    >
      {children}
    </div>
  );
}

export function SpotlightSurface({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn("cursor-spotlight", className)}
      onPointerMove={(event) => {
        if (window.innerWidth < 768 || prefersReducedMotion() || !ref.current) return;
        const { clientX, clientY } = event;
        if (frameRef.current) cancelAnimationFrame(frameRef.current);
        frameRef.current = requestAnimationFrame(() => {
          const node = ref.current;
          if (!node) return;
          const rect = node.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const px = ((clientX - rect.left) / rect.width) * 100;
          const py = ((clientY - rect.top) / rect.height) * 100;
          node.style.setProperty("--spot-x", `${px.toFixed(1)}%`);
          node.style.setProperty("--spot-y", `${py.toFixed(1)}%`);
        });
      }}
      onPointerLeave={() => {
        if (frameRef.current) cancelAnimationFrame(frameRef.current);
        if (!ref.current) return;
        ref.current.style.setProperty("--spot-x", "50%");
        ref.current.style.setProperty("--spot-y", "50%");
      }}
    >
      {children}
    </div>
  );
}

export function TiltCard({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number>(0);

  useEffect(() => {
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  return (
    <div
      ref={ref}
      className={cn("tilt-card h-full", className)}
      onPointerMove={(event) => {
        if (window.innerWidth < 768 || prefersReducedMotion() || !ref.current) return;
        const { clientX, clientY } = event;
        if (frameRef.current) cancelAnimationFrame(frameRef.current);
        frameRef.current = requestAnimationFrame(() => {
          const node = ref.current;
          if (!node) return;
          const rect = node.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const px = ((clientX - rect.left) / rect.width) * 100;
          const py = ((clientY - rect.top) / rect.height) * 100;
          node.style.setProperty("--spot-x", `${px.toFixed(1)}%`);
          node.style.setProperty("--spot-y", `${py.toFixed(1)}%`);
          node.style.setProperty(
            "--tilt-x",
            `${(((clientY - rect.top) / rect.height - 0.5) * -2.2).toFixed(2)}deg`,
          );
          node.style.setProperty(
            "--tilt-y",
            `${(((clientX - rect.left) / rect.width - 0.5) * 2.2).toFixed(2)}deg`,
          );
        });
      }}
      onPointerLeave={() => {
        if (frameRef.current) cancelAnimationFrame(frameRef.current);
        if (!ref.current) return;
        ref.current.style.setProperty("--tilt-x", "0deg");
        ref.current.style.setProperty("--tilt-y", "0deg");
        ref.current.style.setProperty("--spot-x", "50%");
        ref.current.style.setProperty("--spot-y", "50%");
      }}
    >
      {children}
    </div>
  );
}
