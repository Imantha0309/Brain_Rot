// Semantic sound registry. The browser loads the mirrored copy at
// /src/config/sounds.js (public/src/config/sounds.js); keep both in sync.
const SOUND_ASSET_ROOT = '/sounds';

export const SOUND_REGISTRY = Object.freeze({
  tick: { src: `${SOUND_ASSET_ROOT}/tick.mp3`, label: 'Block tick' },
  complete: { src: `${SOUND_ASSET_ROOT}/complete.mp3`, label: 'Completion' },
  timerStart: { src: `${SOUND_ASSET_ROOT}/timer-start.mp3`, label: 'Timer start' },
  timerEnd: { src: `${SOUND_ASSET_ROOT}/timer-end.mp3`, label: 'Timer end' },
  save: { src: `${SOUND_ASSET_ROOT}/save.mp3`, label: 'Save' },
});

// Add a key here after placing the matching file in public/sounds/.
// Leaving it empty means no network request is made for missing assets.
export const SOUND_ASSETS_AVAILABLE = Object.freeze(new Set());
