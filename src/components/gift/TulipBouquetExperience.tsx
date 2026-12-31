"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Heart, Mail, RotateCcw, Sparkles, Volume2, VolumeX, X } from "lucide-react";

const COLS = 74;
const ROWS = 78;

const WORD_POOLS = {
  tulip: "yuituliplovebloom",
  leaf: "leafstemsiloyui",
  paper: "paperforuyui",
  bow: "ribbonloveyui",
  rain: "rainwish",
  petal: "yuilove",
};

type RGB = [number, number, number];

type TulipSpec = {
  id: number;
  // Base position at the waist and head target in normalized grid space
  headX: number;
  headY: number;
  baseX: number;
  baseY: number;
  depth: number; // -1 (back) to +1 (front)
  scale: number;
  tilt: number;
  growDelay: number;
  bloomDelay: number;
  color: RGB;
  tipColor: RGB;
  seed: number;
};

type RainDrop = {
  x: number;
  y: number;
  speed: number;
  len: number;
  groundY: number;
  delay: number;
};

type FallingPetal = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  spin: number;
  color: RGB;
  ch: string;
  life: number;
  maxLife: number;
};

type HudStats = {
  phaseLabel: string;
  bloomedCount: number;
  petalCount: number;
  fallingCount: number;
  letterCount: number;
  fps: number;
  codeProgress: number;
};

const TULIP_PALETTE: Array<{ base: RGB; tip: RGB }> = [
  { base: [232, 184, 82], tip: [255, 232, 150] }, // butter gold
  { base: [219, 108, 138], tip: [255, 178, 198] }, // rose pink
  { base: [152, 118, 206], tip: [218, 194, 255] }, // lavender
  { base: [232, 134, 92], tip: [255, 194, 158] }, // peach coral
  { base: [228, 214, 194], tip: [255, 249, 238] }, // cream ivory
  { base: [204, 82, 108], tip: [248, 146, 168] }, // crimson blush
  { base: [240, 172, 112], tip: [255, 219, 176] }, // warm apricot
  { base: [180, 136, 218], tip: [232, 204, 255] }, // soft lilac
  { base: [236, 146, 174], tip: [255, 206, 224] }, // sakura pink
  { base: [238, 202, 104], tip: [255, 240, 178] }, // honey yellow
  { base: [164, 196, 186], tip: [220, 244, 236] }, // soft sage mint
  { base: [224, 114, 128], tip: [255, 180, 190] }, // berry rose
  { base: [214, 160, 216], tip: [248, 214, 250] }, // orchid
  { base: [242, 158, 132], tip: [255, 212, 194] }, // sunset salmon
  { base: [244, 222, 164], tip: [255, 246, 214] }, // champagne
];

function buildTulips(): TulipSpec[] {
  // 15 tulips arranged in a lush 3-tier hand-tied bouquet dome
  const layout: Array<[number, number, number, number, number]> = [
    // Back arc (5)
    [-16.5, -16.5, -0.75, 0.96, -0.34],
    [-8.5, -21.0, -0.82, 1.02, -0.18],
    [0.5, -22.8, -0.88, 1.05, 0.02],
    [9.5, -20.5, -0.8, 1.02, 0.2],
    [17.5, -15.5, -0.72, 0.95, 0.36],
    // Middle arc (5)
    [-14.0, -9.2, -0.12, 1.04, -0.26],
    [-6.2, -13.2, -0.05, 1.08, -0.11],
    [2.0, -14.2, 0.0, 1.1, 0.04],
    [10.2, -12.4, -0.06, 1.06, 0.16],
    [16.2, -7.8, -0.14, 1.0, 0.28],
    // Front arc (5)
    [-10.2, -2.5, 0.55, 1.08, -0.18],
    [-3.6, -5.6, 0.68, 1.12, -0.06],
    [3.8, -6.2, 0.72, 1.14, 0.06],
    [10.8, -3.4, 0.62, 1.06, 0.18],
    [-0.2, 0.8, 0.88, 1.12, 0.0],
  ];

  return layout.map(([hx, hy, depth, scale, tilt], idx) => {
    const pal = TULIP_PALETTE[idx % TULIP_PALETTE.length];
    return {
      id: idx,
      headX: hx,
      headY: hy,
      baseX: hx * 0.16,
      baseY: 22.5,
      depth,
      scale,
      tilt,
      growDelay: 0.35 + (idx % 5) * 0.14 + Math.floor(idx / 5) * 0.12,
      bloomDelay: 1.85 + idx * 0.16,
      color: pal.base,
      tipColor: pal.tip,
      seed: (idx * 37 + 13) % 97,
    };
  });
}

