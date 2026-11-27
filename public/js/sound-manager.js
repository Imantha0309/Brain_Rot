// Facade kept for existing imports; the implementation lives in sound/.
export {
  play,
  isEnabled,
  setEnabled,
  toggle,
  setVolume,
  setSfxEnabled,
  setAmbientEnabled,
  setAmbienceChoice,
  pauseAmbience,
  getState,
} from './sound/manager.js';
