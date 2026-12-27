/**
 * Lightweight zero-dependency Web Audio synthesizer for electromechanical feedback:
 * Solari split-flap clacks, bakelite keystrokes, brass rotor detents, and cable jacks.
 * Strictly opt-in (defaults muted).
 */

const STORAGE_KEY = "restless-enigma-audio";

let ctx: AudioContext | null = null;
let enabled = false;
let initialized = false;
const listeners = new Set<(val: boolean) => void>();

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;
  try {
    enabled = window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    enabled = false;
  }
}

export function isSoundEnabled(): boolean {
  ensureInit();
  return enabled;
}

export function setSoundEnabled(next: boolean): void {
  ensureInit();
  enabled = next;
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {
      // ignore storage errors
    }
  }
  if (next) {
    getAudioContext();
    playRotorTick();
  }
  for (const fn of listeners) fn(enabled);
}

export function subscribeSound(fn: (val: boolean) => void): () => void {
  ensureInit();
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === "suspended") {
    void ctx.resume();
  }
  return ctx;
}

let lastFlapAt = 0;

/** Crisp Solari split-flap plastic/aluminum leaf drop */
export function playFlapClack(): void {
  if (!isSoundEnabled()) return;
  const nowMs = performance.now();
  if (nowMs - lastFlapAt < 28) return; // avoid clipping on cascading rows
  lastFlapAt = nowMs;

  const ac = getAudioContext();
  if (!ac) return;
  const t = ac.currentTime;

  const bufferSize = Math.floor(ac.sampleRate * 0.022);
  const buffer = ac.createBuffer(1, bufferSize, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    const env = Math.pow(1 - i / bufferSize, 2.8);
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ac.createBufferSource();
  noise.buffer = buffer;

  const filter = ac.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.setValueAtTime(1350 + Math.random() * 220, t);
  filter.Q.setValueAtTime(2.4, t);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.09, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.022);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ac.destination);
  noise.start(t);
}

/** Mechanical typewriter keystroke + relay click */
export function playKeyPress(): void {
  if (!isSoundEnabled()) return;
  const ac = getAudioContext();
  if (!ac) return;
  const t = ac.currentTime;

  const osc = ac.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(210, t);
  osc.frequency.exponentialRampToValueAtTime(65, t + 0.035);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.09, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);

  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.045);

  playFlapClack();
}

/** Brass thumbwheel ratchet notch */
export function playRotorTick(): void {
  if (!isSoundEnabled()) return;
  const ac = getAudioContext();
  if (!ac) return;
  const t = ac.currentTime;

  const osc = ac.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(780, t);
  osc.frequency.exponentialRampToValueAtTime(290, t + 0.018);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.06, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.02);

  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.022);
}

/** Solid Steckerbrett cable plug snap */
export function playCablePlug(): void {
  if (!isSoundEnabled()) return;
  const ac = getAudioContext();
  if (!ac) return;
  const t = ac.currentTime;

  const osc = ac.createOscillator();
  osc.type = "sine";
  osc.frequency.setValueAtTime(420, t);
  osc.frequency.exponentialRampToValueAtTime(160, t + 0.045);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.08, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.05);

  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t);
  osc.stop(t + 0.055);
}

/** Bombe relay stop lock tone */
export function playBombeStop(): void {
  if (!isSoundEnabled()) return;
  const ac = getAudioContext();
  if (!ac) return;
  const t = ac.currentTime;

  for (const [offset, freq] of [
    [0, 523.25],
    [0.07, 659.25],
  ] as const) {
    const osc = ac.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t + offset);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.07, t + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.16);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(t + offset);
    osc.stop(t + offset + 0.17);
  }
}
