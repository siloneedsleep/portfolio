import { useEffect, useRef } from "react";
import { profileConfig } from "../config/profile";

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

export function AmbientBackground() {
  const lensRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const mediaUrl = profileConfig.backgroundMediaUrl.trim();

  useEffect(() => {
    const lens = lensRef.current;
    const grid = gridRef.current;
    if (!lens || !grid) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    let rafId = 0;
    let x = window.innerWidth * 0.25;
    let y = window.innerHeight * 0.25;
    let targetX = x;
    let targetY = y;
    let lastTime: number | undefined;
    let isOn = false;

    const cellOffset = (pos: number, size: number) => (((pos - 160) % size) + size) % size;

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        lastTime = undefined;
        return;
      }
      const dt =
        lastTime !== undefined
          ? Math.min(Math.max((now - lastTime) / 16.667, 0.25), 3)
          : 1;
      lastTime = now;
      const ease = 1 - Math.pow(0.82, dt);
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;

      const settled = Math.abs(targetX - x) < 0.5 && Math.abs(targetY - y) < 0.5;
      if (settled) {
        x = targetX;
        y = targetY;
        lastTime = undefined;
      }

      lens.style.transform = `translate3d(${x - 160}px, ${y - 160}px, 0)`;
      grid.style.transform = `translate3d(${-cellOffset(x, 10)}px, ${-cellOffset(y, 14)}px, 0)`;
      rafId = settled ? 0 : window.requestAnimationFrame(tick);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      targetX = e.clientX;
      targetY = e.clientY;
      if (!isOn) {
        isOn = true;
        x = targetX;
        y = targetY;
        lens.style.opacity = "0.68";
      }
      if (!rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const onMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        isOn = false;
        lens.style.opacity = "0";
      }
    };

    lens.style.transform = `translate3d(${x - 160}px, ${y - 160}px, 0)`;
    grid.style.transform = `translate3d(${-cellOffset(x, 10)}px, ${-cellOffset(y, 14)}px, 0)`;
    lens.style.opacity = "0.45";

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseout", onMouseOut);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseout", onMouseOut);
    };
  }, []);

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#140a08]"
      aria-hidden="true"
    >
      {mediaUrl ? (
        isVideoUrl(mediaUrl) ? (
          <video
            src={mediaUrl}
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        ) : (
          <img
            src={mediaUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )
      ) : null}

      {/* Deep Espresso (#21120F) + Dusty Rose (#9F7374) ambient glow */}
      <div
        className="glow-drift-a absolute -top-44 left-1/2 h-[540px] w-[760px] -translate-x-1/2 rounded-full blur-[130px]"
        style={{
          background:
            "radial-gradient(closest-side, rgba(159, 115, 116, 0.17), rgba(33, 18, 15, 0.4) 58%, transparent 100%)",
        }}
      />

      {/* Cursor-following radial-masked 10x14 dusty-rose dot grid */}
      <div
        ref={lensRef}
        className="absolute left-0 top-0 h-[320px] w-[320px] overflow-hidden opacity-0 transition-opacity duration-400 will-change-transform"
        style={{
          maskImage: "radial-gradient(closest-side, #000 10%, transparent 100%)",
          WebkitMaskImage: "radial-gradient(closest-side, #000 10%, transparent 100%)",
        }}
      >
        <div
          ref={gridRef}
          className="h-[334px] w-[330px] will-change-transform"
          style={{
            backgroundImage:
              "radial-gradient(circle, rgba(159, 115, 116, 0.58) 1px, transparent 1.5px)",
            backgroundSize: "10px 14px",
          }}
        />
      </div>

      <div className="film-grain absolute inset-0 opacity-[0.025]" />
    </div>
  );
}
