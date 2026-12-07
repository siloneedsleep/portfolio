const MUTE_KEY = "moonys.uno.sfxMuted";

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

export function isSfxMuted(): boolean {
  if (typeof window === "undefined") return true;
  try {
    return window.localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
  } catch {
    return;
  }
}

type ToneSpec = {
  freq: number;
  endFreq?: number;
  at?: number;
  dur: number;
  type?: OscillatorType;
  gain?: number;
};

function tones(specs: ToneSpec[]): void {
  const ac = audio();
  if (!ac) return;
  const now = ac.currentTime;
  for (const s of specs) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    const start = now + (s.at ?? 0);
    osc.type = s.type ?? "sine";
    osc.frequency.setValueAtTime(s.freq, start);
    if (s.endFreq) osc.frequency.exponentialRampToValueAtTime(s.endFreq, start + s.dur);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(s.gain ?? 0.12, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + s.dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(start);
    osc.stop(start + s.dur + 0.02);
  }
}

function noise(dur: number, gain = 0.08, at = 0, highpass = 1200): void {
  const ac = audio();
  if (!ac) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  const filter = ac.createBiquadFilter();
  const amp = ac.createGain();
  filter.type = "highpass";
  filter.frequency.value = highpass;
  amp.gain.value = gain;
  src.buffer = buf;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(ac.currentTime + at);
}

export const unoSfx = {
  playCard: () => {
    noise(0.07, 0.09, 0, 2200);
    tones([{ freq: 520, endFreq: 380, dur: 0.09, type: "triangle", gain: 0.07 }]);
  },
  drawCard: () => {
    noise(0.12, 0.06, 0, 900);
    tones([{ freq: 300, endFreq: 460, dur: 0.12, type: "sine", gain: 0.05 }]);
  },
  reverse: () => {
    tones([
      { freq: 340, endFreq: 820, dur: 0.18, type: "sawtooth", gain: 0.04 },
      { freq: 820, endFreq: 340, at: 0.16, dur: 0.18, type: "sawtooth", gain: 0.04 },
    ]);
  },
  penalty: () => {
    tones([
      { freq: 140, endFreq: 60, dur: 0.32, type: "square", gain: 0.08 },
      { freq: 220, endFreq: 110, at: 0.04, dur: 0.22, type: "triangle", gain: 0.06 },
    ]);
    noise(0.2, 0.07, 0, 300);
  },
  unoCall: () => {
    tones([
      { freq: 880, dur: 0.14, type: "triangle", gain: 0.09 },
      { freq: 1175, at: 0.1, dur: 0.16, type: "triangle", gain: 0.09 },
      { freq: 1568, at: 0.2, dur: 0.24, type: "sine", gain: 0.08 },
    ]);
  },
  challenge: () => {
    for (let i = 0; i < 8; i += 1) noise(0.05, 0.05 + i * 0.008, i * 0.07, 180);
    tones([{ freq: 196, at: 0.58, dur: 0.3, type: "square", gain: 0.06 }]);
  },
  victory: () => {
    const notes = [523, 659, 784, 1047, 784, 1047];
    tones(
      notes.map((freq, i) => ({
        freq,
        at: i * 0.12,
        dur: i === notes.length - 1 ? 0.5 : 0.14,
        type: "triangle" as OscillatorType,
        gain: 0.08,
      })),
    );
  },
  tick: () => tones([{ freq: 1320, dur: 0.04, type: "sine", gain: 0.04 }]),
};
