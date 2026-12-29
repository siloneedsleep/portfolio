import { useEffect, useRef } from "react";

interface EntryAsciiCanvasProps {
  active: boolean;
}

const RAMP = " .,:;-~=+*cox%#8$@";
// 9-stop Espresso (#21120F) -> Dusty Rose (#9F7374) -> Warm Blush Ivory (#F5E6E6)
const PALETTE = [
  "#21120f",
  "#381e1c",
  "#522e2e",
  "#6e4142",
  "#875758",
  "#9f7374",
  "#bc9394",
  "#d9bdbe",
  "#f5e6e6",
];

const FRAME_MS = 1000 / 30;

export function EntryAsciiCanvas({ active }: EntryAsciiCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !active) return;

    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let rafId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let cols = 0;
    let rows = 0;
    let cellW = 7;
    let cellH = 11;
    let lastDraw = 0;
    let mouseX = 0;
    let mouseY = 0;
    let smoothMx = 0;
    let smoothMy = 0;
    let stopped = false;

    const measure = () => {
      const rect = canvas.getBoundingClientRect();
      const nextW = Math.max(160, Math.round(rect.width));
      const nextH = Math.max(160, Math.round(rect.height));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (nextW === width && nextH === height && nextDpr === dpr) return;

      width = nextW;
      height = nextH;
      dpr = nextDpr;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);

      cellW = width < 250 ? 6.4 : 7.4;
      cellH = width < 250 ? 10 : 11.4;
      cols = Math.floor(width / cellW);
      rows = Math.floor(height / cellH);
    };

    const ro =
      typeof ResizeObserver === "function"
        ? new ResizeObserver(() => measure())
        : null;
    ro?.observe(canvas);
    measure();

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const draw = (now: number) => {
      if (stopped || document.hidden) {
        rafId = 0;
        return;
      }

      if (lastDraw && now - lastDraw < FRAME_MS - 2) {
        rafId = window.requestAnimationFrame(draw);
        return;
      }
      lastDraw = now;

      smoothMx += (mouseX - smoothMx) * 0.08;
      smoothMy += (mouseY - smoothMy) * 0.08;

      const t = now * 0.00075;
      const fontSize = width < 250 ? 9.5 : 10.8;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.font = `400 ${fontSize}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = "top";

      const ox = (width - cols * cellW) * 0.5;
      const oy = (height - rows * cellH) * 0.5;
      const halfCols = cols * 0.5;
      const halfRows = rows * 0.5;

      const lx = Math.cos(t * 0.9) * 0.55 + smoothMx * 0.35;
      const ly = Math.sin(t * 0.7) * 0.45 + smoothMy * 0.35 - 0.35;

      const buckets: Array<Array<{ ch: string; x: number; y: number }>> = PALETTE.map(() => []);

      for (let r = 0; r < rows; r++) {
        const ny = (r - halfRows) / (halfRows * 0.92);
        for (let c = 0; c < cols; c++) {
          const nx = (c - halfCols) / (halfCols * 0.92);
          const px = nx + smoothMx * 0.06 * (1 - ny * ny * 0.3);
          const py = ny + smoothMy * 0.06 * (1 - nx * nx * 0.3);

          const dist = Math.hypot(px, py);
          if (dist > 1.08) continue;

          const angle = Math.atan2(py, px);
          const spinA = angle + t * 0.36;
          const outerPetal = 0.58 + 0.32 * Math.cos(6 * spinA + Math.sin(t * 0.8) * 0.35);
          const dOuter = dist / outerPetal;

          const spinB = angle - t * 0.5 + Math.PI / 6;
          const innerPetal = 0.34 + 0.2 * Math.cos(6 * spinB);
          const dInner = dist / innerPetal;

          const core = Math.exp(-dist * dist * 16.5);
          let intensity = 0;

          if (dOuter < 1.0) {
            const dome = Math.sqrt(Math.max(0, 1 - dOuter * dOuter));
            const ridge = 0.5 + 0.5 * Math.cos(6 * spinA);
            const vein = Math.pow(Math.abs(Math.sin(6 * spinA)), 0.45);
            const ndl = Math.max(0, px * lx + py * ly + dome * 0.78);
            const rim = Math.pow(Math.max(0, dOuter - 0.55) / 0.45, 1.8) * 0.36;
            const wave = 0.08 * Math.sin(dist * 14 - t * 3.2);
            intensity = Math.max(
              intensity,
              (dome * 0.55 + ndl * 0.42 + rim + wave) * (0.68 + 0.32 * ridge) * (0.8 + 0.2 * vein),
            );
          }

          if (dInner < 1.0) {
            const domeIn = Math.sqrt(Math.max(0, 1 - dInner * dInner));
            const ndlIn = Math.max(0, px * lx * 0.8 + py * ly * 0.8 + domeIn * 0.88);
            intensity = Math.max(intensity, domeIn * 0.62 + ndlIn * 0.48 + 0.14);
          }

          const ringDist = Math.abs(dist - (0.9 + 0.03 * Math.sin(angle * 3 - t * 1.6)));
          if (ringDist < 0.045) {
            const sparkle = 0.5 + 0.5 * Math.sin(angle * 18 + t * 2.4);
            intensity = Math.max(intensity, (1 - ringDist / 0.045) * 0.36 * sparkle);
          }

          intensity = Math.min(1, intensity + core * 0.52);
          const edgeFade = Math.max(0, Math.min(1, (1.06 - dist) / 0.24));
          intensity *= edgeFade;

          if (intensity < 0.08) continue;

          const rampIdx = Math.min(RAMP.length - 1, Math.floor(intensity * RAMP.length));
          const ch = RAMP[rampIdx];
          if (ch === " ") continue;

          const palIdx = Math.min(PALETTE.length - 1, Math.floor(intensity * PALETTE.length));
          buckets[palIdx].push({ ch, x: ox + c * cellW, y: oy + r * cellH });
        }
      }

      for (let p = 0; p < PALETTE.length; p++) {
        const items = buckets[p];
        if (items.length === 0) continue;
        ctx.fillStyle = PALETTE[p];
        for (let i = 0; i < items.length; i++) {
          ctx.fillText(items[i].ch, items[i].x, items[i].y);
        }
      }

      rafId = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (!stopped && !document.hidden && !rafId) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const onVis = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        start();
      }
    };

    document.addEventListener("visibilitychange", onVis);
    if (document.fonts) {
      document.fonts.ready.then(() => {
        if (!stopped) measure();
      });
    }
    start();

    return () => {
      stopped = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [active]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="entry-ascii-mask pointer-events-none block aspect-square w-[min(240px,36svh,100%)] shrink-0 sm:h-[clamp(240px,min(36vw,50svh),340px)] sm:w-[clamp(240px,min(36vw,50svh),340px)]"
    />
  );
}
