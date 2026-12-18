// Settings Store - Handles audio and preferences

const STORAGE_KEYS = {
  SETTINGS: 'minepath_settings',
};

const DEFAULT_SETTINGS = {
  bgm: true,
  sfx: true,
  bgmVolume: 0.65,
  sfxVolume: 0.85,
  vibration: true,
  notifications: true,
};

function safeGet(key, defaultVal) {
  try {
    const val = localStorage.getItem(key);
    if (val === null || val === 'undefined' || val === 'null') return { ...defaultVal };
    const parsed = JSON.parse(val);
    return parsed && typeof parsed === 'object' ? { ...defaultVal, ...parsed } : { ...defaultVal };
  } catch {
    return { ...defaultVal };
  }
}

function safeSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearMinepathStorage() {
  try {
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith('minepath_')) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => localStorage.removeItem(key));
  } catch {
    // Ignore storage access errors
  }
}

export const settingsStore = {
  getSettings() {
    return safeGet(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  },
  setSettings(settings) {
    safeSet(STORAGE_KEYS.SETTINGS, { ...DEFAULT_SETTINGS, ...settings });
  },
};
