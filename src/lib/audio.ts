let sharedCtx: AudioContext | null = null;

let resumePromise: Promise<AudioContext | null> | null = null;

let gestureBound = false;

function createCtx(): AudioContext | null {
  try {
    const Ctx = window.AudioContext ?? window.webkitAudioContext;
    if (!Ctx) return null;
    return new Ctx();
  } catch {
    return null;
  }
}

function getOrCreateCtx(): AudioContext | null {
  if (!sharedCtx) sharedCtx = createCtx();
  return sharedCtx;
}

/** Fire `resume()` during the gesture (do not await before scheduling). */
function primeCtxFromGesture(): AudioContext | null {
  const ctx = getOrCreateCtx();
  if (!ctx) return null;
  if (ctx.state === "closed") {
    sharedCtx = createCtx();
    return primeCtxFromGesture();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/**
 * Install once. iOS installed PWAs need resume on every touch;
 * awaiting resume in play* breaks the user-gesture chain.
 */
export function bindGameAudioGestures(): void {
  if (gestureBound || typeof document === "undefined") return;
  gestureBound = true;

  const prime = () => {
    primeCtxFromGesture();
  };

  document.addEventListener("pointerdown", prime, { capture: true, passive: true });
  document.addEventListener("touchstart", prime, { capture: true, passive: true });
}

type SoundFn = (ctx: AudioContext) => void;

function playWithCtx(fn: SoundFn): void {
  const ctx = primeCtxFromGesture();
  if (!ctx) return;
  fn(ctx);
}

/** Must run during a user gesture on iOS; TTS uses this to unlock audio. */
export async function unlockGameAudio(): Promise<AudioContext | null> {
  const ctx = primeCtxFromGesture();
  if (!ctx) return null;
  if (ctx.state === "running") return ctx;
  if (!resumePromise) {
    resumePromise = ctx.resume().then(
      () => {
        resumePromise = null;
        return ctx;
      },
      () => {
        resumePromise = null;
        return null;
      },
    );
  }
  return resumePromise;
}

function tone(
  ctx: AudioContext,
  freq: number,
  start: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
  detune = 0,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  osc.detune.value = detune;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(peakGain, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noiseBurst(
  ctx: AudioContext,
  start: number,
  duration: number,
  peakGain: number,
  filterFreq = 1200,
): void {
  const bufferSize = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peakGain, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(start);
  src.stop(start + duration + 0.01);
}

/** Light tap for generic UI (gallery, header). */
export function playClick(): void {
  playWithCtx((ctx) => {
    const t = ctx.currentTime;
    tone(ctx, 1100, t, 0.045, "sine", 0.11);
  });
}

/** Toggle flag on the grid. */
export function playSelect(selected: boolean): void {
  playWithCtx((ctx) => {
    const t = ctx.currentTime;
    if (selected) {
      tone(ctx, 880, t, 0.07, "sine", 0.12);
      tone(ctx, 1320, t + 0.02, 0.05, "sine", 0.06);
    } else {
      tone(ctx, 520, t, 0.06, "triangle", 0.08);
    }
  });
}

/** Submit / check answers. */
export function playSubmit(): void {
  playWithCtx((ctx) => {
    const t = ctx.currentTime;
    tone(ctx, 523, t, 0.1, "triangle", 0.1);
    tone(ctx, 659, t + 0.08, 0.1, "triangle", 0.1);
    tone(ctx, 784, t + 0.16, 0.14, "triangle", 0.12);
    noiseBurst(ctx, t + 0.05, 0.06, 0.04, 2000);
  });
}

/** Start next round. */
export function playNextRound(): void {
  playWithCtx((ctx) => {
    const t = ctx.currentTime;
    tone(ctx, 440, t, 0.12, "sine", 0.08);
    tone(ctx, 554, t + 0.06, 0.18, "sine", 0.06);
  });
}

/** Good result — crowd claps. */
export function playApplause(perfect = false): void {
  playWithCtx((ctx) => {
    const count = perfect ? 22 : 14;
    const base = ctx.currentTime;
    for (let i = 0; i < count; i++) {
      const tick = base + i * 0.07 + Math.random() * 0.05;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "triangle";
      osc.frequency.value = 900 + Math.random() * 1200;
      filter.type = "bandpass";
      filter.frequency.value = 1800;
      filter.Q.value = 0.6;
      gain.gain.setValueAtTime(0.0001, tick);
      gain.gain.exponentialRampToValueAtTime(
        0.08 + Math.random() * 0.06,
        tick + 0.02,
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, tick + 0.12);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(tick);
      osc.stop(tick + 0.15);
    }
    if (perfect) {
      tone(ctx, 523, base + 0.35, 0.2, "sine", 0.1);
      tone(ctx, 659, base + 0.45, 0.25, "sine", 0.1);
      tone(ctx, 784, base + 0.55, 0.35, "sine", 0.12);
    }
  });
}

/** Weak result — disapproval / boo. */
export function playBoo(harsh = false): void {
  playWithCtx((ctx) => {
    const t0 = ctx.currentTime;
    const syllables = harsh ? 4 : 3;
    for (let i = 0; i < syllables; i++) {
      const t = t0 + i * 0.28;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220 - i * 12, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.22);
      filter.type = "lowpass";
      filter.frequency.value = 600;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(harsh ? 0.14 : 0.1, t + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    }
    noiseBurst(ctx, t0 + 0.1, 0.35, harsh ? 0.06 : 0.04, 400);
  });
}