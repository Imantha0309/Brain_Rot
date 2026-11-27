// Semantic sound registry. Effects are synthesized by default; a file is used
// only when its key is explicitly marked available below.
const SOUND_ASSET_ROOT = '/sounds';

const key = (name, label) => Object.freeze({ src: `${SOUND_ASSET_ROOT}/${name}.mp3`, label });

export const SOUND_REGISTRY = Object.freeze({
  hover: key('hover', 'Hover tick'),
  click: key('click', 'Button click'),
  nav: key('nav', 'Route change'),
  'toggle-on': key('toggle-on', 'Toggle on'),
  'toggle-off': key('toggle-off', 'Toggle off'),
  tick: key('tick', 'Pencil tick'),
  untick: key('untick', 'Soft untick'),
  complete: key('complete', 'Completion chime'),
  'perfect-day': key('perfect-day', 'Perfect day'),
  save: key('save', 'Paper pat'),
  add: key('add', 'Soft pop'),
  delete: key('delete', 'Paper crumple'),
  error: key('error', 'Dull knock'),
  'timer-start': key('timer-start', 'Timer start'),
  'timer-tick': key('timer-tick', 'Metronome'),
  'timer-end': key('timer-end', 'Bell'),
  'break-start': key('break-start', 'Break start'),
  'modal-open': key('modal-open', 'Open swoosh'),
  'modal-close': key('modal-close', 'Close swoosh'),
  toast: key('toast', 'Tiny bell'),
  badge: key('badge', 'Sparkle'),
  streak: key('streak', 'Warm chord'),
  'memory-correct': key('memory-correct', 'Correct chime'),
  'memory-wrong': key('memory-wrong', 'Soft buzz'),
});

// Add a key here after placing the matching file in public/sounds/.
// Leaving it empty means no network request is made for missing assets.
export const SOUND_ASSETS_AVAILABLE = Object.freeze(new Set());

// Round 1 aliases, kept so older callers keep working.
export const SOUND_ALIASES = Object.freeze({
  timerStart: 'timer-start',
  timerEnd: 'timer-end',
});
