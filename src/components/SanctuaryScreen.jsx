import { useEffect, useState, useRef, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { audio } from '../audio/engine';
import ChickenSVG from './ChickenSVG';
import PetSVG from './PetSVG';
import HelpModal from './HelpModal';
import { Sprite, MinePathLogo } from './Sprite';
import {
  SettingsIcon,
  HelpIcon,
  PlayIcon,
  DailyIcon,
  EndlessIcon,
  HubIcon,
  ShopIcon,
  SkillIcon,
  FeatIcon,
  CrownIcon,
} from './Icons';

const STARS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 37.3 + 11) % 100}%`,
  top: `${(i * 53.7 + 7) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.27) % 3}s`,
  dur: `${1.8 + (i % 5) * 0.3}s`,
}));

export default function SanctuaryScreen({
  seedsVersion = 0,
  onPlay,
  onEndless,
  onShop,
  onLeaderboard,
  onSettings,
  onDaily,
  onAchievements,
  onSkillTree,
  onHubUpgrades,
}) {
  const seeds = useMemo(() => {
    void seedsVersion;
    return gameStore.getSeeds();
  }, [seedsVersion]);
  const [equippedSkin] = useState(() => gameStore.getEquippedSkin());
  const [equippedPet] = useState(() => gameStore.getEquippedPet());
  const [isGolden, setIsGolden] = useState(() => gameStore.hasGoldenHomeMascot());
  const [tappedHappy, setTappedHappy] = useState(false);
  const [hasReadyEggs] = useState(() => {
    const eggs = gameStore.getEggs();
    const now = Date.now();
    return eggs.some((e) => e.status === 'ready' || now >= e.hatchTime);
  });
  const [showHelp, setShowHelp] = useState(false);
  const [dailyStatus] = useState(() => gameStore.getDailyChallenge());
  const clickTimes = useRef([]);
  const tapHappyTimerRef = useRef(null);

  const handleChickenClick = () => {
    audio.init();
    if (gameStore.getSettings().bgm) audio.startBackground();
    audio.safeTap();
    setTappedHappy(true);
    if (tapHappyTimerRef.current) clearTimeout(tapHappyTimerRef.current);
    tapHappyTimerRef.current = setTimeout(() => {
      tapHappyTimerRef.current = null;
      setTappedHappy(false);
    }, 600);

    if (isGolden) return;

    const now = Date.now();
    clickTimes.current = [...clickTimes.current.filter((t) => now - t < 2000), now];

    if (clickTimes.current.length >= 7) {
      gameStore.unlockGoldenMascot();
      setIsGolden(true);
      audio.powerupCollect();
    }
  };

  useEffect(() => {
    return () => {
      if (tapHappyTimerRef.current) clearTimeout(tapHappyTimerRef.current);
    };
  }, []);

  return (
    <div className="sanctuary-screen">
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

      {/* TOP ACTIONS */}
      <div className="sanctuary-top-actions">
        <button
          type="button"
          onClick={() => setShowHelp(true)}
          className="sanctuary-icon-btn"
          aria-label="Help"
        >
          <HelpIcon size={19} />
        </button>
        <button
          type="button"
          onClick={onSettings}
          className="sanctuary-icon-btn"
          aria-label="Settings"
        >
          <SettingsIcon size={19} />
        </button>
      </div>

      <div className="sanctuary-content">
        <MinePathLogo />

        {/* HERO STAGE */}
        <div
          className={`home-chicken-wrap ${isGolden ? 'golden-mascot' : ''}`}
          onClick={handleChickenClick}
          role="button"
          tabIndex={0}
          aria-label="Your MinePath Chicken"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') handleChickenClick();
          }}
        >
          <div className="home-pedestal" aria-hidden="true">
            <Sprite sheet="tiles" frame="meadow" size={146} style={{ opacity: 0.96 }} />
            <div className="home-contact-shadow" />
            {equippedPet && <div className="home-pet-shadow" />}
          </div>
          <div className={`home-hero-actors ${tappedHappy ? 'bounce-up' : 'bounce-down'}`}>
            <ChickenSVG
              skinId={equippedSkin}
              size={132}
              mood={tappedHappy ? 'happy' : 'normal'}
              isGolden={isGolden}
              className="home-chicken-svg"
            />
            {equippedPet && (
              <div className="home-pet-anchor">
                <PetSVG petId={equippedPet} size={62} mood={tappedHappy ? 'happy' : 'normal'} />
              </div>
            )}
          </div>
        </div>

        {/* SEEDS CHIP */}
        <div className="home-chip">
          <Sprite sheet="items" frame="seed" size={22} />
          <span className="home-chip-val">{seeds.toLocaleString()}</span>
        </div>

        {/* NAVIGATION */}
        <div className="sanctuary-nav">
          <button
            type="button"
            className="sanctuary-btn-play"
            onClick={() => {
              audio.init();
              onPlay();
            }}
          >
            <PlayIcon size={22} />
            <span>PLAY CAMPAIGN</span>
          </button>

          <div className="flex gap-2.5 w-full">
            <button
              type="button"
              className={`sanctuary-btn-sub sanctuary-btn-daily flex-1 relative ${dailyStatus.played ? 'opacity-70' : ''}`}
              onClick={() => {
                audio.init();
                onDaily();
              }}
              disabled={dailyStatus.played}
            >
              <div className="flex flex-col items-center leading-tight">
                <span className="text-[10px] uppercase font-black opacity-85 tracking-wider">
                  {dailyStatus.played
                    ? 'DONE TODAY ✓'
                    : new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
                <div className="flex items-center gap-1.5 text-base font-black">
                  <DailyIcon size={17} />
                  <span>DAILY</span>
                </div>
              </div>
              {!dailyStatus.played && <div className="egg-indicator-dot" />}
            </button>

            <button
              type="button"
              className="sanctuary-btn-sub sanctuary-btn-endless flex-1"
              onClick={() => {
                audio.init();
                onEndless();
              }}
            >
              <EndlessIcon size={18} />
              <span>ENDLESS</span>
            </button>
          </div>

          <button
            type="button"
            className="sanctuary-btn-sub sanctuary-btn-hub w-full relative"
            onClick={() => {
              audio.init();
              if (gameStore.getSettings().bgm) audio.startBackground();
              onHubUpgrades();
            }}
          >
            <HubIcon size={19} />
            <span>SANCTUARY & HATCHERY</span>
            {hasReadyEggs && <div className="egg-indicator-dot" />}
          </button>

          <div className="grid grid-cols-4 gap-2 w-full">
            <button type="button" className="sanctuary-btn-sq" onClick={onShop}>
              <ShopIcon size={20} className="text-gold" />
              <span className="sanctuary-btn-sq-label">SHOP</span>
            </button>
            <button type="button" className="sanctuary-btn-sq" onClick={onSkillTree}>
              <SkillIcon size={20} className="text-accent-blue" />
              <span className="sanctuary-btn-sq-label">SKILLS</span>
            </button>
            <button type="button" className="sanctuary-btn-sq" onClick={onAchievements}>
              <FeatIcon size={20} className="text-accent-green" />
              <span className="sanctuary-btn-sq-label">FEATS</span>
            </button>
            <button type="button" className="sanctuary-btn-sq" onClick={onLeaderboard}>
              <CrownIcon size={20} className="text-gold" />
              <span className="sanctuary-btn-sq-label">RANKS</span>
            </button>
          </div>
        </div>

        <div className="home-hint">
          Tap, swipe, or arrow keys to hop • Long press to peek (-2s) • Watch adjacent numbers!
        </div>
      </div>

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Welcome to MinePath"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: 'Campaign', text: 'Hop across minesweeper stone fields toward the flag before the timer drains.' },
              { heading: 'Daily Challenge', text: 'A daily seeded challenge with special mutators plus a locked chicken skin & pet.' },
              { heading: 'Endless Mode', text: 'Outrun the scrolling field across Lava, Ice, Swamp, and Galaxy floors.' },
              { heading: 'Sanctuary & Hatchery', text: 'Upgrade your Silo, Nest, and Playground, and hatch Brown, Blue, and Golden eggs.' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
