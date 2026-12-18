import { useState, useRef, useEffect } from 'react';
import { gameStore } from '../store/gameStore';
import { clearMinepathStorage } from '../store/settingsStore';
import { audio } from '../audio/engine';
import TopBar from './TopBar';
import { MusicIcon, SfxIcon, BellIcon, VibeIcon, GraduationIcon, LockIcon, CheckIcon, TrashIcon } from './Icons';

function makeQuestion() {
  const a = Math.floor(Math.random() * 8) + 2;
  const b = Math.floor(Math.random() * 8) + 2;
  const ops = [
    { left: a, sym: '+', right: b, ans: a + b },
    { left: a + b, sym: '−', right: b, ans: a },
    { left: (a % 5) + 2, sym: '×', right: (b % 4) + 2, ans: ((a % 5) + 2) * ((b % 4) + 2) },
  ];
  const op = ops[Math.floor(Math.random() * ops.length)];
  return { expr: `${op.left} ${op.sym} ${op.right} = ?`, ans: String(op.ans) };
}

function SettingToggle({ value, onChange, label }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={value}
      className={`st-toggle ${value ? 'st-toggle--on' : 'st-toggle--off'}`}
      onClick={onChange}
    >
      <span className="st-toggle-knob" />
    </button>
  );
}

function SettingRow({ icon: Icon, label, value, onChange }) {
  return (
    <div className="st-row">
      <span className="st-row-icon">{Icon && <Icon size={20} className="text-gold" />}</span>
      <span className="st-row-label">{label}</span>
      <SettingToggle value={value} onChange={onChange} label={label} />
    </div>
  );
}

function SettingVolumeRow({ label, value, enabled, onChange }) {
  const pct = Math.round((value ?? 0.7) * 100);
  return (
    <div className={`st-row st-row--slider ${!enabled ? 'opacity-50' : ''}`}>
      <span className="st-slider-label">{label}</span>
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        disabled={!enabled}
        aria-label={label}
        className="st-range"
        onChange={(e) => onChange(Number(e.target.value) / 100)}
      />
      <span className="st-slider-val">{pct}%</span>
    </div>
  );
}

