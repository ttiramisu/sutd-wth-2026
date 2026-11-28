// ============================================================
// HOMUNCULUS — SETTINGS (preferences that survive a reload)
// ============================================================
// Small, boring, essential: localStorage-backed defaults for how the
// control room behaves. No accounts, no cloud — a brain this small
// keeps its habits close.

import { useEffect, useState } from 'react';
import { CONFIG } from './config.js';

export const DEFAULT_SETTINGS = {
  mirroredCam: true, // show the camera mirror-flipped (selfie feel)
  showSkeleton: true, // draw the skeleton overlay on camera feeds
  swapLR: true, // puppet mirrors you: your right drives its left
  volume: 0.8, // synth + UI sfx volume 0..1
  smoothTauMs: 140, // display-puppet easing time constant
  voiceLang: 'en-US', // speech recognition language
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(CONFIG.SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(CONFIG.SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // private mode / storage disabled; run on defaults
  }
}

// React hook wrapping the above; changes persist immediately.
export function useSettings() {
  const [settings, setSettings] = useState(loadSettings);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const update = (patch) => setSettings((prev) => ({ ...prev, ...patch }));
  return { settings, update };
}
