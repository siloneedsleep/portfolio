"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUp } from "lucide-react";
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
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (prefersReducedMotion()) {
      node.dataset.revealed = "true";
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          node.dataset.revealed = "true";
          observer.disconnect();
        }
      },
      { threshold: 0.01 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-reveal={variant}
      style={{ "--reveal-delay": `${delay}ms` } as React.CSSProperties}
      className={cn("reveal", className)}
    >
      {children}
    </div>
  );
}

export function PortfolioMotion() {
  const [showTop, setShowTop] = useState(false);
  const t = useTranslations("common");

  useEffect(() => {
    const root = document.documentElement;
    let lastY = window.scrollY;
    let frame = 0;

    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      root.style.setProperty("--scroll-progress", `${ratio}`);
      root.classList.toggle("nav-scrolled", window.scrollY > 12);
      root.classList.toggle("nav-hidden", window.scrollY > lastY && window.scrollY > 96);
      setShowTop(window.scrollY > 500);
      lastY = window.scrollY;
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <div className="scroll-progress" aria-hidden="true" />
      <button
        type="button"
        aria-label={t("scrollToTop")}
        onClick={() =>
          window.scrollTo({
            top: 0,
            behavior: prefersReducedMotion() ? "auto" : "smooth",
          })
        }
        className={cn("scroll-top cursor-pointer", showTop && "scroll-top-visible")}
      >
        <ArrowUp aria-hidden="true" />
      </button>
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
          (event.clientX - rect.left - rect.width / 2) * 0.06
        }px, ${(event.clientY - rect.top - rect.height / 2) * 0.06}px, 0)`;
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
            `${(((clientY - rect.top) / rect.height - 0.5) * -1.4).toFixed(2)}deg`,
          );
          node.style.setProperty(
            "--tilt-y",
            `${(((clientX - rect.left) / rect.width - 0.5) * 1.4).toFixed(2)}deg`,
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
