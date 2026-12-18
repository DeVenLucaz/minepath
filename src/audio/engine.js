// Web Audio API Sound Engine - Multi-Track Procedural Arcade Soundtrack, Room Reverb & Tactile SFX
import { settingsStore } from '../store/settingsStore';

let ctx = null;
let masterGain = null;
let sfxBusGain = null;
let musicBusGain = null;
let reverbNode = null;
let musicWetGain = null;
let sfxWetGain = null;
let compressor = null;
let warmthFilter = null;
let sharedNoiseBuffer = null;

let bgGain = null;
let bgNodes = [];
let bgPlaying = false;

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
let currentMasterVolume = 0.88;

// Note frequency table (MIDI / concert pitch Hz)
const N = {
  G1: 49.0, A1: 55.0, B1: 61.74,
  C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, Fs2: 92.5, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392.0, Gs4: 415.3, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, Fs5: 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66, E6: 1318.51, G6: 1567.98,
};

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

function getNoiseBuffer(c) {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === c.sampleRate) {
    return sharedNoiseBuffer;
  }
  const len = Math.floor(c.sampleRate * 1.0);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuffer = buf;
  return buf;
}

function createRoomImpulse(c) {
  const duration = 0.48;
  const len = Math.floor(c.sampleRate * duration);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i += 1) {
      const decay = Math.pow(1 - i / len, 2.8);
      const raw = (Math.random() * 2 - 1) * decay;
      // Warm simple 1-pole LPF on room tail
      lp = lp * 0.72 + raw * 0.28;
      data[i] = lp;
    }
  }
  return buf;
}

function getCtx() {
  if (!ctx) {
    // @ts-ignore - Safari/WebView fallback
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();

    masterGain = ctx.createGain();
    masterGain.gain.value = currentMasterVolume;

    compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -15;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.14;

    warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.value = 10500;
    warmthFilter.Q.value = 0.5;

    sfxBusGain = ctx.createGain();
    sfxBusGain.gain.value = getSfxTargetVolume();

    musicBusGain = ctx.createGain();
    musicBusGain.gain.value = getBgmTargetVolume();

    sfxBusGain.connect(warmthFilter);
    musicBusGain.connect(warmthFilter);

    try {
      reverbNode = ctx.createConvolver();
      reverbNode.buffer = createRoomImpulse(ctx);
      musicWetGain = ctx.createGain();
      musicWetGain.gain.value = 0.24;
      sfxWetGain = ctx.createGain();
      sfxWetGain.gain.value = 0.18;
      musicBusGain.connect(musicWetGain);
      sfxBusGain.connect(sfxWetGain);
      musicWetGain.connect(reverbNode);
      sfxWetGain.connect(reverbNode);
      reverbNode.connect(warmthFilter);
    } catch {
      // Fallback gracefully to dry mix if ConvolverNode unavailable
    }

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

// Smooth ADSR note helper
function playTone(
  freq,
  duration,
  type = 'triangle',
  gainVal = 0.22,
  delay = 0,
  { endFreq = null, attack = 0.008, lpFreq = null, detune = 0 } = {}
) {
  if (!getSettings().sfx || getSfxTargetVolume() <= 0) return null;
  const c = getCtx();
  const startAt = c.currentTime + delay;
  const endAt = startAt + Math.max(0.025, duration);

  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startAt);
  if (detune) osc.detune.setValueAtTime(detune, startAt);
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
  osc.stop(endAt + 0.015);
  return osc;
}

// Rich layered instrument builders for BGM
function playMarimbaNote(cNow, bus, nodes, { freq, startAt, dur, peak = 0.2 }) {
  // Fundamental triangle + gentle 2x harmonic sine overtone for woody mallet bloom
  const osc1 = cNow.createOscillator();
  const osc2 = cNow.createOscillator();
  const lp = cNow.createBiquadFilter();
  const g = cNow.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq * 1.015, startAt);
  osc1.frequency.exponentialRampToValueAtTime(freq, startAt + 0.016);
  osc2.frequency.setValueAtTime(freq * 2, startAt);

  const g2 = cNow.createGain();
  g2.gain.value = 0.22;

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(5200, freq * 5), startAt);
  lp.frequency.exponentialRampToValueAtTime(Math.max(800, freq * 2.2), startAt + dur);

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + 0.009);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  osc1.connect(lp);
  osc2.connect(g2);
  g2.connect(lp);
  lp.connect(g);
  g.connect(bus);

  const stopT = startAt + dur + 0.02;
  osc1.start(startAt);
  osc2.start(startAt);
  osc1.stop(stopT);
  osc2.stop(stopT);
  osc1._stopTime = stopT;
  osc2._stopTime = stopT;
  nodes.push(osc1, osc2);
}

