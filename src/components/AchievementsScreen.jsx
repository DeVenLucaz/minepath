import React, { useState, useMemo, useRef, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { audio } from '../audio/engine';
import { FEATS, formatFeatDesc, getFeatUnlockedTier } from '../data/achievements';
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

function FeatBadge({ feat, hasReadyClaim, maxed, progress, nextTarget }) {
  const pct = nextTarget > 0 ? Math.min(1, progress / nextTarget) : 1;
  const mapping = FEAT_ICONS[feat.key] || FeatIcon;
  const active = hasReadyClaim || maxed;

  return (
    <div
      className="af-badge"
      style={{
        '--badge-color': active ? feat.color : '#64748B',
        '--badge-glow': active ? `${feat.color}66` : 'transparent',
      }}
    >
      <div className="af-badge-ring" />
      <div className="af-badge-inner">
        {active ? (
          typeof mapping === 'string' ? (
            <Sprite sheet="items" frame={mapping} size={26} />
          ) : (
            React.createElement(mapping, { size: 22, className: 'af-badge-icon' })
          )
        ) : (
          <LockIcon size={16} className="af-badge-lock text-secondary" />
        )}
      </div>
      {!maxed && pct > 0 && (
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
            opacity="0.85"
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
    return typeof val === 'number' ? val : 0;
  };

  const getClaimedTier = (feat) => (achievements._tierClaimed && achievements._tierClaimed[feat.key]) || 0;

  const { earnedStars, claimedStars, totalStars } = useMemo(() => {
    let earned = 0;
    let claimed = 0;
    let total = 0;
    FEATS.forEach((f) => {
      const val = typeof achievements[f.key] === 'number' ? achievements[f.key] : 0;
      earned += getFeatUnlockedTier(f, val);
      claimed += (achievements._tierClaimed && achievements._tierClaimed[f.key]) || 0;
      total += f.tiers.length;
    });
    return { earnedStars: earned, claimedStars: claimed, totalStars: total };
  }, [achievements]);

  const handleClaim = (feat) => {
    const res = gameStore.claimFeatTier(feat.key);
    if (res) {
      audio.powerupCollect();
      if (res.feathers > 0) audio.featherEarned();
      setAchievements(gameStore.getAchievements());
      setSeeds(gameStore.getSeeds());
      setClaimAnim(feat.key);
      if (claimTimerRef.current) clearTimeout(claimTimerRef.current);
      claimTimerRef.current = setTimeout(() => {
        claimTimerRef.current = null;
        setClaimAnim(null);
      }, 900);
    }
  };

  const progressPct = totalStars > 0 ? Math.round((earnedStars / totalStars) * 100) : 0;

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
          <span className="af-summary-label">Stars ({claimedStars} claimed)</span>
          <span className="af-summary-count">
            <span className="af-summary-done">{earnedStars}★</span>
            <span className="af-summary-sep">/{totalStars}★</span>
          </span>
          <span className="af-summary-pct">{progressPct}%</span>
        </div>
        <div className="af-progress-track">
          {FEATS.map((f) => {
            const val = getProgress(f);
            const cTier = getClaimedTier(f);
            const uTier = getFeatUnlockedTier(f, val);
            const fillPct = Math.round((uTier / f.tiers.length) * 100);
            return (
              <div
                key={f.key}
                className="af-progress-seg"
                title={`${f.name}: ${uTier}/${f.tiers.length} stars (${cTier} claimed)`}
                style={{
                  background:
                    fillPct >= 100
                      ? 'var(--gold)'
                      : fillPct > 0
                      ? `linear-gradient(90deg, var(--gold) ${fillPct}%, rgba(255,255,255,0.12) ${fillPct}%)`
                      : 'rgba(255,255,255,0.1)',
                }}
              />
            );
          })}
        </div>
      </div>

      <div className="af-list">
        {FEATS.map((feat) => {
          const progress = getProgress(feat);
          const totalTiers = feat.tiers.length;
          const unlockedTier = getFeatUnlockedTier(feat, progress);
          const claimedTier = getClaimedTier(feat);
          const maxed = claimedTier >= totalTiers;
          const hasReadyClaim = claimedTier < unlockedTier && !maxed;

          const activeTierIdx = Math.min(totalTiers - 1, claimedTier);
          const activeTier = feat.tiers[activeTierIdx];
          const pctFill = maxed ? 100 : Math.min(100, Math.round((progress / activeTier.target) * 100));
          const isAnim = claimAnim === feat.key;

          return (
            <div
              key={feat.key}
              className={`af-card ${hasReadyClaim ? 'af-card--done' : ''} ${maxed ? 'af-card--claimed' : ''} ${
                isAnim ? 'af-card--pop' : ''
              }`}
            >
              <FeatBadge
                feat={feat}
                hasReadyClaim={hasReadyClaim}
                maxed={maxed}
                progress={progress}
                nextTarget={activeTier.target}
              />

              <div className="af-card-info">
                <div className="af-card-header">
                  <div className="af-card-name">{feat.name}</div>
                  <span className="af-tier-pill">
                    {maxed ? '5/5 ★' : `Lv.${claimedTier}/${totalTiers}`}
                  </span>
                </div>

                <div className="af-stars-row" aria-label={`${claimedTier} of ${totalTiers} stars claimed`}>
                  {feat.tiers.map((_, idx) => {
                    const isClaimedStar = idx < claimedTier;
                    const isReadyStar = idx >= claimedTier && idx < unlockedTier;
                    const cls = isClaimedStar
                      ? 'af-star af-star--claimed'
                      : isReadyStar
                      ? 'af-star af-star--ready'
                      : 'af-star af-star--locked';
                    return (
                      <span key={idx} className={cls}>
                        <StarIcon size={12} />
                      </span>
                    );
                  })}
                </div>

                <div className="af-card-desc">
                  {formatFeatDesc(feat, activeTier.target)}
                </div>

                <div className="af-bar-wrap">
                  <div className="af-bar-track">
                    <div
                      className="af-bar-fill"
                      style={{
                        width: `${pctFill}%`,
                        background: hasReadyClaim || maxed ? feat.color : '#64748B',
                      }}
                    />
                  </div>
                  <span className="af-bar-label">
                    {maxed
                      ? 'Maxed!'
                      : `${Math.min(progress, activeTier.target).toLocaleString()}/${activeTier.target.toLocaleString()}`}
                  </span>
                </div>
              </div>

              <div className="af-card-action">
                {maxed ? (
                  <div className="af-stamp">5★ MAX</div>
                ) : hasReadyClaim ? (
                  <button type="button" className="af-claim-btn" onClick={() => handleClaim(feat)}>
                    <span>CLAIM ★{claimedTier + 1}</span>
                    <span className="af-claim-reward flex items-center justify-center gap-1">
                      +{activeTier.reward}
                      <Sprite sheet="items" frame="seed" size={13} />
                      {activeTier.featherReward > 0 && (
                        <span className="flex items-center gap-0.5 ml-0.5">
                          +{activeTier.featherReward}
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
            title="Chicken Feats (5★ Tiers)"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: '16 Feats × 5 Stars', text: 'Every Feat scales across 5 star tiers from early warmups up to long-term mastery goals (80 stars total!).' },
              { heading: 'Growing Rewards', text: 'Higher stars pay bigger Seed stashes and bonus Feathers for your Skill Tree.' },
              { heading: 'Automatic Sync', text: 'Your records, collection counts, and cumulative milestones keep tracking across Campaign, Daily, and Endless.' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