function buildRainDrops(): RainDrop[] {
  const drops: RainDrop[] = [];
  for (let i = 0; i < 64; i += 1) {
    const pseudo = ((i * 73 + 19) % 100) / 100;
    const pseudo2 = ((i * 41 + 7) % 100) / 100;
    drops.push({
      x: 4 + pseudo * (COLS - 8),
      y: -12 - pseudo2 * 40,
      speed: 44 + (i % 7) * 5.5,
      len: 4 + (i % 4),
      groundY: ROWS - 7 - (i % 8),
      delay: (i % 16) * 0.075,
    });
  }
  return drops;
}

const CODE_LINES: Array<{ num: number; text: string; kind: "comment" | "code" | "accent" }> = [
  { num: 1, text: "# fifteen tulips grown from a few seconds of rain,", kind: "comment" },
  { num: 2, text: "# wrapped in paper and ribbon, just for yui.", kind: "comment" },
  { num: 3, text: "from bouquet import rain, bloom, wrap, sunlight", kind: "code" },
  { num: 4, text: "from heart import Silo, Yui", kind: "accent" },
  { num: 5, text: "", kind: "code" },
  { num: 6, text: "TITLE = 'tulips_for_yui.py'", kind: "code" },
  { num: 7, text: "TO = 'Yui'                    # nguoi dep nhat hom nay", kind: "accent" },
  { num: 8, text: "FROM = '@siloneedsleep'", kind: "code" },
  { num: 9, text: "TULIPS = 15                   # 15 bong hoa khong bao gio tan", kind: "code" },
  { num: 10, text: "WORDS = ('yui', 'tulip', 'love', 'bloom', 'sun')", kind: "code" },
  { num: 11, text: "", kind: "code" },
  { num: 12, text: "def rain_for_a_while(t):", kind: "code" },
  { num: 13, text: "    # vai giay mua nhe de ca khu vuon thuc giac", kind: "comment" },
  { num: 14, text: "    for drop in falling_drops(count=64):", kind: "code" },
  { num: 15, text: "        splash(drop.x, drop.ground, t)", kind: "code" },
  { num: 16, text: "", kind: "code" },
  { num: 17, text: "def grow_stems(tulips, t):", kind: "code" },
  { num: 18, text: "    for stem in tulips:", kind: "code" },
  { num: 19, text: "        stem.rise(ease_out_cubic(t - stem.delay))", kind: "code" },
  { num: 20, text: "        stem.unfurl_leaves(color='sage_emerald')", kind: "code" },
  { num: 21, text: "", kind: "code" },
  { num: 22, text: "def bloom_petals(tulips, t):", kind: "code" },
  { num: 23, text: "    # tung canh hoa no bung theo anh sang 3D", kind: "comment" },
  { num: 24, text: "    for flower in tulips:", kind: "code" },
  { num: 25, text: "        flower.open(petals=6, glow=True)", kind: "code" },
  { num: 26, text: "        flower.whisper('chuc yui luon vui ve va binh an')", kind: "accent" },
  { num: 27, text: "", kind: "code" },
  { num: 28, text: "def wrap_bouquet(t):", kind: "code" },
  { num: 29, text: "    paper = fold_cone(tint='warm_ivory')", kind: "code" },
  { num: 30, text: "    ribbon = tie_bow(color='dusty_lavender')", kind: "code" },
  { num: 31, text: "    return bouquet.slant(angle=6.5).sway(wind=0.35)", kind: "code" },
  { num: 32, text: "", kind: "code" },
  { num: 33, text: "def after_the_rain(t):", kind: "code" },
  { num: 34, text: "    # nang am len, cau vong mo phia sau va canh hoa roi", kind: "comment" },
  { num: 35, text: "    sky.draw_rainbow(opacity=0.22)", kind: "code" },
  { num: 36, text: "    petals.drift_gently(on_tap='burst_more_petals')", kind: "code" },
  { num: 37, text: "    return 'cam on yui vi da den ben anh'  # <3", kind: "accent" },
];

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(x: number): number {
  const t = clamp01(x);
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(x: number): number {
  const t = clamp01(x);
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = clamp01(t);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

// Gentle procedural Music Box / Warm Piano Synth (Web Audio API — zero external MP3 needed)
class GentleMusicBox {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private step = 0;
  private playing = false;

  // Dreamy Fmaj7 -> Dm9 -> Bbmaj7 -> C6 arpeggio notes (Hz)
  private readonly melody = [
    349.23, 440.0, 523.25, 659.25, 587.33, 523.25, 440.0, 523.25,
    293.66, 440.0, 523.25, 659.25, 587.33, 440.0, 523.25, 392.0,
    233.08, 349.23, 440.0, 587.33, 523.25, 440.0, 349.23, 440.0,
    261.63, 392.0, 440.0, 523.25, 659.25, 523.25, 440.0, 392.0,
  ];

  start(): void {
    if (this.playing) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === "suspended") {
      void this.ctx.resume();
    }
    this.playing = true;
    this.playNext();
    this.timer = window.setInterval(() => this.playNext(), 560);
  }

  private playNext(): void {
    if (!this.ctx || !this.playing) return;
    const now = this.ctx.currentTime;
    const freq = this.melody[this.step % this.melody.length];
    this.step += 1;

    const osc = this.ctx.createOscillator();
    const harmonic = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    harmonic.type = "triangle";
    harmonic.frequency.setValueAtTime(freq * 2, now);

    const harmGain = this.ctx.createGain();
    harmGain.gain.setValueAtTime(0.08, now);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(1600, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.055, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

    osc.connect(filter);
    harmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    harmonic.start(now);
    osc.stop(now + 1.9);
    harmonic.stop(now + 1.9);
  }

  stop(): void {
    this.playing = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }
}

export function TulipBouquetExperience() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef<number>(0);
  const tulipsRef = useRef<TulipSpec[]>(buildTulips());
  const rainRef = useRef<RainDrop[]>(buildRainDrops());
  const fallingRef = useRef<FallingPetal[]>([]);
  const musicRef = useRef<GentleMusicBox | null>(null);
  const codeBoxRef = useRef<HTMLDivElement | null>(null);

  const [musicOn, setMusicOn] = useState(false);
  const [letterOpen, setLetterOpen] = useState(false);
  const [hud, setHud] = useState<HudStats>({
    phaseLabel: "growing",
    bloomedCount: 0,
    petalCount: 0,
    fallingCount: 0,
    letterCount: 0,
    fps: 60,
    codeProgress: 0,
  });

  const spawnBurstPetals = useCallback((gridX: number, gridY: number, count = 12) => {
    for (let i = 0; i < count; i += 1) {
      const pal = TULIP_PALETTE[Math.floor(Math.random() * TULIP_PALETTE.length)];
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 4 + Math.random() * 7;
      fallingRef.current.push({
        x: gridX + (Math.random() - 0.5) * 3,
        y: gridY + (Math.random() - 0.5) * 3,
        vx: Math.cos(angle) * spd * 0.65,
        vy: Math.sin(angle) * spd * 0.35 + 3.5,
        phase: Math.random() * Math.PI * 2,
        spin: 1.5 + Math.random() * 2.5,
        color: mixRgb(pal.base, pal.tip, Math.random() * 0.65),
        ch: WORD_POOLS.petal[Math.floor(Math.random() * WORD_POOLS.petal.length)],
        life: 0,
        maxLife: 4.5 + Math.random() * 3.5,
      });
    }
    if (fallingRef.current.length > 60) {
      fallingRef.current.splice(0, fallingRef.current.length - 60);
    }
  }, []);

  const handleReplay = useCallback(() => {
    startTimeRef.current = performance.now();
    fallingRef.current = [];
  }, []);

  const toggleMusic = useCallback(() => {
    if (!musicRef.current) musicRef.current = new GentleMusicBox();
    setMusicOn((prev) => {
      if (prev) {
        musicRef.current?.stop();
        return false;
      }
      musicRef.current?.start();
      return true;
    });
  }, []);

  useEffect(() => {
    return () => {
      musicRef.current?.stop();
    };
  }, []);

  // Auto-scroll code editor smoothly with animation timeline
  useEffect(() => {
    const el = codeBoxRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    el.scrollTop = maxScroll * hud.codeProgress;
  }, [hud.codeProgress]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    startTimeRef.current = performance.now();
    let rafId = 0;
    let lastFrameTime = performance.now();
    let lastHudUpdate = 0;
    let lastAmbientSpawn = 0;
    let smoothFps = 60;

    // Reusable cell buffers (zero GC churn per frame)
    const totalCells = COLS * ROWS;
    const cellChar = new Array<string>(totalCells);
    const cellR = new Uint8Array(totalCells);
    const cellG = new Uint8Array(totalCells);
    const cellB = new Uint8Array(totalCells);
    const cellA = new Float32Array(totalCells);
    const cellZ = new Float32Array(totalCells);

    const put = (
      col: number,
      row: number,
      ch: string,
      r: number,
      g: number,
      b: number,
      a: number,
      z: number,
    ) => {
      const c = Math.round(col);
      const rw = Math.round(row);
      if (c < 0 || c >= COLS || rw < 0 || rw >= ROWS || a <= 0.02) return;
      const idx = rw * COLS + c;
      if (z >= cellZ[idx]) {
        cellZ[idx] = z;
        cellChar[idx] = ch;
        cellR[idx] = r;
        cellG[idx] = g;
        cellB[idx] = b;
        cellA[idx] = a;
      }
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      smoothFps = smoothFps * 0.92 + (1 / dt) * 0.08;

      const t = (now - startTimeRef.current) / 1000;

      // Timeline phases (in seconds)
      // 0.0 - 2.6: Rain + Stems & Leaves rising
      // 1.85 - 5.2: 15 Tulips blooming in 3D
      // 5.0 - 7.4: Wrapping paper & ribbon bow fold in + gentle bouquet slant
      // 6.8+: Sun glow, subtle rainbow arc, drifting petals
      const wrapP = easeOutCubic((t - 4.8) / 2.2);
      const bowP = easeOutBack((t - 6.0) / 1.1);
      const sunP = easeOutCubic((t - 6.8) / 2.6);
      const sway = wrapP * Math.sin(t * 1.15) * 0.042;
      const slant = wrapP * 0.085 + sway;

      // Pivot at bouquet waist
      const pivotX = COLS * 0.5;
      const pivotY = ROWS * 0.67;

      const toGrid = (lx: number, ly: number): [number, number] => {
        const cosA = Math.cos(slant);
        const sinA = Math.sin(slant);
        const rx = lx * cosA - ly * sinA;
        const ry = lx * sinA + ly * cosA;
        return [pivotX + rx, pivotY + ry];
      };

      // Clear Z-buffer
      cellZ.fill(-9999);
      cellA.fill(0);

      // 1. Subtle Rainbow + Warm Sun Aura behind bouquet (Phase 4)
      if (sunP > 0.01) {
        const rbCenterX = pivotX - 2;
        const rbCenterY = pivotY + 18;
        const rbColors: RGB[] = [
          [248, 132, 146],
          [252, 178, 118],
          [250, 224, 128],
          [138, 222, 172],
          [132, 196, 248],
          [178, 148, 242],
        ];
        for (let row = 4; row < ROWS - 14; row += 1) {
          for (let col = 4; col < COLS - 4; col += 1) {
            const dx = col - rbCenterX;
            const dy = (row - rbCenterY) * 1.12;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist >= 34 && dist <= 52 && row < pivotY + 8) {
              const band = ((dist - 34) / 18) * (rbColors.length - 1);
              const bi = Math.min(rbColors.length - 2, Math.floor(band));
              const bf = band - bi;
              const colRgb = mixRgb(rbColors[bi], rbColors[bi + 1], bf);
              const edgeFade = Math.sin(((dist - 34) / 18) * Math.PI);
              const alpha = sunP * 0.22 * edgeFade;
              if (alpha > 0.04 && (col + row) % 2 === 0) {
                const ch = WORD_POOLS.rain[(col * 3 + row) % WORD_POOLS.rain.length];
                put(col, row, ch, colRgb[0], colRgb[1], colRgb[2], alpha, -50);
              }
            }
          }
        }
      }

      // 2. Rain & Splashes (0.0s - 3.6s, fading out softly)
      const rainFade = 1 - clamp01((t - 2.6) / 1.2);
      if (rainFade > 0.02) {
        for (const d of rainRef.current) {
          const lt = t - d.delay;
          if (lt < 0) continue;
          const headY = d.y + lt * d.speed;
          if (headY <= d.groundY) {
            for (let k = 0; k < d.len; k += 1) {
              const ry = headY - k;
              const rx = d.x - k * 0.14;
              const fade = (1 - k / d.len) * rainFade * 0.72;
              const ch = WORD_POOLS.rain[(Math.floor(ry) + k) % WORD_POOLS.rain.length];
              put(rx, ry, ch, 128, 178, 226, fade, -10);
            }
          } else {
            const splashT = (headY - d.groundY) / 16;
            if (splashT < 1) {
              const spread = splashT * 2.6;
              const sa = (1 - splashT) * rainFade * 0.7;
              put(d.x - spread, d.groundY - Math.sin(splashT * Math.PI) * 1.6, ".", 164, 206, 245, sa, -9);
              put(d.x + spread, d.groundY - Math.sin(splashT * Math.PI) * 1.6, ".", 164, 206, 245, sa, -9);
            }
          }
        }
      }

      // 3. Back Wrapping Paper Fan (sits behind flowers)
      if (wrapP > 0.02) {
        for (let ly = -24; ly <= 16; ly += 1) {
          const normY = (ly + 24) / 40; // 0 top, 1 bottom
          const halfW = lerp(22.5, 4.2, normY) * wrapP;
          const topArch = Math.cos(((ly + 24) / 40) * Math.PI * 0.3);
          for (let lx = -Math.ceil(halfW); lx <= Math.ceil(halfW); lx += 1) {
            const edgeRatio = Math.abs(lx) / Math.max(1, halfW);
            if (ly < -18 && edgeRatio > 0.85 * topArch) continue;
            const foldShade = 0.78 + 0.18 * Math.sin(lx * 0.42 + ly * 0.08) - edgeRatio * 0.14;
            const r = Math.min(255, Math.round(205 * foldShade + sunP * 14));
            const g = Math.min(255, Math.round(212 * foldShade + sunP * 10));
            const b = Math.min(255, Math.round(220 * foldShade));
            const [gx, gy] = toGrid(lx, ly);
            const ch = WORD_POOLS.paper[Math.abs(lx * 5 + ly * 3) % WORD_POOLS.paper.length];
            put(gx, gy, ch, r, g, b, 0.82 * wrapP, -2.5);
          }
        }
      }

      // 4. Stems, Leaves & 15 3D Tulips
      let bloomedCount = 0;
      let totalPetals = 0;

      for (const tulip of tulipsRef.current) {
        const growP = easeOutCubic((t - tulip.growDelay) / 1.45);
        if (growP <= 0.01) continue;

        const bloomP = easeOutBack((t - tulip.bloomDelay) / 1.15);
        if (bloomP > 0.25) {
          bloomedCount += 1;
          totalPetals += Math.min(6, Math.ceil(bloomP * 6));
        }

        // Draw curved stem from base to current grown head
        const steps = 28;
        const maxStep = Math.floor(steps * growP);
        for (let s = 0; s <= maxStep; s += 1) {
          const u = s / steps;
          const ctrlX = (tulip.baseX + tulip.headX) * 0.5 + tulip.tilt * 5;
          const ctrlY = (tulip.baseY + tulip.headY) * 0.5 + 3;
          const sx = (1 - u) * (1 - u) * tulip.baseX + 2 * (1 - u) * u * ctrlX + u * u * tulip.headX;
          const sy = (1 - u) * (1 - u) * tulip.baseY + 2 * (1 - u) * u * ctrlY + u * u * tulip.headY;
          const [gx, gy] = toGrid(sx, sy);
          const shade = 0.65 + u * 0.35;
          const ch = WORD_POOLS.leaf[(s + tulip.seed) % WORD_POOLS.leaf.length];
          const zStem = tulip.depth - 0.35;
          put(gx, gy, ch, Math.round(74 * shade), Math.round(142 * shade), Math.round(88 * shade), 0.95, zStem);
          put(gx + 0.6, gy, ch, Math.round(58 * shade), Math.round(118 * shade), Math.round(72 * shade), 0.85, zStem - 0.05);
        }

        // Draw lush tulip leaves flanking the stems
        if (growP > 0.45 && tulip.id % 2 === 0) {
          const leafGrow = easeOutCubic((growP - 0.45) / 0.55);
          const side = tulip.headX < 0 ? -1 : 1;
          for (let li = 0; li <= 14; li += 1) {
            const u = (li / 14) * leafGrow;
            const lx = lerp(tulip.baseX, tulip.headX + side * 6.8, u) + side * Math.sin(u * Math.PI) * 2.8;
            const ly = lerp(12, tulip.headY + 9, u);
            const width = Math.sin(u * Math.PI) * 1.9;
            for (let w = -Math.ceil(width); w <= Math.ceil(width); w += 1) {
              const [gx, gy] = toGrid(lx + w, ly);
              const lShade = 0.72 + (1 - Math.abs(w) / 2.5) * 0.35;
              const ch = WORD_POOLS.leaf[(li + Math.abs(w) + tulip.seed) % WORD_POOLS.leaf.length];
              put(
                gx,
                gy,
                ch,
                Math.round(62 * lShade),
                Math.round(156 * lShade),
                Math.round(92 * lShade),
                0.92,
                tulip.depth - 0.18,
              );
            }
          }
        }

        // Draw 3D Cup-shaped Tulip Flower Head (6 layered petals + 3D lighting)
        if (bloomP > 0.04) {
          const bScale = tulip.scale * Math.min(1.06, bloomP);
          const rxMax = 4.4 * bScale;
          const ryMax = 5.4 * bScale;
          const cosT = Math.cos(tulip.tilt * 0.65);
          const sinT = Math.sin(tulip.tilt * 0.65);

          for (let py = -Math.ceil(ryMax) - 1; py <= Math.ceil(ryMax); py += 1) {
            for (let px = -Math.ceil(rxMax) - 1; px <= Math.ceil(rxMax); px += 1) {
              const nx = px / Math.max(0.5, rxMax);
              const ny = py / Math.max(0.5, ryMax); // -1 top (petals tip), +1 bottom (cup base)

              // Tulip cup silhouette: rounded bottom, gently flaring scalloped 3-peak top
              const scallop = Math.cos(nx * Math.PI * 1.55) * 0.18;
              const topBound = -0.92 - scallop * (0.4 + 0.6 * clamp01(bloomP));
              if (ny < topBound || ny > 0.96) continue;

              // Width profile narrower at bottom, full at middle, slightly open at top
              const widthAtY =
                ny > 0
                  ? Math.sqrt(Math.max(0, 1 - ny * ny)) * 1.02
                  : 1.02 - Math.pow(-ny, 1.8) * 0.22;
              if (Math.abs(nx) > widthAtY) continue;

              // 3D hemisphere normal + petal groove modulation
              const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx * 0.72 - ny * ny * 0.48));
              const petalGroove = 0.08 * Math.cos(nx * Math.PI * 3.0);
              // Light from top-left-front
              const diffuse = clamp01(-0.42 * nx - 0.56 * ny + 0.72 * nz + petalGroove);
              const specular = Math.pow(clamp01(diffuse), 4) * 0.32;
              const tipMix = clamp01((-ny + 0.25) * 0.85);

              const baseMix = mixRgb(tulip.color, tulip.tipColor, tipMix);
              const sunWarm = sunP * 0.16;
              const lit = 0.42 + diffuse * 0.64 + specular + sunWarm;
              const r = Math.min(255, Math.round(baseMix[0] * lit + sunP * 14));
              const g = Math.min(255, Math.round(baseMix[1] * lit + sunP * 8));
              const b = Math.min(255, Math.round(baseMix[2] * lit));

              const rpx = px * cosT - py * sinT;
              const rpy = px * sinT + py * cosT;
              const [gx, gy] = toGrid(tulip.headX + rpx, tulip.headY + rpy);
              const zHead = tulip.depth + nz * 0.45 + 0.25;
              const ch =
                WORD_POOLS.tulip[
                  Math.abs(px * 3 + py * 7 + tulip.seed) % WORD_POOLS.tulip.length
                ];
              put(gx, gy, ch, r, g, b, 0.98, zHead);
            }
          }
        }
      }

      // 5. Front Wrapping Paper Cone (folds over lower stems)
      if (wrapP > 0.02) {
        for (let ly = 3; ly <= 22; ly += 1) {
          const normY = (ly - 3) / 19; // 0 top V-edge, 1 bottom waist
          const halfW = lerp(13.5, 4.0, normY) * wrapP;
          for (let lx = -Math.ceil(halfW); lx <= Math.ceil(halfW); lx += 1) {
            // V-shaped neckline opening at top of wrapper
            const vCut = Math.abs(lx) * 0.42;
            if (ly < 3 + Math.max(0, 5.2 - vCut)) continue;
            const edge = Math.abs(lx) / Math.max(1, halfW);
            const shade = 0.86 + (1 - edge) * 0.16 - (lx > 0 ? 0.1 : 0.0);
            const r = Math.min(255, Math.round(218 * shade + sunP * 10));
            const g = Math.min(255, Math.round(224 * shade + sunP * 8));
            const b = Math.min(255, Math.round(230 * shade));
            const [gx, gy] = toGrid(lx, ly);
            const ch = WORD_POOLS.paper[Math.abs(lx * 3 + ly * 5) % WORD_POOLS.paper.length];
            put(gx, gy, ch, r, g, b, 0.95 * wrapP, 1.45 - edge * 0.2);
          }
        }
      }

      // 6. Ribbon Bow & Trailing Tails at Waist
      if (bowP > 0.02) {
        const bS = Math.min(1.05, bowP);
        const bowY = 12.2;
        const bowBase: RGB = [194, 134, 174];
        const bowLight: RGB = [242, 194, 224];

        // Waist band
        for (let lx = -5; lx <= 5; lx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            const [gx, gy] = toGrid(lx * bS, bowY + dy * 0.8);
            const c = mixRgb(bowBase, bowLight, 0.35 - Math.abs(lx) * 0.04);
            put(gx, gy, WORD_POOLS.bow[Math.abs(lx + dy) % WORD_POOLS.bow.length], c[0], c[1], c[2], 0.98, 2.2);
          }
        }
        // Left & right bow loops
        for (const side of [-1, 1]) {
          for (let a = 0; a < 22; a += 1) {
            const ang = (a / 22) * Math.PI * 2;
            const lx = side * (3.8 + Math.cos(ang) * 3.1) * bS;
            const ly = bowY + (Math.sin(ang) * 2.2 - 0.3) * bS;
            const [gx, gy] = toGrid(lx, ly);
            const c = mixRgb(bowBase, bowLight, 0.5 + 0.4 * Math.sin(ang));
            put(gx, gy, WORD_POOLS.bow[a % WORD_POOLS.bow.length], c[0], c[1], c[2], 0.96, 2.4);
          }
        }
        // Two flowing ribbon tails
        for (const side of [-1, 1]) {
          for (let s = 0; s <= 11; s += 1) {
            const u = s / 11;
            const lx = side * (1.2 + u * 4.4 + Math.sin(u * 4 + t * 1.4) * 0.5) * bS;
            const ly = bowY + 1 + u * 9.5 * bS;
            const [gx, gy] = toGrid(lx, ly);
            const c = mixRgb(bowBase, bowLight, (1 - u) * 0.45);
            put(gx, gy, WORD_POOLS.bow[s % WORD_POOLS.bow.length], c[0], c[1], c[2], 0.92, 2.3);
          }
        }
      }

      // 7. Ambient Falling Petals (after bloom)
      if (t > 4.2 && now - lastAmbientSpawn > 460 && fallingRef.current.length < 22) {
        lastAmbientSpawn = now;
        const src = tulipsRef.current[Math.floor(Math.random() * tulipsRef.current.length)];
        const [sx, sy] = toGrid(src.headX, src.headY);
        fallingRef.current.push({
          x: sx + (Math.random() - 0.5) * 4,
          y: sy + (Math.random() - 0.5) * 3,
          vx: (Math.random() - 0.35) * 3.2,
          vy: 3.4 + Math.random() * 2.8,
          phase: Math.random() * Math.PI * 2,
          spin: 1.4 + Math.random() * 2.0,
          color: mixRgb(src.color, src.tipColor, Math.random() * 0.6),
          ch: WORD_POOLS.petal[Math.floor(Math.random() * WORD_POOLS.petal.length)],
          life: 0,
          maxLife: 6.0 + Math.random() * 3.0,
        });
      }

      // Update & render falling petals
      for (let i = fallingRef.current.length - 1; i >= 0; i -= 1) {
        const p = fallingRef.current[i];
        p.life += dt;
        p.x += (p.vx + Math.sin(t * p.spin + p.phase) * 2.6) * dt;
        p.y += p.vy * dt;
        const alpha = clamp01(1 - p.life / p.maxLife) * 0.95;
        if (p.life >= p.maxLife || p.y >= ROWS - 1) {
          fallingRef.current.splice(i, 1);
          continue;
        }
        put(p.x, p.y, p.ch, p.color[0], p.color[1], p.color[2], alpha, 3.0);
        put(p.x + 1, p.y, p.ch, p.color[0], p.color[1], p.color[2], alpha * 0.72, 2.95);
      }

      // 8. Paint the glyph grid onto High-DPI Canvas
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = canvas.clientWidth || 420;
      const cssH = canvas.clientHeight || 460;
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = "#09090c";
      ctx.fillRect(0, 0, cssW, cssH);

      // Soft warm radial sun halo behind bouquet
      if (sunP > 0.01) {
        const grad = ctx.createRadialGradient(
          cssW * 0.5,
          cssH * 0.42,
          10,
          cssW * 0.5,
          cssH * 0.42,
          cssW * 0.48,
        );
        grad.addColorStop(0, `rgba(255, 214, 150, ${0.13 * sunP})`);
        grad.addColorStop(0.55, `rgba(216, 160, 248, ${0.05 * sunP})`);
        grad.addColorStop(1, "rgba(9, 9, 12, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, cssW, cssH);
      }

      const cellW = cssW / COLS;
      const cellH = cssH / ROWS;
      const fontSize = Math.max(7, Math.min(cellW * 1.48, cellH * 1.08));
      ctx.font = `600 ${fontSize.toFixed(1)}px "JetBrains Mono", ui-monospace, SFMono-Regular, monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";

      let activeLetters = 0;
      for (let rw = 0; rw < ROWS; rw += 1) {
        const py = (rw + 0.5) * cellH;
        const rowOff = rw * COLS;
        for (let c = 0; c < COLS; c += 1) {
          const idx = rowOff + c;
          const a = cellA[idx];
          if (a <= 0.02) continue;
          activeLetters += 1;
          ctx.fillStyle = `rgba(${cellR[idx]},${cellG[idx]},${cellB[idx]},${a.toFixed(2)})`;
          ctx.fillText(cellChar[idx], (c + 0.5) * cellW, py);
        }
      }
      ctx.restore();

      // Update HUD every ~120ms to keep React super snappy
      if (now - lastHudUpdate >= 120) {
        lastHudUpdate = now;
        const phaseLabel =
          t < 2.2 ? "rain · growing" : t < 5.0 ? "in bloom" : t < 7.2 ? "wrapping" : "sun · in bloom";
        setHud({
          phaseLabel,
          bloomedCount,
          petalCount: totalPetals,
          fallingCount: fallingRef.current.length,
          letterCount: activeLetters,
          fps: Math.round(smoothFps),
          codeProgress: clamp01(t / 15.0),
        });
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleCanvasTap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const gx = ((e.clientX - rect.left) / rect.width) * COLS;
    const gy = ((e.clientY - rect.top) / rect.height) * ROWS;
    spawnBurstPetals(gx, gy, 14);
  };

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center bg-[#09090c] px-3 py-5 sm:px-6">
      <div className="w-full max-w-[460px] space-y-3">
        {/* Top subtle control bar */}
        <div className="flex items-center justify-between px-1 text-[11px] text-[#71717a]">
          <span className="inline-flex items-center gap-1.5 text-[#a1a1aa]">
            <Sparkles size={12} className="text-[#d8b4fe]" />
            <span>chạm vào hoa để thả cánh hoa</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleMusic}
              className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 transition-colors ${
                musicOn
                  ? "border-[#d8b4fe]/45 bg-[#d8b4fe]/15 text-[#f3e8ff]"
                  : "border-white/10 bg-white/[0.04] text-[#a1a1aa] hover:bg-white/[0.08]"
              }`}
            >
              {musicOn ? <Volume2 size={12} /> : <VolumeX size={12} />}
              <span>{musicOn ? "Nhạc: Bật" : "Nhạc"}</span>
            </button>
            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#a1a1aa] transition-colors hover:bg-white/[0.08] hover:text-white"
              title="Xem lại từ đầu"
            >
              <RotateCcw size={12} />
            </button>
          </div>
        </div>

        {/* Main ASCII 3D Bouquet Canvas */}
        <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#09090c] shadow-[0_24px_80px_rgba(0,0,0,0.75)]">
          <canvas
            ref={canvasRef}
            onClick={handleCanvasTap}
            className="block aspect-[74/78] w-full cursor-pointer select-none"
          />
        </div>

        {/* Terminal Status Strip (Ascii Aesthetics style) */}
        <div className="space-y-0.5 px-1.5 font-mono text-[11.5px] leading-relaxed text-[#a1a1aa]">
          <div className="flex items-center justify-between">
            <span className="text-[#d4d4d8]">@siloneedsleep → yui</span>
            <button
              type="button"
              onClick={() => setLetterOpen(true)}
              className="inline-flex items-center gap-1 text-[11px] text-[#f0abfc] hover:underline"
            >
              <Mail size={12} />
              <span>mở lời nhắn</span>
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="text-[#e4e4e7]">{hud.phaseLabel}</span>
            <span>
              tulips <strong className="font-medium text-[#e4e4e7]">{hud.bloomedCount}/15</strong>
            </span>
            <span>
              petals <strong className="font-medium text-[#e4e4e7]">{hud.petalCount}</strong>
            </span>
            <span>
              falling <strong className="font-medium text-[#e4e4e7]">{hud.fallingCount}</strong>
            </span>
          </div>
          <div className="text-[11px] text-[#71717a]">
            letters <span className="text-[#a1a1aa]">{hud.letterCount.toLocaleString("en-US")}</span>
          </div>
        </div>

        {/* Auto-scrolling Code Editor Panel */}
        <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#0e0f13]">
          <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2 text-[11px]">
            <span className="text-[#d4d4d8]">tulips_for_yui.py</span>
            <span className="inline-flex items-center gap-1.5 text-[#a1a1aa]">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#4ade80]" />
              <span>running · {hud.fps} fps</span>
            </span>
          </div>
          <div
            ref={codeBoxRef}
            className="h-44 overflow-y-auto px-3 py-2.5 text-[11px] leading-[1.65] [scrollbar-width:none]"
          >
            {CODE_LINES.map((line) => (
              <div key={line.num} className="flex gap-3 whitespace-pre">
                <span className="w-4 shrink-0 select-none text-right text-[#3f3f46]">
                  {line.num}
                </span>
                <span
                  className={
                    line.kind === "comment"
                      ? "text-[#71717a]"
                      : line.kind === "accent"
                        ? "text-[#f0abfc]"
                        : "text-[#cbd5e1]"
                  }
                >
                  {line.text || " "}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Sweet Letter Modal for Yui */}
      {letterOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={() => setLetterOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-white/[0.15] bg-[#111218] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-xs text-[#f0abfc]">
                <Heart size={14} className="fill-[#f0abfc] text-[#f0abfc]" />
                <span>for_yui.md</span>
              </span>
              <button
                type="button"
                onClick={() => setLetterOpen(false)}
                className="rounded-lg p-1 text-[#71717a] hover:bg-white/[0.08] hover:text-white"
              >
                <X size={15} />
              </button>
            </div>
            <div className="mt-4 space-y-3 font-[family-name:var(--font-gift-sans)] text-sm leading-relaxed text-[#e4e4e7]">
              <p>Gửi Yui,</p>
              <p className="text-[#d4d4d8]">
                Anh trồng riêng 15 bông tulip này bằng từng dòng code để gửi em — một bó hoa nhỏ sẽ
                chẳng bao giờ tàn, lúc nào mở lên cũng nở thật tươi cho em xem.
              </p>
              <p className="text-[#d4d4d8]">
                Mong mọi ngày của em đều dịu dàng như ánh nắng sau cơn mưa. Cảm ơn em vì đã luôn ở
                bên anh.
              </p>
              <p className="pt-1 font-mono text-xs text-[#c084fc]">— @siloneedsleep</p>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  );
}
