/** @type {AudioContext | null} */
let sharedCtx = null;

function getCtx() {
  try {
    if (!sharedCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      sharedCtx = new Ctx();
    }
    if (sharedCtx.state === "suspended") {
      void sharedCtx.resume();
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

/**
 * @param {number} freq
 * @param {number} start
 * @param {number} duration
 * @param {'sine' | 'triangle' | 'square' | 'sawtooth'} type
 * @param {number} peakGain
 * @param {number} [detune]
 */
function tone(freq, start, duration, type, peakGain, detune = 0) {
  const ctx = getCtx();
  if (!ctx) return;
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

function noiseBurst(start, duration, peakGain, filterFreq = 1200) {
  const ctx = getCtx();
  if (!ctx) return;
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

/** Toggle flag on the grid. */
export function playSelect(selected) {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  if (selected) {
    tone(880, t, 0.07, "sine", 0.12);
    tone(1320, t + 0.02, 0.05, "sine", 0.06);
  } else {
    tone(520, t, 0.06, "triangle", 0.08);
  }
}

/** Submit / check answers. */
export function playSubmit() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(523, t, 0.1, "triangle", 0.1);
  tone(659, t + 0.08, 0.1, "triangle", 0.1);
  tone(784, t + 0.16, 0.14, "triangle", 0.12);
  noiseBurst(t + 0.05, 0.06, 0.04, 2000);
}

/** Start next round. */
export function playNextRound() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(440, t, 0.12, "sine", 0.08);
  tone(554, t + 0.06, 0.18, "sine", 0.06);
}

/** Good result — crowd claps. @param {boolean} [perfect] */
export function playApplause(perfect = false) {
  const ctx = getCtx();
  if (!ctx) return;
  const count = perfect ? 22 : 14;
  const base = ctx.currentTime;
  for (let i = 0; i < count; i++) {
    const t = base + i * 0.07 + Math.random() * 0.05;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = "triangle";
    osc.frequency.value = 900 + Math.random() * 1200;
    filter.type = "bandpass";
    filter.frequency.value = 1800;
    filter.Q.value = 0.6;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(
      0.08 + Math.random() * 0.06,
      t + 0.02,
    );
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }
  if (perfect) {
    tone(523, base + 0.35, 0.2, "sine", 0.1);
    tone(659, base + 0.45, 0.25, "sine", 0.1);
    tone(784, base + 0.55, 0.35, "sine", 0.12);
  }
}

/** Weak result — disapproval / boo. @param {boolean} [harsh] */
export function playBoo(harsh = false) {
  const ctx = getCtx();
  if (!ctx) return;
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
  noiseBurst(t0 + 0.1, 0.35, harsh ? 0.06 : 0.04, 400);
}