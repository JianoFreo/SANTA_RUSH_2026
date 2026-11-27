// Tiny synthesized sound effects (no audio files). Created lazily on first user gesture.
let ctx: AudioContext | null = null;
let muted = false;

function audio(): AudioContext | null {
  if (muted) return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, length: number, volume = 0.08, type: OscillatorType = "sine") {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + start;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.05);
}

export const sfx = {
  pickup() {
    tone(1318.5, 0, 0.25, 0.06, "triangle");
    tone(1760, 0.07, 0.3, 0.05, "triangle");
  },
  talk() {
    tone(660, 0, 0.12, 0.04, "square");
  },
  quest() {
    [784, 988, 1175].forEach((f, i) => tone(f, i * 0.09, 0.35, 0.05, "triangle"));
  },
  complete() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.1, 0.5, 0.05, "triangle"));
  },
  error() {
    tone(220, 0, 0.2, 0.05, "sawtooth");
  },
  setMuted(value: boolean) {
    muted = value;
  },
  isMuted() {
    return muted;
  },
};
