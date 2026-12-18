// Web Audio API Sound Engine - Warm Play Store Cartoon Synth & Clean Mixing (No external files)
import { settingsStore } from '../store/settingsStore';

let ctx = null;
let masterGain = null;
let sfxBusGain = null;
let musicBusGain = null;
let compressor = null;
let warmthFilter = null;

let bgGain = null;
let bgFilter = null;
let bgNodes = [];
let bgPlaying = false;

let bgEndlessGain = null;
let bgEndlessFilter = null;
let bgEndlessNodes = [];
let bgEndlessPlaying = false;

let transitionToken = 0;
let transitionTimeoutId = null;
let transitionDoneTimeoutId = null;
let explosionTromboneId = null;
let bgLoopTimeoutId = null;
let bgEndlessLoopTimeoutId = null;
let fadeOutTimerId = null;
let endlessFadeOutTimerId = null;
let currentMasterVolume = 0.85;

function getSettings() {
  return settingsStore.getSettings();
}

function clamp01(v, fallback = 0.7) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n));
}

function getBgmTargetVolume() {
  const s = getSettings();
  return s.bgm ? clamp01(s.bgmVolume, 0.65) : 0;
}

function getSfxTargetVolume() {
  const s = getSettings();
  return s.sfx ? clamp01(s.sfxVolume, 0.85) : 0;
}

function syncBusVolumes() {
  if (!ctx) return;
  const now = ctx.currentTime;
  if (musicBusGain) {
    musicBusGain.gain.setTargetAtTime(getBgmTargetVolume(), now, 0.04);
  }
  if (sfxBusGain) {
    sfxBusGain.gain.setTargetAtTime(getSfxTargetVolume(), now, 0.04);
  }
  if (masterGain) {
    masterGain.gain.setTargetAtTime(currentMasterVolume, now, 0.05);
  }
}

function clearTransitionTimers() {
  transitionToken += 1;
  if (transitionTimeoutId) {
    clearTimeout(transitionTimeoutId);
    transitionTimeoutId = null;
  }
  if (transitionDoneTimeoutId) {
    clearTimeout(transitionDoneTimeoutId);
    transitionDoneTimeoutId = null;
  }
}

function suspendAudioCtx() {
  if (ctx && masterGain) {
    try {
      masterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    } catch {
      // Ignore context state transitions
    }
  }
  if (ctx && ctx.state === 'running') {
    ctx.suspend().catch(() => {});
  }
}

function resumeAudioCtx() {
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  syncBusVolumes();
}

const handleVisibilityChange = () => {
  // @ts-ignore - vendor prefixed hidden flags for older WebViews
  const isHidden = Boolean(document.hidden || document.msHidden || document.webkitHidden);
  if (isHidden) {
    suspendAudioCtx();
  } else {
    resumeAudioCtx();
  }
};

document.addEventListener('visibilitychange', handleVisibilityChange);
document.addEventListener('webkitvisibilitychange', handleVisibilityChange);
document.addEventListener('mozvisibilitychange', handleVisibilityChange);
document.addEventListener('msvisibilitychange', handleVisibilityChange);

window.addEventListener('blur', suspendAudioCtx);
window.addEventListener('focus', resumeAudioCtx);
window.addEventListener('pagehide', suspendAudioCtx);
window.addEventListener('pageshow', resumeAudioCtx);