function playSynthLead(cNow, bus, nodes, { freq, startAt, dur, peak = 0.18 }) {
  const osc1 = cNow.createOscillator();
  const osc2 = cNow.createOscillator();
  const lp = cNow.createBiquadFilter();
  const g = cNow.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startAt);
  osc2.frequency.setValueAtTime(freq, startAt);
  osc1.detune.value = -5;
  osc2.detune.value = 5;

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2800, startAt);
  lp.frequency.exponentialRampToValueAtTime(1400, startAt + dur);
  lp.Q.value = 1.4;

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  osc1.connect(lp);
  osc2.connect(lp);
  lp.connect(g);
  g.connect(bus);

  const stopT = startAt + dur + 0.02;
  osc1.start(startAt);
  osc2.start(startAt);
  osc1.stop(stopT);
  osc2.stop(stopT);
  osc1._stopTime = stopT;
  osc2._stopTime = stopT;
  nodes.push(osc1, osc2);
}

function playChordPad(cNow, bus, nodes, { freqs, startAt, dur, peak = 0.075 }) {
  const lp = cNow.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1650;
  const g = cNow.createGain();

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + Math.min(0.14, dur * 0.25));
  g.gain.setValueAtTime(peak * 0.85, startAt + dur * 0.72);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  lp.connect(g);
  g.connect(bus);
  const stopT = startAt + dur + 0.03;

  freqs.forEach((f, idx) => {
    const osc = cNow.createOscillator();
    osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f, startAt);
    osc.detune.value = idx % 2 === 0 ? -4 : 4;
    osc.connect(lp);
    osc.start(startAt);
    osc.stop(stopT);
    osc._stopTime = stopT;
    nodes.push(osc);
  });
}

function playPluckArp(cNow, bus, nodes, { freq, startAt, dur, peak = 0.095 }) {
  const osc = cNow.createOscillator();
  const chime = cNow.createOscillator();
  const g = cNow.createGain();
  const gChime = cNow.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startAt);
  chime.type = 'sine';
  chime.frequency.setValueAtTime(freq * 2, startAt);
  gChime.gain.value = 0.18;

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  osc.connect(g);
  chime.connect(gChime);
  gChime.connect(g);
  g.connect(bus);

  const stopT = startAt + dur + 0.02;
  osc.start(startAt);
  chime.start(startAt);
  osc.stop(stopT);
  chime.stop(stopT);
  osc._stopTime = stopT;
  chime._stopTime = stopT;
  nodes.push(osc, chime);
}

function playBassNote(cNow, bus, nodes, { freq, startAt, dur, peak = 0.24 }) {
  const sub = cNow.createOscillator();
  const mid = cNow.createOscillator();
  const lp = cNow.createBiquadFilter();
  const g = cNow.createGain();

  sub.type = 'sine';
  sub.frequency.setValueAtTime(freq, startAt);
  mid.type = 'triangle';
  mid.frequency.setValueAtTime(freq * 2, startAt);

  const gMid = cNow.createGain();
  gMid.gain.value = 0.35;

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(620, startAt);
  lp.frequency.exponentialRampToValueAtTime(280, startAt + dur);

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

  sub.connect(g);
  mid.connect(gMid);
  gMid.connect(lp);
  lp.connect(g);
  g.connect(bus);

  const stopT = startAt + dur + 0.02;
  sub.start(startAt);
  mid.start(startAt);
  sub.stop(stopT);
  mid.stop(stopT);
  sub._stopTime = stopT;
  mid._stopTime = stopT;
  nodes.push(sub, mid);
}

