import { SOUND_REGISTRY, SOUND_ALIASES, SOUND_ASSETS_AVAILABLE } from '/src/config/sounds.js';
import { createSynth } from './synth.js';
import { createAmbience } from './ambience.js';

const KEYS = Object.freeze({
  enabled: 'brain-upgrade:sound-enabled',
  volume: 'brain-upgrade:sound-volume',
  sfx: 'brain-upgrade:sound-sfx',
  ambient: 'brain-upgrade:sound-ambient',
  choice: 'brain-upgrade:focus-ambience',
});
const DEFAULTS = Object.freeze({ enabled: true, volume: 40, sfx: true, ambient: true, choice: 'none' });
const RATE_MS = 60;
const AMBIENCE_CHOICES = new Set(['none', 'rain', 'cafe', 'brown']);

const lastPlayed = new Map();
const pauseReasons = new Set();
let prefs = readPrefs();
let context = null;
let primed = false;
let masterGain = null;
let duckGain = null;
let sfxGain = null;
let ambienceGain = null;
let chimeGain = null;
let synth = null;
let chimeSynth = null;
let ambience = null;
let motionPausedForFocus = false;

function stored(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function save(key, value) {
  try { localStorage.setItem(key, String(value)); } catch { /* storage blocked */ }
}

function readPrefs() {
  const enabledValue = stored(KEYS.enabled);
  const volume = Number(stored(KEYS.volume));
  const choice = stored(KEYS.choice);
  return {
    enabled: enabledValue === null ? DEFAULTS.enabled : enabledValue === '1' || enabledValue === 'true',
    volume: Number.isFinite(volume) ? Math.min(100, Math.max(0, volume)) : DEFAULTS.volume,
    sfx: stored(KEYS.sfx) === null ? DEFAULTS.sfx : stored(KEYS.sfx) === '1',
    ambient: stored(KEYS.ambient) === null ? DEFAULTS.ambient : stored(KEYS.ambient) === '1',
    choice: AMBIENCE_CHOICES.has(choice) ? choice : DEFAULTS.choice,
  };
}

function emit() {
  window.dispatchEvent(new CustomEvent('brainupgrade:sound', { detail: getState() }));
}

function ensureContext() {
  if (primed) {
    if (context?.state === 'suspended') context.resume().catch(() => {});
    return Boolean(context);
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return false;
  try {
    context = new AudioCtx();
    masterGain = context.createGain();
    duckGain = context.createGain();
    sfxGain = context.createGain();
    ambienceGain = context.createGain();
    chimeGain = context.createGain();

    masterGain.gain.value = prefs.volume / 100;
    duckGain.gain.value = 1;
    sfxGain.gain.value = 0.9;
    ambienceGain.gain.value = 0.7;
    chimeGain.gain.value = 1;

    sfxGain.connect(duckGain);
    ambienceGain.connect(duckGain);
    duckGain.connect(masterGain);
    chimeGain.connect(masterGain);
    masterGain.connect(context.destination);

    synth = createSynth(context, sfxGain);
    chimeSynth = createSynth(context, chimeGain);
    ambience = createAmbience(context, ambienceGain);
    primed = true;
    if (context.state === 'suspended') context.resume().catch(() => {});
    syncAmbience();
    return true;
  } catch {
    context = null;
    return false;
  }
}

function prime() {
  ensureContext();
}

function duck() {
  if (!context || !duckGain) return;
  const now = context.currentTime;
  duckGain.gain.cancelScheduledValues(now);
  duckGain.gain.setValueAtTime(duckGain.gain.value, now);
  duckGain.gain.linearRampToValueAtTime(0.3, now + 0.03);
  duckGain.gain.setValueAtTime(0.3, now + 0.6);
  duckGain.gain.linearRampToValueAtTime(1, now + 0.75);
}

function playAsset(entry, key, options, rate) {
  try {
    const audio = new Audio(entry.src);
    audio.volume = Math.min(1, (prefs.volume / 100) * (options.volume ?? 1));
    audio.playbackRate = rate;
    audio.preload = 'auto';
    const fallback = () => synth?.[key]?.(options);
    audio.addEventListener('error', fallback, { once: true });
    const result = audio.play();
    if (result && typeof result.catch === 'function') result.catch(fallback);
  } catch {
    synth?.[key]?.(options);
  }
}

function playNow(key, options = {}, force = false) {
  const canonical = SOUND_ALIASES[key] || key;
  if (!SOUND_REGISTRY[canonical]) return;
  if (!prefs.enabled || !prefs.sfx) return;
  if (!primed && !force) return;
  if (!ensureContext()) return;

  const now = Date.now();
  if (!force && now - (lastPlayed.get(canonical) || 0) < RATE_MS) return;
  lastPlayed.set(canonical, now);

  const variance = options.pitchVariance === 0 ? 0 : 0.03;
  const rate = (Number.isFinite(options.rate) ? options.rate : 1) * (1 + (Math.random() * 2 - 1) * variance);
  const volume = Number.isFinite(options.volume) ? Math.max(0, options.volume) : 1;

  if (SOUND_ASSETS_AVAILABLE.has(canonical) && canonical !== 'timer-end') {
    playAsset(SOUND_REGISTRY[canonical], canonical, { volume, rate }, rate);
    return;
  }

  if (canonical === 'timer-end') duck();
  const destination = canonical === 'timer-end' ? chimeSynth : synth;
  try { destination?.[canonical]?.({ volume, rate }); } catch { /* audio is optional */ }
}

export function play(key, options = {}) {
  playNow(key, options, Boolean(options.force));
}

export function isEnabled() {
  return prefs.enabled;
}

export function setEnabled(value, { silent = false } = {}) {
  prefs.enabled = Boolean(value);
  save(KEYS.enabled, prefs.enabled ? '1' : '0');
  emit();
  if (prefs.enabled && !silent) play('toggle-on');
  syncAmbience();
  return prefs.enabled;
}

export function toggle() {
  const next = !prefs.enabled;
  if (!next) playNow('toggle-off', {}, true);
  setEnabled(next, { silent: true });
  if (next) play('toggle-on');
  return prefs.enabled;
}

export function setVolume(value) {
  const volume = Math.min(100, Math.max(0, Number(value) || 0));
  prefs.volume = volume;
  save(KEYS.volume, volume);
  if (masterGain && context) masterGain.gain.setTargetAtTime(volume / 100, context.currentTime, 0.02);
  emit();
  return volume;
}

export function setSfxEnabled(value) {
  prefs.sfx = Boolean(value);
  save(KEYS.sfx, prefs.sfx ? '1' : '0');
  emit();
  return prefs.sfx;
}

export function setAmbientEnabled(value) {
  prefs.ambient = Boolean(value);
  save(KEYS.ambient, prefs.ambient ? '1' : '0');
  syncAmbience();
  emit();
  return prefs.ambient;
}

export function setAmbienceChoice(value) {
  prefs.choice = AMBIENCE_CHOICES.has(value) ? value : 'none';
  save(KEYS.choice, prefs.choice);
  syncAmbience();
  emit();
  return prefs.choice;
}

export function pauseAmbience(reason, value) {
  if (value) pauseReasons.add(reason); else pauseReasons.delete(reason);
  syncAmbience();
}

export function getState() {
  return {
    enabled: prefs.enabled,
    volume: prefs.volume,
    sfx: prefs.sfx,
    ambient: prefs.ambient,
    choice: prefs.choice,
    playing: Boolean(ambience?.playing),
  };
}

function syncAmbience() {
  if (!ambience) return;
  const blocked = document.hidden || pauseReasons.size > 0 || motionPausedForFocus
    || !prefs.enabled || !prefs.ambient || prefs.choice === 'none';
  const before = ambience.playing;
  if (blocked) {
    if (ambience.playing) ambience.stop();
  } else if (!ambience.playing || ambience.choice !== prefs.choice) {
    ambience.start(prefs.choice);
  }
  if (before !== ambience.playing) emit();
}

['pointerdown', 'keydown', 'touchstart'].forEach((eventName) => {
  window.addEventListener(eventName, prime, { once: true, passive: true });
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseAmbience('hidden', true);
  else pauseAmbience('hidden', false);
});
window.addEventListener('brainupgrade:motion', (event) => {
  motionPausedForFocus = Boolean(event.detail?.calm && event.detail?.focusRunning && !event.detail?.hidden);
  syncAmbience();
});