function getCtx() {
  if (!ctx) {
    // @ts-ignore - Safari/WebView fallback
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();

    masterGain = ctx.createGain();
    masterGain.gain.value = currentMasterVolume;

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -16;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;

    warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.value = 9200;
    warmthFilter.Q.value = 0.5;

    sfxBusGain = ctx.createGain();
    sfxBusGain.gain.value = getSfxTargetVolume();

    musicBusGain = ctx.createGain();
    musicBusGain.gain.value = getBgmTargetVolume();

    sfxBusGain.connect(warmthFilter);
    musicBusGain.connect(warmthFilter);
    warmthFilter.connect(compressor);
    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    const resumeOnGesture = () => {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      syncBusVolumes();
    };
    document.addEventListener('pointerdown', resumeOnGesture, { passive: true });
    document.addEventListener('touchstart', resumeOnGesture, { passive: true });
    document.addEventListener('click', resumeOnGesture, { passive: true });
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// Smooth ADSR-shaped note without speaker click/pop
function playTone(
  freq,
  duration,
  type = 'triangle',
  gainVal = 0.22,
  delay = 0,
  { endFreq = null, attack = 0.008, lpFreq = null } = {}
) {
  if (!getSettings().sfx || getSfxTargetVolume() <= 0) return null;
  const c = getCtx();
  const startAt = c.currentTime + delay;
  const endAt = startAt + Math.max(0.025, duration);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  if (endFreq && endFreq > 0) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, endAt);
  }

  const peak = Math.max(0.002, gainVal);
  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + Math.min(attack, duration * 0.4));
  g.gain.exponentialRampToValueAtTime(0.0001, endAt);

  if (lpFreq) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = lpFreq;
    osc.connect(f);
    f.connect(g);
  } else {
    osc.connect(g);
  }

  g.connect(sfxBusGain);
  osc.start(startAt);
  osc.stop(endAt + 0.01);
  return osc;
}

function playFreqSeq(freqs, noteDuration, type = 'triangle', gainVal = 0.2, lpFreq = 4500) {
  if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
  freqs.forEach((freq, i) => {
    if (freq > 0) {
      playTone(freq, noteDuration * 0.92, type, gainVal, i * noteDuration, { lpFreq });
    }
  });
}

function scheduleMusicVoice(cNow, bus, { freq, startAt, dur, type = 'triangle', peak = 0.22, attack = 0.012 }) {
  const osc = cNow.createOscillator();
  const g = cNow.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  osc.connect(g);
  g.connect(bus);
  osc.start(startAt);
  const stopT = startAt + dur + 0.015;
  osc.stop(stopT);
  osc._stopTime = stopT;
  return osc;
}