function playKick(cNow, bus, nodes, startAt, peak = 0.32) {
  const osc = cNow.createOscillator();
  const g = cNow.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(135, startAt);
  osc.frequency.exponentialRampToValueAtTime(44, startAt + 0.09);

  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.14);

  osc.connect(g);
  g.connect(bus);
  const stopT = startAt + 0.15;
  osc.start(startAt);
  osc.stop(stopT);
  osc._stopTime = stopT;
  nodes.push(osc);
}

function playSnare(cNow, bus, nodes, startAt, peak = 0.13) {
  // Crisp rim/snare body + shaped noise snap
  const body = cNow.createOscillator();
  const gBody = cNow.createGain();
  body.type = 'triangle';
  body.frequency.setValueAtTime(210, startAt);
  body.frequency.exponentialRampToValueAtTime(115, startAt + 0.05);
  gBody.gain.setValueAtTime(0.0001, startAt);
  gBody.gain.linearRampToValueAtTime(peak * 0.75, startAt + 0.003);
  gBody.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.08);
  body.connect(gBody);
  gBody.connect(bus);
  body.start(startAt);
  body.stop(startAt + 0.09);
  body._stopTime = startAt + 0.09;

  const src = cNow.createBufferSource();
  src.buffer = getNoiseBuffer(cNow);
  const bp = cNow.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2400;
  bp.Q.value = 0.9;
  const gNoise = cNow.createGain();
  gNoise.gain.setValueAtTime(0.0001, startAt);
  gNoise.gain.linearRampToValueAtTime(peak * 0.9, startAt + 0.003);
  gNoise.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.11);
  src.connect(bp);
  bp.connect(gNoise);
  gNoise.connect(bus);
  src.start(startAt);
  src.stop(startAt + 0.12);
  src._stopTime = startAt + 0.12;
  nodes.push(body, src);
}

function playHat(cNow, bus, nodes, startAt, peak = 0.045, open = false) {
  const src = cNow.createBufferSource();
  src.buffer = getNoiseBuffer(cNow);
  const hp = cNow.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 6200;
  const g = cNow.createGain();
  const dur = open ? 0.085 : 0.032;
  g.gain.setValueAtTime(0.0001, startAt);
  g.gain.linearRampToValueAtTime(peak, startAt + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
  src.connect(hp);
  hp.connect(g);
  g.connect(bus);
  src.start(startAt);
  src.stop(startAt + dur + 0.01);
  src._stopTime = startAt + dur + 0.01;
  nodes.push(src);
}

// ─── CAMPAIGN / SANCTUARY 4-SECTION ARRANGEMENT (64 EIGHTH-NOTE STEPS) ──────
const CAMPAIGN_BARS = [
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.C4, N.E4, N.G4, N.B4] },
      { step: 8, dur: 8, freqs: [N.G3, N.B3, N.D4, N.E4] },
    ],
    melody: [N.E5, 0, N.G5, 0, N.A5, N.G5, N.E5, 0, N.D5, N.E5, N.G5, 0, N.B5, N.A5, N.G5, 0],
    arp: [N.C5, N.E5, N.G5, N.E5, N.B4, N.G5, N.E5, N.G5, N.B4, N.D5, N.G5, N.D5, N.E5, N.G5, N.B5, N.G5],
    bass: [N.C3, 0, 0, N.C3, N.C2, 0, N.C3, 0, N.G2, 0, 0, N.G2, N.G1, 0, N.B2, 0],
  },
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.A3, N.C4, N.E4, N.G4] },
      { step: 8, dur: 8, freqs: [N.F3, N.A3, N.C4, N.E4] },
    ],
    melody: [N.E5, N.G5, N.A5, 0, N.C6, N.B5, N.A5, 0, N.A5, 0, N.F5, N.G5, N.A5, N.G5, N.E5, 0],
    arp: [N.A4, N.C5, N.E5, N.G5, N.E5, N.C5, N.A4, N.C5, N.F4, N.A4, N.C5, N.E5, N.C5, N.A4, N.F4, N.A4],
    bass: [N.A2, 0, 0, N.A2, N.A1, 0, N.A2, 0, N.F2, 0, 0, N.F2, N.F1, 0, N.A2, 0],
  },
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.D4, N.F4, N.A4, N.C5] },
      { step: 8, dur: 8, freqs: [N.G3, N.C4, N.D4, N.G4] },
    ],
    melody: [N.F5, 0, N.A5, 0, N.C6, N.A5, N.F5, N.E5, N.D5, N.E5, N.G5, N.A5, N.G5, 0, N.D5, 0],
    arp: [N.D5, N.F5, N.A5, N.C6, N.A5, N.F5, N.D5, N.F5, N.G4, N.C5, N.D5, N.G5, N.B5, N.G5, N.D5, N.B4],
    bass: [N.D2, 0, 0, N.D3, N.D2, 0, N.F2, 0, N.G2, 0, 0, N.G2, N.A2, 0, N.B2, 0],
  },
  {
    chords: [
      { step: 0, dur: 6, freqs: [N.F3, N.A3, N.C4, N.E4] },
      { step: 6, dur: 6, freqs: [N.G3, N.B3, N.D4, N.F4] },
      { step: 12, dur: 4, freqs: [N.C4, N.E4, N.G4, N.C5] },
    ],
    melody: [N.A5, N.G5, N.F5, N.E5, N.D5, 0, N.G5, N.A5, N.B5, N.D6, N.C6, 0, N.E6, 0, N.C6, 0],
    arp: [N.F5, N.C5, N.A4, N.C5, N.G4, N.B4, N.D5, N.F5, N.G5, N.D5, N.B4, N.G4, N.C5, N.E5, N.G5, N.C6],
    bass: [N.F2, 0, N.F2, 0, N.G2, 0, N.G2, 0, N.G1, 0, N.B2, N.G2, N.C3, 0, N.G2, 0],
  },
];