const STARS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 51.3 + 5) % 100}%`,
  top: `${(i * 63.7 + 9) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.33) % 3}s`,
  dur: `${1.8 + (i % 4) * 0.3}s`,
}));

export default function SettingsScreen({ onBack }) {
  const [settings, setSettings] = useState(gameStore.getSettings());
  const [gateInput, setGateInput] = useState('');
  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [gateError, setGateError] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  const [question, setQuestion] = useState(() => makeQuestion());
  const timersRef = useRef([]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  const update = (key, val) => {
    const next = { ...settings, [key]: val };
    setSettings(next);
    gameStore.setSettings(next);
  };

  const toggleBGM = () => {
    const next = !settings.bgm;
    update('bgm', next);
    audio.init();
    if (next) {
      audio.startBackground(true);
    } else {
      audio.stopBackground();
      audio.stopEndlessBackground();
    }
  };

  const toggleSFX = () => {
    const next = !settings.sfx;
    update('sfx', next);
    audio.refreshSettings();
    if (next) audio.safeTap();
  };

  const handleBgmVolume = (val) => {
    update('bgmVolume', val);
    audio.setBgmVolume(val);
  };

  const handleSfxVolume = (val) => {
    update('sfxVolume', val);
    audio.setSfxVolume(val);
  };

  const toggleVibration = () => {
    const next = !settings.vibration;
    update('vibration', next);
    if (next) audio.vibrate(40);
  };

  const toggleNotifs = () => update('notifications', !settings.notifications);

  const tryUnlockGate = (e) => {
    if (e) e.preventDefault();
    if (gateInput.trim() === question.ans) {
      setGateUnlocked(true);
      setGateError(false);
      audio.safeTap();
    } else {
      setGateError(true);
      setGateInput('');
      setQuestion(makeQuestion());
      const id = setTimeout(() => setGateError(false), 1200);
      timersRef.current.push(id);
    }
  };

  const resetProgress = () => {
    if (!gateUnlocked) return;
    if (!confirmReset) {
      setConfirmReset(true);
      const id = setTimeout(() => setConfirmReset(false), 4000);
      timersRef.current.push(id);
      return;
    }
    audio.stopBackground();
    audio.stopEndlessBackground();
    audio.cancelTransientSfx();
    clearMinepathStorage();
    setResetMsg('Save data cleared! Reloading...');
    const id = setTimeout(() => window.location.reload(), 900);
    timersRef.current.push(id);
  };

  const resetTutorial = () => {
    gameStore.setTutorialComplete(false);
    setResetMsg('Tutorial reset! It will show on next Play.');
    const id = setTimeout(() => setResetMsg(''), 2200);
    timersRef.current.push(id);
  };

  return (
    <div className="settings-screen">
      <div className="stars-bg" aria-hidden="true">
        {STARS.map((s) => (
          <div
            key={s.id}
            className="star"
            style={{
              left: s.left,
              top: s.top,
              width: s.size,
              height: s.size,
              animationDelay: s.delay,
              animationDuration: s.dur,
            }}
          />
        ))}
      </div>

      <TopBar title="SETTINGS" onBack={onBack} showSeeds={false} />

      <div className="st-content">
        {resetMsg && <div className="st-toast">{resetMsg}</div>}

        <div className="st-section">
          <SettingRow icon={MusicIcon} label="MUSIC" value={!!settings.bgm} onChange={toggleBGM} />
          <SettingVolumeRow
            label="Music Vol"
            value={settings.bgmVolume ?? 0.65}
            enabled={!!settings.bgm}
            onChange={handleBgmVolume}
          />
          <SettingRow icon={SfxIcon} label="SOUND EFFECTS" value={!!settings.sfx} onChange={toggleSFX} />
          <SettingVolumeRow
            label="SFX Vol"
            value={settings.sfxVolume ?? 0.85}
            enabled={!!settings.sfx}
            onChange={handleSfxVolume}
          />
          <SettingRow icon={BellIcon} label="EGG & SILO ALERTS" value={!!settings.notifications} onChange={toggleNotifs} />
          <SettingRow icon={VibeIcon} label="VIBRATION" value={!!settings.vibration} onChange={toggleVibration} />
        </div>

        <div className="st-section">
          <div className="st-row st-row--btn">
            <span className="st-row-icon">
              <GraduationIcon size={20} className="text-gold" />
            </span>
            <span className="st-row-label">TUTORIAL</span>
            <button type="button" className="st-action-btn" onClick={resetTutorial}>
              Reset
            </button>
          </div>
        </div>

        <div className={`st-gate ${gateUnlocked ? 'st-gate--open' : ''} ${gateError ? 'st-gate--error' : ''}`}>
          <div className="st-gate-title flex items-center gap-1.5">
            <LockIcon size={18} className="text-gold" />
            <span>SAVE RESET GATE</span>
          </div>

          {!gateUnlocked ? (
            <form className="st-gate-body" onSubmit={tryUnlockGate}>
              <div className="st-gate-question">
                Solve to unlock reset: <strong>{question.expr}</strong>
              </div>
              <div className="st-gate-row">
                <input
                  className="st-gate-input"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={3}
                  value={gateInput}
                  onChange={(e) => setGateInput(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  placeholder="?"
                />
                <button type="submit" className="st-gate-btn">
                  UNLOCK
                </button>
              </div>
              {gateError && <div className="st-gate-err">Wrong answer! Try the new problem.</div>}
            </form>
          ) : (
            <div className="st-gate-body">
              <div className="st-gate-unlocked flex items-center justify-center gap-1.5">
                <CheckIcon size={18} className="text-accent-green" />
                <span>Gate unlocked!</span>
              </div>
              <button
                type="button"
                className="st-danger-btn flex items-center justify-center gap-1.5"
                onClick={resetProgress}
              >
                <TrashIcon size={16} />
                <span>{confirmReset ? 'TAP AGAIN TO CONFIRM WIPE!' : 'Reset All Progress'}</span>
              </button>
            </div>
          )}
        </div>

        <div className="st-footer">MINEPATH · Sanctuary Play Store Edition</div>
      </div>
    </div>
  );
}
