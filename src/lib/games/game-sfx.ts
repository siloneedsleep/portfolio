import { isSfxMuted, setSfxMuted, unoSfx } from "./uno-sfx.ts";

export { isSfxMuted, setSfxMuted };

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || isSfxMuted()) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);
  return ctx;
}

function pulse(
  freq: number,
  endFreq: number,
  dur: number,
  type: OscillatorType = "sine",
  gain = 0.08,
  at = 0,
): void {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  const start = ac.currentTime + at;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + dur);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

function woodNoise(dur: number, freq: number, gain = 0.09, at = 0): void {
  const ac = audio();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
  }
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const amp = ac.createGain();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 3.2;
  amp.gain.value = gain;
  src.buffer = buf;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(ac.currentTime + at);
}

export const gameSfx = {
  chessMove: () => {
    woodNoise(0.055, 780, 0.11);
    pulse(260, 140, 0.055, "triangle", 0.07);
  },
  chessCapture: () => {
    woodNoise(0.075, 620, 0.14);
    pulse(320, 110, 0.085, "triangle", 0.09);
    woodNoise(0.04, 1200, 0.07, 0.02);
  },
  chessCheck: () => {
    pulse(660, 640, 0.11, "triangle", 0.08, 0);
    pulse(880, 860, 0.15, "triangle", 0.09, 0.09);
  },
  caroTap: () => {
    woodNoise(0.04, 1650, 0.08);
    pulse(740, 520, 0.05, "sine", 0.06);
  },
  connect4Drop: () => {
    pulse(210, 95, 0.11, "sine", 0.1);
    woodNoise(0.06, 460, 0.09, 0.05);
    pulse(160, 85, 0.06, "triangle", 0.05, 0.11);
  },
  tileSlide: () => {
    pulse(240, 320, 0.045, "sine", 0.035);
  },
  tileMerge: (tileValue = 4) => {
    const step = Math.min(12, Math.max(1, Math.round(Math.log2(Math.max(2, tileValue)))));
    const base = 330 * Math.pow(1.06, step);
    pulse(base, base * 1.25, 0.12, "triangle", 0.075);
    if (tileValue >= 512) {
      pulse(base * 1.5, base * 1.5, 0.18, "sine", 0.07, 0.08);
    }
  },
  victory: () => unoSfx.victory(),
  defeat: () => {
    pulse(392, 370, 0.16, "triangle", 0.07, 0);
    pulse(349, 330, 0.16, "triangle", 0.07, 0.15);
    pulse(294, 240, 0.32, "sine", 0.07, 0.3);
  },
  draw: () => {
    pulse(440, 440, 0.14, "sine", 0.06, 0);
    pulse(523, 523, 0.2, "sine", 0.06, 0.12);
  },
  tick: () => unoSfx.tick(),
};
