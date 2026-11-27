import { SOUND_REGISTRY, SOUND_ASSETS_AVAILABLE } from '/src/config/sounds.js';

const STORAGE_KEY = 'brain-upgrade:sound-enabled';
let enabled = true;
let context = null;
let audioPrimed = false;
const failedAssets = new Set();

function readPreference() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === null ? true : stored === '1' || stored === 'true';
  } catch {
    return true;
  }
}

function persist() {
  try { localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0'); } catch { /* storage blocked */ }
}

function primeAudio() {
  if (audioPrimed) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    context = new AudioCtx();
    if (context.state === 'suspended') context.resume().catch(() => {});
    audioPrimed = true;
  } catch {
    context = null;
  }
}

['pointerdown', 'keydown', 'touchstart'].forEach((eventName) => {
  window.addEventListener(eventName, primeAudio, { once: true, passive: true });
});

function tone(ctx, { frequency, endFrequency, duration, type = 'sine', volume = 0.08, delay = 0 }) {
  const at = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, at);
  if (endFrequency) oscillator.frequency.exponentialRampToValueAtTime(endFrequency, at + duration);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(at);
  oscillator.stop(at + duration + 0.02);
}

const SYNTH = {
  tick: (ctx) => tone(ctx, { frequency: 520, endFrequency: 680, duration: 0.04, type: 'triangle', volume: 0.07 }),
  complete: (ctx) => {
    tone(ctx, { frequency: 660, duration: 0.18, volume: 0.07 });
    tone(ctx, { frequency: 880, duration: 0.22, volume: 0.05, delay: 0.06 });
  },
  timerStart: (ctx) => tone(ctx, { frequency: 440, endFrequency: 660, duration: 0.12, type: 'triangle', volume: 0.06 }),
  timerEnd: (ctx) => {
    tone(ctx, { frequency: 660, duration: 0.24, volume: 0.07 });
    tone(ctx, { frequency: 990, duration: 0.26, volume: 0.04, delay: 0.08 });
  },
  save: (ctx) => tone(ctx, { frequency: 600, endFrequency: 520, duration: 0.08, volume: 0.05 }),
};

function synthesize(key) {
  primeAudio();
  if (!context) return;
  try { SYNTH[key]?.(context); } catch { /* audio is optional */ }
}

function playAsset(entry, key) {
  const audio = new Audio(entry.src);
  audio.volume = 0.35;
  audio.preload = 'auto';
  audio.addEventListener('error', () => {
    failedAssets.add(key);
    synthesize(key);
  }, { once: true });
  try {
    const result = audio.play();
    if (result && typeof result.catch === 'function') {
      result.catch(() => {
        failedAssets.add(key);
        synthesize(key);
      });
    }
  } catch {
    failedAssets.add(key);
    synthesize(key);
  }
}

export function play(key) {
  if (!enabled || !SOUND_REGISTRY[key]) return;
  if (SOUND_ASSETS_AVAILABLE.has(key) && !failedAssets.has(key)) {
    playAsset(SOUND_REGISTRY[key], key);
    return;
  }
  synthesize(key);
}

export function isEnabled() {
  return enabled;
}

export function setEnabled(value, { silent = false } = {}) {
  enabled = Boolean(value);
  persist();
  if (enabled && !silent) play('complete');
  return enabled;
}

export function toggle() {
  return setEnabled(!enabled);
}

export function hasAsset(key) {
  return SOUND_ASSETS_AVAILABLE.has(key) && !failedAssets.has(key);
}

enabled = readPreference();