export const audio = {
  init() {
    getCtx();
    syncBusVolumes();
  },

  vibrate(pattern) {
    if (!getSettings().vibration) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore unsupported vibration failures
      }
    }
  },

  cancelTransientSfx() {
    if (explosionTromboneId) {
      clearTimeout(explosionTromboneId);
      explosionTromboneId = null;
    }
  },

  setMasterVolume(val) {
    currentMasterVolume = clamp01(val, 0.85);
    getCtx();
    syncBusVolumes();
  },

  setBgmVolume(val) {
    const clean = clamp01(val, 0.65);
    const cur = getSettings();
    settingsStore.setSettings({ ...cur, bgmVolume: clean });
    getCtx();
    syncBusVolumes();
  },

  setSfxVolume(val) {
    const clean = clamp01(val, 0.85);
    const cur = getSettings();
    settingsStore.setSettings({ ...cur, sfxVolume: clean });
    getCtx();
    syncBusVolumes();
  },

  refreshSettings() {
    getCtx();
    syncBusVolumes();
  },

  // Warm woodblock / marimba hop
  safeTap() {
    playTone(587, 0.06, 'sine', 0.16, 0, { endFreq: 784, attack: 0.005 });
    playTone(880, 0.045, 'triangle', 0.07, 0.018, { lpFreq: 2800 });
  },

  // Punchy filtered boom + comical trombone wah
  mineExplosion() {
    const c = getCtx();
    if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
    this.cancelTransientSfx();

    // Sub thump
    playTone(135, 0.28, 'sine', 0.38, 0, { endFreq: 42, attack: 0.006 });

    // Filtered low-end boom noise
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.42), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, c.currentTime);
    lp.frequency.exponentialRampToValueAtTime(180, c.currentTime + 0.4);
    const g = c.createGain();
    g.gain.setValueAtTime(0.45, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.42);
    src.connect(lp);
    lp.connect(g);
    g.connect(sfxBusGain);
    src.start();

    explosionTromboneId = setTimeout(() => {
      explosionTromboneId = null;
      playFreqSeq([349, 330, 311, 262], 0.19, 'triangle', 0.16, 1600);
    }, 360);
  },

  powerupCollect() {
    playFreqSeq([523, 659, 784, 1047], 0.075, 'sine', 0.2);
  },

  seedCollect() {
    playTone(880, 0.055, 'sine', 0.15, 0, { endFreq: 1047, attack: 0.004 });
    playTone(1319, 0.06, 'sine', 0.12, 0.032, { attack: 0.005 });
  },

  levelComplete() {
    const melody = [523, 659, 784, 1047, 880, 1047, 1319];
    melody.forEach((freq, i) => {
      playTone(freq, i === melody.length - 1 ? 0.34 : 0.14, 'triangle', 0.2, i * 0.085, { lpFreq: 4200 });
    });
    playTone(262, 0.45, 'sine', 0.14, 0);
  },

  timerLow() {
    playTone(740, 0.045, 'triangle', 0.11, 0, { lpFreq: 2400 });
  },

  thiefFox() {
    playFreqSeq([740, 659, 587, 494, 440], 0.085, 'triangle', 0.16, 2200);
  },

  windGust() {
    if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
    const c = getCtx();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.45), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * 0.25 * Math.sin((i / data.length) * Math.PI);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(550, c.currentTime);
    filter.frequency.linearRampToValueAtTime(950, c.currentTime + 0.22);
    filter.frequency.linearRampToValueAtTime(420, c.currentTime + 0.45);
    filter.Q.value = 1.6;
    src.connect(filter);
    filter.connect(sfxBusGain);
    src.start();
  },

  peek() {
    playTone(784, 0.09, 'sine', 0.11, 0, { endFreq: 1175 });
  },

  startBackground(force = false) {
    if (!getSettings().bgm) {
      this.stopBackground();
      return;
    }
    if (force) clearTransitionTimers();

    if (fadeOutTimerId) {
      clearTimeout(fadeOutTimerId);
      fadeOutTimerId = null;
      if (bgGain && bgPlaying) {
        const c = getCtx();
        bgGain.gain.cancelScheduledValues(c.currentTime);
        bgGain.gain.setValueAtTime(Math.max(0.001, bgGain.gain.value), c.currentTime);
        bgGain.gain.linearRampToValueAtTime(0.18, c.currentTime + 0.4);
        return;
      }
    }

    if (bgPlaying) return;
    this.stopEndlessBackground();

    const c = getCtx();
    syncBusVolumes();
    bgPlaying = true;

    bgFilter = c.createBiquadFilter();
    bgFilter.type = 'lowpass';
    bgFilter.frequency.value = 2100;
    bgFilter.Q.value = 0.7;

    bgGain = c.createGain();
    bgGain.gain.value = 0.18;
    bgFilter.connect(bgGain);
    bgGain.connect(musicBusGain);

    const bpm = 114;
    const beat = 60 / bpm;

    // Warm cheerful farm marimba/pluck bars (C Major / F Major / G / Am)
    const melodies = [
      [
        523, 0, 659, 784, 659, 0, 523, 0,
        392, 523, 659, 0, 587, 523, 392, 0,
        440, 523, 659, 784, 698, 659, 523, 0,
        587, 659, 784, 659, 523, 0, 0, 0,
      ],
      [
        659, 0, 784, 880, 784, 0, 659, 0,
        587, 659, 698, 0, 659, 587, 523, 0,
        440, 523, 659, 0, 698, 659, 523, 0,
        587, 523, 494, 587, 523, 0, 0, 0,
      ],
      [
        523, 659, 784, 0, 880, 784, 659, 0,
        587, 0, 698, 659, 587, 523, 440, 0,
        392, 523, 659, 784, 659, 587, 523, 0,
        659, 784, 880, 784, 523, 0, 0, 0,
      ],
    ];

    const bassline = [
      131, 0, 196, 0, 131, 0, 196, 0,
      196, 0, 247, 0, 196, 0, 147, 0,
      175, 0, 220, 0, 175, 0, 220, 0,
      196, 0, 147, 0, 131, 0, 0, 0,
    ];

    let nextLoopTime = c.currentTime + 0.05;
    let barIdx = 0;

    function scheduleLoop() {
      if (!bgPlaying || !getSettings().bgm) return;
      const cNow = getCtx();
      if (cNow.state === 'suspended') {
        nextLoopTime = cNow.currentTime + 0.08;
        bgLoopTimeoutId = setTimeout(scheduleLoop, 180);
        return;
      }

      // Snap scheduler forward after tab hide/sleep so queued notes never stack
      if (nextLoopTime < cNow.currentTime + 0.04) {
        nextLoopTime = cNow.currentTime + 0.06;
      }

      bgNodes = bgNodes.filter((n) => {
        try { return n.context.currentTime < n._stopTime; } catch { return false; }
      });

      const melody = melodies[barIdx % melodies.length];
      barIdx += 1;
      const loopDuration = beat * melody.length;

      melody.forEach((freq, i) => {
        if (freq > 0) {
          const t = nextLoopTime + i * beat;
          bgNodes.push(
            scheduleMusicVoice(cNow, bgFilter, {
              freq,
              startAt: t,
              dur: beat * 0.78,
              type: 'triangle',
              peak: 0.24,
              attack: 0.012,
            })
          );
        }
      });

      bassline.forEach((freq, i) => {
        if (freq > 0) {
          const t = nextLoopTime + i * beat;
          bgNodes.push(
            scheduleMusicVoice(cNow, bgFilter, {
              freq,
              startAt: t,
              dur: beat * 1.1,
              type: 'sine',
              peak: 0.3,
              attack: 0.016,
            })
          );
        }
      });

      nextLoopTime += loopDuration;
      const waitMs = Math.max(400, (nextLoopTime - cNow.currentTime - 0.35) * 1000);
      bgLoopTimeoutId = setTimeout(scheduleLoop, waitMs);
    }

    scheduleLoop();
  },

  fadeInBackground() {
    clearTransitionTimers();
    const myToken = transitionToken;
    this.fadeOutBackground();
    this.stopEndlessBackground();

    transitionTimeoutId = setTimeout(() => {
      transitionTimeoutId = null;
      if (myToken !== transitionToken) return;
      this.stopBackground();
      if (!getSettings().bgm) return;
      this.startBackground(false);
      if (bgGain) {
        const c = getCtx();
        bgGain.gain.cancelScheduledValues(c.currentTime);
        bgGain.gain.setValueAtTime(0.001, c.currentTime);
        bgGain.gain.linearRampToValueAtTime(0.18, c.currentTime + 0.45);
      }
      transitionDoneTimeoutId = setTimeout(() => {
        transitionDoneTimeoutId = null;
      }, 450);
    }, 320);
  },

  fadeOutBackground() {
    if (bgGain && bgPlaying) {
      if (fadeOutTimerId) clearTimeout(fadeOutTimerId);
      const c = getCtx();
      bgGain.gain.cancelScheduledValues(c.currentTime);
      bgGain.gain.setValueAtTime(Math.max(0.001, bgGain.gain.value), c.currentTime);
      bgGain.gain.linearRampToValueAtTime(0.001, c.currentTime + 0.3);
      fadeOutTimerId = setTimeout(() => {
        fadeOutTimerId = null;
        this.stopBackground();
      }, 310);
    } else {
      this.stopBackground();
    }
  },

  stopBackground() {
    bgPlaying = false;
    if (fadeOutTimerId) {
      clearTimeout(fadeOutTimerId);
      fadeOutTimerId = null;
    }
    if (bgLoopTimeoutId) {
      clearTimeout(bgLoopTimeoutId);
      bgLoopTimeoutId = null;
    }

    if (bgGain) {
      const c = getCtx();
      bgGain.gain.cancelScheduledValues(c.currentTime);
      bgGain.gain.setValueAtTime(Math.max(0.001, bgGain.gain.value), c.currentTime);
      bgGain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.1);
    }

    const oldNodes = bgNodes;
    bgNodes = [];
    setTimeout(() => {
      oldNodes.forEach((n) => {
        try { n.stop(); } catch { /* already stopped */ }
      });
    }, 150);
    bgGain = null;
    bgFilter = null;
  },

  gameOver() {
    clearTransitionTimers();
    this.fadeOutBackground();
    this.stopEndlessBackground();
    this.mineExplosion();
  },

  obstacleScramble() {
    playFreqSeq([698, 554, 415, 622, 494, 370], 0.065, 'triangle', 0.15, 2200);
  },

  fakeMinePop() {
    playTone(320, 0.05, 'sine', 0.18);
    playTone(250, 0.06, 'sine', 0.14, 0.045);
    this.mineExplosion();
  },

  purchase() {
    playFreqSeq([523, 659, 784], 0.075, 'sine', 0.22);
  },

  skillUnlock() {
    playFreqSeq([440, 554, 659, 880], 0.075, 'triangle', 0.19, 3600);
  },

  featherEarned() {
    playTone(880, 0.12, 'sine', 0.16, 0);
    playTone(1175, 0.16, 'sine', 0.17, 0.09);
  },

  eggHatch() {
    if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
    const c = getCtx();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.12), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.5);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    const gNoise = c.createGain();
    gNoise.gain.setValueAtTime(0.18, c.currentTime);
    gNoise.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12);
    src.connect(bp);
    bp.connect(gNoise);
    gNoise.connect(sfxBusGain);
    src.start();

    playTone(392, 0.22, 'sine', 0.18, 0.02, { endFreq: 784 });
  },

  safeFloor() {
    playFreqSeq([659, 784, 988], 0.11, 'triangle', 0.16, 3200);
  },

  startEndlessBackground(force = false) {
    if (force) clearTransitionTimers();
    if (!getSettings().bgm) {
      this.stopEndlessBackground();
      return;
    }

    if (endlessFadeOutTimerId) {
      clearTimeout(endlessFadeOutTimerId);
      endlessFadeOutTimerId = null;
      if (bgEndlessGain && bgEndlessPlaying) {
        const c = getCtx();
        bgEndlessGain.gain.cancelScheduledValues(c.currentTime);
        bgEndlessGain.gain.setValueAtTime(Math.max(0.001, bgEndlessGain.gain.value), c.currentTime);
        bgEndlessGain.gain.linearRampToValueAtTime(0.18, c.currentTime + 0.4);
        return;
      }
    }

    if (bgEndlessPlaying) return;
    this.stopBackground();

    const c = getCtx();
    syncBusVolumes();
    bgEndlessPlaying = true;

    bgEndlessFilter = c.createBiquadFilter();
    bgEndlessFilter.type = 'lowpass';
    bgEndlessFilter.frequency.value = 2600;
    bgEndlessFilter.Q.value = 0.8;

    bgEndlessGain = c.createGain();
    bgEndlessGain.gain.value = 0.18;
    bgEndlessFilter.connect(bgEndlessGain);
    bgEndlessGain.connect(musicBusGain);

    const bpm = 136;
    const beat = 60 / bpm;

    const melody = [659, 0, 784, 880, 784, 0, 659, 523, 587, 0, 659, 784, 659, 0, 523, 0];
    const bassline = [165, 0, 165, 196, 220, 0, 196, 0, 147, 0, 147, 165, 196, 0, 131, 0];

    let nextLoopTime = c.currentTime + 0.05;

    function scheduleLoop() {
      if (!bgEndlessPlaying || !getSettings().bgm) return;
      const cNow = getCtx();
      if (cNow.state === 'suspended') {
        nextLoopTime = cNow.currentTime + 0.08;
        bgEndlessLoopTimeoutId = setTimeout(scheduleLoop, 180);
        return;
      }

      if (nextLoopTime < cNow.currentTime + 0.04) {
        nextLoopTime = cNow.currentTime + 0.06;
      }

      bgEndlessNodes = bgEndlessNodes.filter((n) => {
        try { return n.context.currentTime < n._stopTime; } catch { return false; }
      });

      const loopDuration = beat * melody.length;

      melody.forEach((freq, i) => {
        if (freq > 0) {
          const t = nextLoopTime + i * beat;
          bgEndlessNodes.push(
            scheduleMusicVoice(cNow, bgEndlessFilter, {
              freq,
              startAt: t,
              dur: beat * 0.72,
              type: 'triangle',
              peak: 0.24,
              attack: 0.01,
            })
          );
        }
      });

      bassline.forEach((freq, i) => {
        if (freq > 0) {
          const t = nextLoopTime + i * beat;
          bgEndlessNodes.push(
            scheduleMusicVoice(cNow, bgEndlessFilter, {
              freq,
              startAt: t,
              dur: beat * 0.9,
              type: 'sine',
              peak: 0.32,
              attack: 0.012,
            })
          );
        }
      });

      // Subtle highpassed shaker pulse on off-beats only
      for (let i = 1; i < melody.length; i += 2) {
        const buf = cNow.createBuffer(1, Math.floor(cNow.sampleRate * 0.018), cNow.sampleRate);
        const data = buf.getChannelData(0);
        for (let j = 0; j < data.length; j += 1) {
          data[j] = (Math.random() * 2 - 1) * (1 - j / data.length);
        }
        const src = cNow.createBufferSource();
        src.buffer = buf;
        const hp = cNow.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5000;
        const gNoise = cNow.createGain();
        const t = nextLoopTime + i * beat;
        gNoise.gain.setValueAtTime(0.03, t);
        gNoise.gain.exponentialRampToValueAtTime(0.001, t + 0.018);
        src.connect(hp);
        hp.connect(gNoise);
        gNoise.connect(bgEndlessGain);
        src.start(t);
        const stopT = t + 0.03;
        src.stop(stopT);
        src._stopTime = stopT;
        bgEndlessNodes.push(src);
      }

      nextLoopTime += loopDuration;
      const waitMs = Math.max(350, (nextLoopTime - cNow.currentTime - 0.35) * 1000);
      bgEndlessLoopTimeoutId = setTimeout(scheduleLoop, waitMs);
    }

    scheduleLoop();
  },

  stopEndlessBackground() {
    bgEndlessPlaying = false;
    if (endlessFadeOutTimerId) {
      clearTimeout(endlessFadeOutTimerId);
      endlessFadeOutTimerId = null;
    }
    if (bgEndlessLoopTimeoutId) {
      clearTimeout(bgEndlessLoopTimeoutId);
      bgEndlessLoopTimeoutId = null;
    }

    if (bgEndlessGain) {
      const c = getCtx();
      bgEndlessGain.gain.cancelScheduledValues(c.currentTime);
      bgEndlessGain.gain.setValueAtTime(Math.max(0.001, bgEndlessGain.gain.value), c.currentTime);
      bgEndlessGain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.25);
    }

    const oldNodes = bgEndlessNodes;
    bgEndlessNodes = [];
    setTimeout(() => {
      oldNodes.forEach((n) => {
        try { n.stop(); } catch { /* already stopped */ }
      });
    }, 300);
    bgEndlessGain = null;
    bgEndlessFilter = null;
  },
};
