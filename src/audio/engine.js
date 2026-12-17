// Web Audio API Sound Engine - No external files
import { settingsStore } from '../store/settingsStore';

let ctx = null;
let bgGain = null;
let bgNodes = [];
let bgPlaying = false;
let masterGain = null;
let currentMasterVolume = 0.7;

let bgEndlessGain = null;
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

const handleVisibilityChange = () => {
  // @ts-ignore - vendor prefixed hidden flags for older WebViews
  const isHidden = Boolean(document.hidden || document.msHidden || document.webkitHidden);
  if (isHidden) {
    if (ctx && masterGain) masterGain.gain.setValueAtTime(0, ctx.currentTime);
    if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
  } else {
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (ctx && masterGain) masterGain.gain.setTargetAtTime(currentMasterVolume, ctx.currentTime, 0.08);
  }
};

document.addEventListener('visibilitychange', handleVisibilityChange);
document.addEventListener('webkitvisibilitychange', handleVisibilityChange);
document.addEventListener('mozvisibilitychange', handleVisibilityChange);
document.addEventListener('msvisibilitychange', handleVisibilityChange);

window.addEventListener('blur', () => {
  if (ctx && masterGain) masterGain.gain.setValueAtTime(0, ctx.currentTime);
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
});
window.addEventListener('focus', () => {
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (ctx && masterGain) masterGain.gain.setTargetAtTime(currentMasterVolume, ctx.currentTime, 0.08);
});
window.addEventListener('pagehide', () => {
  if (ctx && masterGain) masterGain.gain.setValueAtTime(0, ctx.currentTime);
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
});
window.addEventListener('pageshow', () => {
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  if (ctx && masterGain) masterGain.gain.setTargetAtTime(currentMasterVolume, ctx.currentTime, 0.08);
});

function getCtx() {
  if (!ctx) {
    // @ts-ignore - Safari/WebView fallback
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    masterGain = ctx.createGain();
    masterGain.gain.value = currentMasterVolume;
    masterGain.connect(ctx.destination);

    const resumeAudio = () => {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    };
    document.addEventListener('pointerdown', resumeAudio, { passive: true });
    document.addEventListener('touchstart', resumeAudio, { passive: true });
    document.addEventListener('click', resumeAudio, { passive: true });
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function getSettings() {
  return settingsStore.getSettings();
}

function playTone(freq, duration, type = 'sine', gainVal = 0.3, delay = 0) {
  if (!getSettings().sfx) return null;
  const c = getCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.connect(g);
  g.connect(masterGain);
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + delay);
  g.gain.setValueAtTime(Math.max(0.001, gainVal), c.currentTime + delay);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + delay + duration);
  osc.start(c.currentTime + delay);
  osc.stop(c.currentTime + delay + duration);
  return osc;
}

function playFreqSeq(freqs, noteDuration, type = 'square', gainVal = 0.2) {
  if (!getSettings().sfx) return;
  freqs.forEach((freq, i) => {
    if (freq > 0) playTone(freq, noteDuration, type, gainVal, i * noteDuration);
  });
}