// ─── ENDLESS ARCADE 4-BAR DRIVING ARRANGEMENT (64 SIXTEENTH-LIKE STEPS) ─────
const ENDLESS_BARS = [
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.E4, N.G4, N.B4, N.D5] },
      { step: 8, dur: 8, freqs: [N.C4, N.E4, N.G4, N.B4] },
    ],
    melody: [N.B5, 0, N.E6, 0, N.D6, N.B5, N.G5, 0, N.C6, 0, N.G5, N.A5, N.B5, N.G5, N.E5, 0],
    arp: [N.E5, N.G5, N.B5, N.E6, N.B5, N.G5, N.E5, N.B4, N.C5, N.E5, N.G5, N.B5, N.G5, N.E5, N.C5, N.G4],
    bass: [N.E2, N.E3, N.E2, N.E3, N.E2, N.E3, N.G2, N.E2, N.C2, N.C3, N.C2, N.C3, N.C2, N.C3, N.B2, N.C3],
  },
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.D4, N.Fs4, N.A4, N.C5] },
      { step: 8, dur: 8, freqs: [N.B3, N.D4, N.Fs4, N.A4] },
    ],
    melody: [N.A5, 0, N.D6, 0, N.C6, N.A5, N.Fs5, 0, N.B5, N.A5, N.G5, N.Fs5, N.E5, 0, N.B4, 0],
    arp: [N.D5, N.Fs5, N.A5, N.D6, N.A5, N.Fs5, N.D5, N.A4, N.B4, N.D5, N.Fs5, N.A5, N.Fs5, N.D5, N.B4, N.Fs4],
    bass: [N.D2, N.D3, N.D2, N.D3, N.D2, N.D3, N.Fs2, N.D2, N.B1, N.B2, N.B1, N.B2, N.B1, N.B2, N.A2, N.B2],
  },
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.C4, N.E4, N.G4, N.B4] },
      { step: 8, dur: 8, freqs: [N.D4, N.Fs4, N.A4, N.D5] },
    ],
    melody: [N.G5, N.A5, N.B5, 0, N.D6, N.C6, N.B5, 0, N.A5, N.B5, N.D6, 0, N.E6, N.D6, N.A5, 0],
    arp: [N.C5, N.E5, N.G5, N.C6, N.G5, N.E5, N.C5, N.G4, N.D5, N.Fs5, N.A5, N.D6, N.A5, N.Fs5, N.D5, N.A4],
    bass: [N.C2, N.C3, N.C2, N.C3, N.C2, N.C3, N.G2, N.C3, N.D2, N.D3, N.D2, N.D3, N.D2, N.D3, N.Fs2, N.A2],
  },
  {
    chords: [
      { step: 0, dur: 8, freqs: [N.E4, N.G4, N.B4, N.D5] },
      { step: 8, dur: 8, freqs: [N.B3, N.D4, N.Fs4, N.B4] },
    ],
    melody: [N.E6, 0, N.D6, N.B5, N.G5, N.A5, N.B5, 0, N.D6, N.B5, N.A5, N.Fs5, N.E5, 0, 0, 0],
    arp: [N.E5, N.B5, N.G5, N.E5, N.B5, N.G5, N.E5, N.B4, N.B4, N.Fs5, N.D5, N.B4, N.Fs5, N.D5, N.B4, N.D5],
    bass: [N.E2, N.E3, N.G2, N.E2, N.B2, N.G2, N.E2, N.G2, N.B1, N.B2, N.D2, N.Fs2, N.B2, N.Fs2, N.D2, N.B1],
  },
];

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
    currentMasterVolume = clamp01(val, 0.88);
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

  // Crisp wood-marimba pop + soft sub thump
  safeTap() {
    playTone(587, 0.065, 'triangle', 0.16, 0, { endFreq: 784, attack: 0.004, lpFreq: 3400 });
    playTone(1175, 0.04, 'sine', 0.075, 0.014, { attack: 0.003 });
    playTone(165, 0.045, 'sine', 0.11, 0, { endFreq: 110, attack: 0.003 });
  },

  // Layered explosion (sub drop + filtered noise rumble + comical muted-brass slide)
  mineExplosion() {
    const c = getCtx();
    if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
    this.cancelTransientSfx();

    playTone(145, 0.34, 'sine', 0.42, 0, { endFreq: 38, attack: 0.005 });
    playTone(95, 0.25, 'triangle', 0.22, 0.01, { endFreq: 48, lpFreq: 450 });

    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1400, c.currentTime);
    lp.frequency.exponentialRampToValueAtTime(160, c.currentTime + 0.46);
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, c.currentTime);
    g.gain.linearRampToValueAtTime(0.45, c.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.48);
    src.connect(lp);
    lp.connect(g);
    g.connect(sfxBusGain);
    src.start(c.currentTime);
    src.stop(c.currentTime + 0.5);

    explosionTromboneId = setTimeout(() => {
      explosionTromboneId = null;
      [349, 330, 311, 262].forEach((f, idx) => {
        const dur = idx === 3 ? 0.36 : 0.16;
        playTone(f, dur, 'sawtooth', 0.12, idx * 0.16, {
          endFreq: idx === 3 ? 233 : f * 0.985,
          lpFreq: 1150,
          attack: 0.012,
        });
        playTone(f * 0.5, dur, 'triangle', 0.11, idx * 0.16, { lpFreq: 750 });
      });
    }, 340);
  },

  // Major 9th powerup chord swell
  powerupCollect() {
    [N.C5, N.E5, N.G5, N.B5, N.D6].forEach((f, idx) => {
      playTone(f, 0.18, 'sine', 0.16, idx * 0.052, { attack: 0.006 });
      playTone(f * 0.5, 0.18, 'triangle', 0.07, idx * 0.052, { lpFreq: 2400 });
    });
  },

  // Sparkling crystal bell pickup
  seedCollect() {
    playTone(N.G5, 0.075, 'sine', 0.14, 0, { endFreq: N.B5, attack: 0.004 });
    playTone(N.D6, 0.095, 'sine', 0.13, 0.032, { attack: 0.004 });
    playTone(N.G6, 0.08, 'sine', 0.06, 0.052, { attack: 0.004 });
  },

  // Celebratory chorded victory fanfare
  levelComplete() {
    const melody = [
      { f: N.C5, t: 0, d: 0.14 },
      { f: N.E5, t: 0.09, d: 0.14 },
      { f: N.G5, t: 0.18, d: 0.14 },
      { f: N.C6, t: 0.27, d: 0.22 },
      { f: N.A5, t: 0.39, d: 0.12 },
      { f: N.C6, t: 0.49, d: 0.14 },
      { f: N.E6, t: 0.61, d: 0.42 },
    ];
    melody.forEach((m) => {
      playTone(m.f, m.d, 'triangle', 0.2, m.t, { lpFreq: 4800, attack: 0.008 });
      playTone(m.f, m.d, 'sine', 0.14, m.t, { detune: 5, attack: 0.008 });
    });
    // Warm C major pad chord under fanfare
    [N.C4, N.E4, N.G4].forEach((cf) => {
      playTone(cf, 0.45, 'sine', 0.09, 0, { attack: 0.02 });
    });
    [N.C4, N.G4, N.C5].forEach((cf) => {
      playTone(cf, 0.55, 'triangle', 0.085, 0.58, { lpFreq: 2400, attack: 0.015 });
    });
  },

  // Crisp wooden clock tock
  timerLow() {
    playTone(784, 0.045, 'triangle', 0.12, 0, { endFreq: 720, lpFreq: 2600 });
    playTone(587, 0.04, 'sine', 0.075, 0.06, { lpFreq: 2000 });
  },

  thiefFox() {
    [N.G5, N.Fs5, N.E5, N.D5, N.B4].forEach((f, i) => {
      playTone(f, 0.09, 'sawtooth', 0.1, i * 0.07, { lpFreq: 1900 });
      playTone(f * 0.5, 0.09, 'triangle', 0.09, i * 0.07);
    });
  },

  windGust() {
    if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
    const c = getCtx();
    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480, c.currentTime);
    filter.frequency.linearRampToValueAtTime(1150, c.currentTime + 0.25);
    filter.frequency.linearRampToValueAtTime(380, c.currentTime + 0.55);
    filter.Q.value = 1.8;
    const g = c.createGain();
    g.gain.setValueAtTime(0.001, c.currentTime);
    g.gain.linearRampToValueAtTime(0.24, c.currentTime + 0.15);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.55);
    src.connect(filter);
    filter.connect(g);
    g.connect(sfxBusGain);
    src.start(c.currentTime);
    src.stop(c.currentTime + 0.56);
  },

  peek() {
    playTone(698, 0.09, 'sine', 0.12, 0, { endFreq: 1047 });
    playTone(1047, 0.07, 'triangle', 0.06, 0.04, { lpFreq: 3200 });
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
        bgGain.gain.linearRampToValueAtTime(0.24, c.currentTime + 0.4);
        return;
      }
    }

    if (bgPlaying) return;
    this.stopEndlessBackground();

    const c = getCtx();
    syncBusVolumes();
    bgPlaying = true;
    bgGain = c.createGain();
    bgGain.gain.value = 0.24;
    bgGain.connect(musicBusGain);

    const bpm = 116;
    const eighth = 60 / bpm / 2; // ~0.2586s per step (16 steps/bar = ~4.14s per bar)
    let nextBarTime = c.currentTime + 0.06;
    let barIndex = 0;

    function scheduleBar() {
      if (!bgPlaying || !getSettings().bgm || !bgGain) return;
      const cNow = getCtx();
      if (cNow.state === 'suspended') {
        nextBarTime = cNow.currentTime + 0.08;
        bgLoopTimeoutId = setTimeout(scheduleBar, 200);
        return;
      }
      if (nextBarTime < cNow.currentTime + 0.04) {
        nextBarTime = cNow.currentTime + 0.06;
      }

      bgNodes = bgNodes.filter((n) => {
        try { return n.context.currentTime < n._stopTime; } catch { return false; }
      });

      const cycleIdx = Math.floor(barIndex / CAMPAIGN_BARS.length);
      const bar = CAMPAIGN_BARS[barIndex % CAMPAIGN_BARS.length];
      barIndex += 1;
      const barDur = eighth * 16;

      // 1. Warm harmonic chord pads
      bar.chords.forEach((ch) => {
        playChordPad(cNow, bgGain, bgNodes, {
          freqs: ch.freqs,
          startAt: nextBarTime + ch.step * eighth,
          dur: ch.dur * eighth * 0.96,
          peak: 0.08,
        });
      });

      // 2. Sparkling arpeggio shimmer (sweeps softly on bar 2+ or chorus cycles)
      if (cycleIdx > 0 || barIndex > 1) {
        bar.arp.forEach((freq, step) => {
          if (freq > 0) {
            playPluckArp(cNow, bgGain, bgNodes, {
              freq,
              startAt: nextBarTime + step * eighth,
              dur: eighth * 0.85,
              peak: cycleIdx % 2 === 1 ? 0.09 : 0.065,
            });
          }
        });
      }

      // 3. Expressive marimba lead melody
      bar.melody.forEach((freq, step) => {
        if (freq > 0) {
          playMarimbaNote(cNow, bgGain, bgNodes, {
            freq,
            startAt: nextBarTime + step * eighth,
            dur: eighth * 1.45,
            peak: 0.21,
          });
        }
      });

      // 4. Syncopated bass groove
      bar.bass.forEach((freq, step) => {
        if (freq > 0) {
          playBassNote(cNow, bgGain, bgNodes, {
            freq,
            startAt: nextBarTime + step * eighth,
            dur: eighth * 1.25,
            peak: 0.26,
          });
        }
      });

      // 5. Crisp drum pocket (Kick, Snare backbeat, swinging Hi-Hats)
      for (let step = 0; step < 16; step += 1) {
        const t = nextBarTime + step * eighth;
        if (step === 0 || step === 6 || step === 8) {
          playKick(cNow, bgGain, bgNodes, t, step === 0 ? 0.28 : 0.22);
        }
        if (step === 4 || step === 12 || (barIndex % 4 === 0 && step === 15)) {
          playSnare(cNow, bgGain, bgNodes, t, step === 15 ? 0.09 : 0.12);
        }
        if (step % 2 === 1) {
          playHat(cNow, bgGain, bgNodes, t, 0.042, step === 11);
        } else if (step % 4 === 2) {
          playHat(cNow, bgGain, bgNodes, t, 0.024, false);
        }
      }

      nextBarTime += barDur;
      const waitMs = Math.max(450, (nextBarTime - cNow.currentTime - 0.45) * 1000);
      bgLoopTimeoutId = setTimeout(scheduleBar, waitMs);
    }

    scheduleBar();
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
        bgGain.gain.linearRampToValueAtTime(0.24, c.currentTime + 0.45);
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
  },

  gameOver() {
    clearTransitionTimers();
    this.fadeOutBackground();
    this.stopEndlessBackground();
    this.mineExplosion();
  },

  obstacleScramble() {
    [698, 554, 415, 622, 494, 370].forEach((f, i) => {
      playTone(f, 0.065, 'triangle', 0.15, i * 0.06, { lpFreq: 2400 });
    });
  },

  fakeMinePop() {
    playTone(340, 0.05, 'sine', 0.18);
    playTone(250, 0.06, 'sine', 0.14, 0.045);
    this.mineExplosion();
  },

  purchase() {
    [N.C5, N.E5, N.G5, N.C6].forEach((f, i) => {
      playTone(f, 0.16, 'sine', 0.19, i * 0.055);
    });
    playTone(N.C4, 0.25, 'triangle', 0.09, 0.1, { lpFreq: 2400 });
  },

  skillUnlock() {
    [N.A4, N.C5, N.E5, N.A5, N.C6].forEach((f, i) => {
      playTone(f, 0.18, 'triangle', 0.17, i * 0.055, { lpFreq: 4000 });
    });
  },

  featherEarned() {
    [N.G5, N.B5, N.D6, N.G6].forEach((f, i) => {
      playTone(f, 0.18, 'sine', 0.14, i * 0.06);
    });
  },

  eggHatch() {
    if (!getSettings().sfx || getSfxTargetVolume() <= 0) return;
    const c = getCtx();
    const src = c.createBufferSource();
    src.buffer = getNoiseBuffer(c);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1900;
    const gNoise = c.createGain();
    gNoise.gain.setValueAtTime(0.18, c.currentTime);
    gNoise.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.12);
    src.connect(bp);
    bp.connect(gNoise);
    gNoise.connect(sfxBusGain);
    src.start(c.currentTime);
    src.stop(c.currentTime + 0.13);

    [N.G4, N.B4, N.D5, N.G5, N.B5].forEach((f, i) => {
      playTone(f, 0.18, 'sine', 0.14, 0.03 + i * 0.045);
    });
  },

  safeFloor() {
    [N.E5, N.G5, N.B5, N.E6].forEach((f, i) => {
      playTone(f, 0.15, 'triangle', 0.15, i * 0.065, { lpFreq: 3600 });
    });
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
        bgEndlessGain.gain.linearRampToValueAtTime(0.24, c.currentTime + 0.4);
        return;
      }
    }

    if (bgEndlessPlaying) return;
    this.stopBackground();

    const c = getCtx();
    syncBusVolumes();
    bgEndlessPlaying = true;
    bgEndlessGain = c.createGain();
    bgEndlessGain.gain.value = 0.24;
    bgEndlessGain.connect(musicBusGain);

    const bpm = 138;
    const eighth = 60 / bpm / 2;
    let nextBarTime = c.currentTime + 0.06;
    let barIndex = 0;

    function scheduleBar() {
      if (!bgEndlessPlaying || !getSettings().bgm || !bgEndlessGain) return;
      const cNow = getCtx();
      if (cNow.state === 'suspended') {
        nextBarTime = cNow.currentTime + 0.08;
        bgEndlessLoopTimeoutId = setTimeout(scheduleBar, 200);
        return;
      }
      if (nextBarTime < cNow.currentTime + 0.04) {
        nextBarTime = cNow.currentTime + 0.06;
      }

      bgEndlessNodes = bgEndlessNodes.filter((n) => {
        try { return n.context.currentTime < n._stopTime; } catch { return false; }
      });

      const bar = ENDLESS_BARS[barIndex % ENDLESS_BARS.length];
      barIndex += 1;
      const barDur = eighth * 16;

      // 1. Arcade chord bed
      bar.chords.forEach((ch) => {
        playChordPad(cNow, bgEndlessGain, bgEndlessNodes, {
          freqs: ch.freqs,
          startAt: nextBarTime + ch.step * eighth,
          dur: ch.dur * eighth * 0.94,
          peak: 0.075,
        });
      });

      // 2. Driving 16th-feel sparkle arp
      bar.arp.forEach((freq, step) => {
        if (freq > 0) {
          playPluckArp(cNow, bgEndlessGain, bgEndlessNodes, {
            freq,
            startAt: nextBarTime + step * eighth,
            dur: eighth * 0.8,
            peak: 0.08,
          });
        }
      });

      // 3. Dual-oscillator lead synth
      bar.melody.forEach((freq, step) => {
        if (freq > 0) {
          playSynthLead(cNow, bgEndlessGain, bgEndlessNodes, {
            freq,
            startAt: nextBarTime + step * eighth,
            dur: eighth * 1.4,
            peak: 0.16,
          });
        }
      });

      // 4. Pumping octave bassline
      bar.bass.forEach((freq, step) => {
        if (freq > 0) {
          playBassNote(cNow, bgEndlessGain, bgEndlessNodes, {
            freq,
            startAt: nextBarTime + step * eighth,
            dur: eighth * 0.85,
            peak: 0.25,
          });
        }
      });

      // 5. Four-on-the-floor arcade drum kit
      for (let step = 0; step < 16; step += 1) {
        const t = nextBarTime + step * eighth;
        if (step % 4 === 0) {
          playKick(cNow, bgEndlessGain, bgEndlessNodes, t, 0.3);
        }
        if (step === 4 || step === 12 || (barIndex % 4 === 0 && step >= 14)) {
          playSnare(cNow, bgEndlessGain, bgEndlessNodes, t, step >= 14 ? 0.1 : 0.14);
        }
        playHat(cNow, bgEndlessGain, bgEndlessNodes, t, step % 2 === 1 ? 0.048 : 0.022, step % 4 === 2);
      }

      nextBarTime += barDur;
      const waitMs = Math.max(400, (nextBarTime - cNow.currentTime - 0.4) * 1000);
      bgEndlessLoopTimeoutId = setTimeout(scheduleBar, waitMs);
    }

    scheduleBar();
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
