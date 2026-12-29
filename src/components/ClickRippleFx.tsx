import { useEffect, useRef } from "react";

const PULSE_FRAMES: Keyframe[] = [
  { opacity: 0.72, transform: "scale(0.85)" },
  { opacity: 0, transform: "scale(2.6)" },
];

const SPARK_FRAMES: Keyframe[][] = Array.from({ length: 4 }, (_, i) => {
  const angle = (i * Math.PI) / 2 + Math.PI / 4;
  const deg = (angle * 180) / Math.PI + 90;
  return [
    {
      opacity: 0.85,
      transform: `translate3d(0, 0, 0) rotate(${deg}deg) scaleY(0.55)`,
    },
    {
      opacity: 0,
      transform: `translate3d(${Math.cos(angle) * 28}px, ${Math.sin(angle) * 28}px, 0) rotate(${deg}deg) scaleY(0.15)`,
    },
  ];
});

export function ClickRippleFx() {
  const layerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || typeof layer.animate !== "function") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const activeAnimations = new Set<Animation>();
    const easing = "cubic-bezier(0.23, 1, 0.32, 1)";

    const spawn = (el: HTMLElement, frames: Keyframe[], duration: number) => {
      layer.appendChild(el);
      const anim = el.animate(frames, { duration, easing });
      activeAnimations.add(anim);
      const cleanup = () => {
        activeAnimations.delete(anim);
        el.remove();
      };
      anim.finished.then(cleanup, cleanup);
    };

    const clearAll = () => {
      for (const anim of activeAnimations) anim.cancel();
      activeAnimations.clear();
      layer.replaceChildren();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0 || document.hidden || layer.childElementCount + 5 > 36) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      const isGate = Boolean(target.closest('[role="dialog"]'));
      const isInteractive = Boolean(target.closest('button, a, img, [role="slider"]'));
      if (!isGate && !isInteractive) return;

      const pulse = document.createElement("i");
      pulse.className = "pointer-pulse";
      pulse.style.left = `${e.clientX}px`;
      pulse.style.top = `${e.clientY}px`;
      spawn(pulse, PULSE_FRAMES, 340);

      for (let i = 0; i < 4; i++) {
        const spark = document.createElement("i");
        spark.className = "pointer-spark";
        spark.style.left = `${e.clientX}px`;
        spark.style.top = `${e.clientY}px`;
        spawn(spark, SPARK_FRAMES[i], 320);
      }
    };

    const onVis = () => {
      if (document.hidden) clearAll();
    };

    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("visibilitychange", onVis);

    return () => {
      clearAll();
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return (
    <div
      ref={layerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
      style={{ contain: "strict" }}
    />
  );
}
