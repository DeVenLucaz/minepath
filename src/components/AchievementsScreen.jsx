import React, { useState, useMemo, useRef, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { audio } from '../audio/engine';
import { FEATS } from '../data/achievements';
import TopBar from './TopBar';
import HelpModal from './HelpModal';
import { Sprite } from './Sprite';
import {
  PlayIcon,
  DailyIcon,
  EndlessIcon,
  HubIcon,
  ShopIcon,
  FeatIcon,
  ShieldIcon,
  SlowMoIcon,
  LockIcon,
  ClockIcon,
  PawIcon,
  StarIcon,
  FlameIcon,
} from './Icons';

const STARS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 47.3 + 9) % 100}%`,
  top: `${(i * 61.7 + 13) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.31) % 3}s`,
  dur: `${1.8 + (i % 4) * 0.35}s`,
}));

const FEAT_ICONS = {
  firstSteps: PlayIcon,
  seedSnatcher: 'seed',
  bigHarvest: 'golden_seed',
  earlyBird: ClockIcon,
  mineMaster: HubIcon,
  deepDigger: EndlessIcon,
  speedyClucker: SlowMoIcon,
  survivor: ShieldIcon,
  roadRunner: PlayIcon,
  dailyDevotee: DailyIcon,
  shopOpener: ShopIcon,
  petLover: PawIcon,
  fashionista: StarIcon,
  trailBlazer: StarIcon,
  comboKing: FlameIcon,
  fearless: 'shield',
};

function FeatBadge({ feat, done, progress, target }) {
  const pct = typeof target === 'number' ? Math.min(1, progress / target) : done ? 1 : 0;
  const mapping = FEAT_ICONS[feat.key] || FeatIcon;

  return (
    <div
      className="af-badge"
      style={{
        '--badge-color': done ? feat.color : '#64748B',
        '--badge-glow': done ? `${feat.color}66` : 'transparent',
      }}
    >
      <div className="af-badge-ring" />
      <div className="af-badge-inner">
        {done ? (
          typeof mapping === 'string' ? (
            <Sprite sheet="items" frame={mapping} size={26} />
          ) : (
            React.createElement(mapping, { size: 22, className: 'af-badge-icon' })
          )
        ) : (
          <LockIcon size={16} className="af-badge-lock text-secondary" />
        )}
      </div>
      {!done && typeof target === 'number' && pct > 0 && (
        <svg className="af-badge-arc" viewBox="0 0 44 44">
          <circle
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke={feat.color}
            strokeWidth="3"
            strokeDasharray={`${pct * 113} 113`}
            strokeLinecap="round"
            transform="rotate(-90 22 22)"
            opacity="0.8"
          />
        </svg>
      )}
    </div>
  );
}

export default function AchievementsScreen({ onBack }) {
  const [achievements, setAchievements] = useState(gameStore.getAchievements());
  const [seeds, setSeeds] = useState(() => gameStore.getSeeds());
  const [claimAnim, setClaimAnim] = useState(null);
  const [showHelp, setShowHelp] = useState(false);
  const claimTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
    };
  }, []);

  const getProgress = (feat) => {
    const val = achievements[feat.key];
    if (typeof feat.target === 'boolean') return val === true ? 1 : 0;
    return typeof val === 'number' ? val : 0;
  };

  const isDone = (feat) => {
    const prog = getProgress(feat);
    if (typeof feat.target === 'boolean') return prog === 1;
    return prog >= feat.target;
  };

  const isClaimed = (feat) => !!(achievements._claimed && achievements._claimed[feat.key]);

  const { completed, claimedCount, total } = useMemo(() => {
    let doneCount = 0;
    let cCount = 0;
    FEATS.forEach((f) => {
      const val = achievements[f.key];
      const prog = typeof f.target === 'boolean' ? (val === true ? 1 : 0) : typeof val === 'number' ? val : 0;
      const done = typeof f.target === 'boolean' ? prog === 1 : prog >= f.target;
      if (done) doneCount += 1;
      if (achievements._claimed && achievements._claimed[f.key]) cCount += 1;
    });
    return { completed: doneCount, claimedCount: cCount, total: FEATS.length };
  }, [achievements]);

  const handleClaim = (feat) => {
    const ok = gameStore.claimFeat(feat.key, feat.reward);
    if (ok) {
      audio.powerupCollect();
      setAchievements(gameStore.getAchievements());
      setSeeds(gameStore.getSeeds());
      setClaimAnim(feat.key);
      if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
      claimTimerRef.current = setTimeout(() => {
        claimTimerRef.current = null;
        setClaimAnim(null);
      }, 1000);
    }
  };

  const progressPct = Math.round((completed / total) * 100);

  return (
    <div className="achievements-screen">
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

      <TopBar
        title="FEATS"
        onBack={onBack}
        showSeeds={true}
        seeds={seeds}
        onHelp={() => setShowHelp(true)}
      />

      <div className="af-title flex items-center justify-center gap-2">
        <FeatIcon size={24} className="text-gold" />
        <span>CHICKEN FEATS</span>
      </div>

      <div className="af-summary">
        <div className="af-summary-top">
          <span className="af-summary-label">Completed ({claimedCount} claimed)</span>
          <span className="af-summary-count">
            <span className="af-summary-done">{completed}</span>
            <span className="af-summary-sep">/{total}</span>
          </span>
          <span className="af-summary-pct">{progressPct}%</span>
        </div>
        <div className="af-progress-track">
          {Array.from({ length: total }, (_, i) => (
            <div
              key={i}
              className="af-progress-seg"
              style={{
                background: i < completed ? 'var(--gold)' : 'rgba(255,255,255,0.1)',
              }}
            />
          ))}
        </div>
      </div>

      <div className="af-list">
        {FEATS.map((feat) => {
          const done = isDone(feat);
          const claimed = isClaimed(feat);
          const progress = getProgress(feat);
          const isAnim = claimAnim === feat.key;
          const pctFill =
            typeof feat.target === 'number'
              ? Math.min(100, Math.round((progress / feat.target) * 100))
              : done
              ? 100
              : 0;

          return (
            <div
              key={feat.key}
              className={`af-card ${done ? 'af-card--done' : ''} ${claimed ? 'af-card--claimed' : ''} ${
                isAnim ? 'af-card--pop' : ''
              }`}
            >
              <FeatBadge feat={feat} done={done} progress={progress} target={feat.target} />

              <div className="af-card-info">
                <div className="af-card-name">{feat.name}</div>
                <div className="af-card-desc">{feat.desc}</div>

                <div className="af-bar-wrap">
                  <div className="af-bar-track">
                    <div
                      className="af-bar-fill"
                      style={{
                        width: `${pctFill}%`,
                        background: done ? feat.color : '#64748B',
                      }}
                    />
                  </div>
                  <span className="af-bar-label">
                    {typeof feat.target === 'number'
                      ? `${Math.min(progress, feat.target)}/${feat.target}`
                      : done
                      ? 'Complete!'
                      : 'In progress'}
                  </span>
                </div>
              </div>

              <div className="af-card-action">
                {claimed ? (
                  <div className="af-stamp">DONE</div>
                ) : done ? (
                  <button type="button" className="af-claim-btn" onClick={() => handleClaim(feat)}>
                    <span>CLAIM</span>
                    <span className="af-claim-reward flex items-center justify-center gap-1">
                      +{feat.reward}
                      <Sprite sheet="items" frame="seed" size={13} />
                      {feat.featherReward && (
                        <span className="flex items-center gap-0.5 ml-0.5">
                          +{feat.featherReward}
                          <Sprite sheet="items" frame="feather" size={13} />
                        </span>
                      )}
                    </span>
                  </button>
                ) : (
                  <div className="af-lock">
                    <LockIcon size={18} className="text-secondary opacity-70" />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Chicken Feats"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: 'Feats & Rewards', text: 'Complete gameplay milestones to earn Seeds — plus bonus Feathers on Mine Master (+2) and Deep Digger (+5)!' },
              { heading: 'Claiming', text: 'Once a Feat shows CLAIM, tap it to add the Seeds and Feathers straight to your stash.' },
              { heading: 'Tracking', text: 'Multi-step feats like Survivor, Road Runner, Combo King, and Fearless keep counting across all your runs.' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