export const audio = {
  init() {
    getCtx();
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
    currentMasterVolume = Math.max(0, Math.min(1, Number(val) || 0));
    const c = getCtx();
    if (masterGain) {
      masterGain.gain.setTargetAtTime(currentMasterVolume, c.currentTime, 0.05);
    }
  },

  safeTap() {
    playTone(1200, 0.05, 'sine', 0.15);
    playTone(1800, 0.03, 'sine', 0.1, 0.02);
  },

  mineExplosion() {
    const c = getCtx();
    if (!getSettings().sfx) return;
    this.cancelTransientSfx();

    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.5), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const g = c.createGain();
    g.gain.setValueAtTime(0.8, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5);
    src.connect(g);
    g.connect(masterGain);
    src.start();

    explosionTromboneId = setTimeout(() => {
      explosionTromboneId = null;
      playFreqSeq([440, 415, 392, 349], 0.2, 'sawtooth', 0.15);
    }, 400);
  },

  powerupCollect() {
    playFreqSeq([523, 659, 784, 1047], 0.08, 'sine', 0.2);
  },

  seedCollect() {
    playTone(987, 0.04, 'sine', 0.15);
    playTone(1319, 0.03, 'sine', 0.1, 0.03);
  },

  levelComplete() {
    const melody = [523, 659, 784, 1047, 784, 1047, 1175, 1319];
    melody.forEach((freq, i) => {
      playTone(freq, 0.15, 'sine', 0.25, i * 0.1);
    });
  },

  timerLow() {
    playTone(880, 0.05, 'square', 0.1);
  },

  thiefFox() {
    playFreqSeq([784, 698, 659, 587, 523], 0.1, 'sawtooth', 0.2);
  },

  windGust() {
    if (!getSettings().sfx) return;
    const c = getCtx();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.4), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.3 * Math.sin((i / data.length) * Math.PI);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800;
    src.connect(filter);
    filter.connect(masterGain);
    src.start();
  },

  peek() {
    playTone(900, 0.1, 'sine', 0.1);
    playTone(1400, 0.08, 'sine', 0.05, 0.05);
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
        bgGain.gain.linearRampToValueAtTime(0.12, c.currentTime + 0.5);
        return;
      }
    }

    if (bgPlaying) return;
    this.stopEndlessBackground();

    const c = getCtx();
    bgPlaying = true;
    bgGain = c.createGain();
    bgGain.gain.value = 0.12;
    bgGain.connect(masterGain);

    const bpm = 130;
    const beat = 60 / bpm;

    const melodies = [
      [
        523, 523, 659, 0, 784, 659, 523, 0,
        392, 392, 523, 0, 659, 523, 392, 0,
        523, 659, 784, 784, 698, 659, 523, 0,
        392, 523, 659, 784, 523, 0, 392, 0,
      ],
      [
        392, 523, 659, 784, 698, 659, 523, 0,
        440, 440, 523, 0, 659, 784, 659, 0,
        523, 659, 784, 784, 698, 659, 440, 0,
        392, 523, 659, 523, 392, 0, 330, 0,
      ],
      [
        587, 587, 698, 0, 784, 698, 587, 0,
        494, 494, 587, 0, 698, 587, 494, 0,
        587, 698, 784, 784, 740, 698, 587, 0,
        494, 587, 698, 784, 587, 0, 494, 0,
      ],
    ];

    const bassline = [
      131, 0, 131, 0, 165, 0, 165, 0,
      196, 0, 196, 0, 131, 0, 131, 0,
      131, 0, 131, 0, 165, 0, 165, 0,
      196, 0, 131, 0, 0, 0, 196, 0,
    ];

    let startTime = c.currentTime;

    function scheduleLoop() {
      if (!bgPlaying || !getSettings().bgm) return;
      const cNow = getCtx();
      if (cNow.state === 'suspended') {
        startTime = cNow.currentTime;
        bgLoopTimeoutId = setTimeout(scheduleLoop, 150);
        return;
      }

      bgNodes = bgNodes.filter((n) => {
        try { return n.context.currentTime < n._stopTime; } catch { return false; }
      });

      const melody = melodies[Math.floor(Math.random() * melodies.length)];
      const loopDuration = beat * melody.length;

      melody.forEach((freq, i) => {
        if (freq > 0) {
          const osc = cNow.createOscillator();
          const g = cNow.createGain();
          osc.connect(g);
          g.connect(bgGain);
          osc.type = 'square';
          osc.frequency.value = freq;
          const t = startTime + i * beat;
          g.gain.setValueAtTime(0.3, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.8);
          osc.start(t);
          const stopT = t + beat * 0.85;
          osc.stop(stopT);
          osc._stopTime = stopT;
          bgNodes.push(osc);
        }
      });

      bassline.forEach((freq, i) => {
        if (freq > 0) {
          const osc = cNow.createOscillator();
          const g = cNow.createGain();
          osc.connect(g);
          g.connect(bgGain);
          osc.type = 'triangle';
          osc.frequency.value = freq;
          const t = startTime + i * beat;
          g.gain.setValueAtTime(0.5, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.9);
          osc.start(t);
          const stopT = t + beat * 0.95;
          osc.stop(stopT);
          osc._stopTime = stopT;
          bgNodes.push(osc);
        }
      });

      startTime += loopDuration;
      bgLoopTimeoutId = setTimeout(scheduleLoop, Math.max(500, (loopDuration - 0.5) * 1000));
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
        bgGain.gain.linearRampToValueAtTime(0.12, c.currentTime + 0.5);
      }
      transitionDoneTimeoutId = setTimeout(() => {
        transitionDoneTimeoutId = null;
      }, 500);
    }, 350);
  },

  fadeOutBackground() {
    if (bgGain && bgPlaying) {
      if (fadeOutTimerId) clearTimeout(fadeOutTimerId);
      const c = getCtx();
      bgGain.gain.cancelScheduledValues(c.currentTime);
      bgGain.gain.setValueAtTime(Math.max(0.001, bgGain.gain.value), c.currentTime);
      bgGain.gain.linearRampToValueAtTime(0.001, c.currentTime + 0.35);
      fadeOutTimerId = setTimeout(() => {
        fadeOutTimerId = null;
        this.stopBackground();
      }, 350);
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
  },

  gameOver() {
    clearTransitionTimers();
    this.fadeOutBackground();
    this.stopEndlessBackground();
    this.mineExplosion();
  },

  obstacleScramble() {
    playFreqSeq([800, 600, 400, 700, 500, 300], 0.07, 'sawtooth', 0.15);
  },

  fakeMinePop() {
    playTone(300, 0.05, 'sine', 0.2);
    playTone(250, 0.05, 'sine', 0.15, 0.05);
    this.mineExplosion();
  },

  purchase() {
    playFreqSeq([523, 784], 0.1, 'sine', 0.25);
  },

  skillUnlock() {
    playFreqSeq([392, 523, 659, 784], 0.08, 'sine', 0.2);
  },

  featherEarned() {
    playTone(1047, 0.15, 'sine', 0.15);
    playTone(1319, 0.1, 'sine', 0.15, 0.15);
  },

  eggHatch() {
    if (!getSettings().sfx) return;
    const c = getCtx();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * 0.15), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2);
    }
    const src = c.createBufferSource();
    src.buffer = buf;
    const gNoise = c.createGain();
    gNoise.gain.setValueAtTime(0.2, c.currentTime);
    gNoise.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.15);
    src.connect(gNoise);
    gNoise.connect(masterGain);
    src.start();

    const osc = c.createOscillator();
    const gOsc = c.createGain();
    osc.connect(gOsc);
    gOsc.connect(masterGain);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, c.currentTime);
    osc.frequency.linearRampToValueAtTime(600, c.currentTime + 0.2);
    gOsc.gain.setValueAtTime(0.2, c.currentTime);
    gOsc.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.2);
    osc.start(c.currentTime);
    osc.stop(c.currentTime + 0.2);
  },

  safeFloor() {
    playFreqSeq([784, 659, 523], 0.15, 'triangle', 0.15);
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
        bgEndlessGain.gain.linearRampToValueAtTime(0.12, c.currentTime + 0.5);
        return;
      }
    }

    if (bgEndlessPlaying) return;
    this.stopBackground();

    const c = getCtx();
    bgEndlessPlaying = true;
    bgEndlessGain = c.createGain();
    bgEndlessGain.gain.value = 0.12;
    bgEndlessGain.connect(masterGain);

    const bpm = 155;
    const beat = 60 / bpm;

    const melody = [659, 659, 784, 0, 880, 784, 659, 0, 523, 523, 659, 0, 784, 659, 523, 0];
    const bassline = [165, 0, 165, 0, 196, 0, 196, 0, 131, 0, 131, 0, 165, 0, 165, 0];

    let startTime = c.currentTime;

    function scheduleLoop() {
      if (!bgEndlessPlaying || !getSettings().bgm) return;
      const cNow = getCtx();
      if (cNow.state === 'suspended') {
        startTime = cNow.currentTime;
        bgEndlessLoopTimeoutId = setTimeout(scheduleLoop, 150);
        return;
      }

      bgEndlessNodes = bgEndlessNodes.filter((n) => {
        try { return n.context.currentTime < n._stopTime; } catch { return false; }
      });

      const loopDuration = beat * melody.length;

      melody.forEach((freq, i) => {
        if (freq > 0) {
          const osc = cNow.createOscillator();
          const g = cNow.createGain();
          osc.connect(g);
          g.connect(bgEndlessGain);
          osc.type = 'square';
          osc.frequency.value = freq;
          const t = startTime + i * beat;
          g.gain.setValueAtTime(0.3, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.8);
          osc.start(t);
          const stopT = t + beat * 0.85;
          osc.stop(stopT);
          osc._stopTime = stopT;
          bgEndlessNodes.push(osc);
        }
      });

      bassline.forEach((freq, i) => {
        if (freq > 0) {
          const osc = cNow.createOscillator();
          const g = cNow.createGain();
          osc.connect(g);
          g.connect(bgEndlessGain);
          osc.type = 'triangle';
          osc.frequency.value = freq;
          const t = startTime + i * beat;
          g.gain.setValueAtTime(0.5, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + beat * 0.9);
          osc.start(t);
          const stopT = t + beat * 0.95;
          osc.stop(stopT);
          osc._stopTime = stopT;
          bgEndlessNodes.push(osc);
        }
      });

      for (let i = 0; i < melody.length; i++) {
        const buf = cNow.createBuffer(1, Math.floor(cNow.sampleRate * 0.02), cNow.sampleRate);
        const data = buf.getChannelData(0);
        for (let j = 0; j < data.length; j++) {
          data[j] = Math.random() * 2 - 1;
        }
        const src = cNow.createBufferSource();
        src.buffer = buf;
        const gNoise = cNow.createGain();
        src.connect(gNoise);
        gNoise.connect(bgEndlessGain);
        const t = startTime + i * beat;
        gNoise.gain.setValueAtTime(0.05, t);
        gNoise.gain.exponentialRampToValueAtTime(0.001, t + 0.02);
        src.start(t);
        const stopT = t + 0.05;
        src.stop(stopT);
        src._stopTime = stopT;
        bgEndlessNodes.push(src);
      }

      startTime += loopDuration;
      bgEndlessLoopTimeoutId = setTimeout(scheduleLoop, Math.max(400, (loopDuration - 0.5) * 1000));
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
  },
};
