import { motion } from 'framer-motion';
import ChickenSVG from './ChickenSVG';
import { Sprite } from './Sprite';
import { FeatIcon, DoubleScoreIcon, ReloadIcon, PlayIcon, PawIcon, StarIcon, HomeIcon, ClockIcon } from './Icons';

const CONFETTI = Array.from({ length: 34 }, (_, i) => ({
  id: i,
  left: `${(i * 27.3 + 3) % 100}%`,
  color: ['#FF5C5C', '#FFD700', '#5CFF8F', '#5CB8FF', '#FF9A3C', '#A78BFA', '#FFFFFF'][i % 7],
  size: `${(i % 5) + 5}px`,
  delay: `${(i * 0.08) % 1.2}s`,
  dur: `${1.2 + (i % 6) * 0.15}s`,
  shape: i % 4 === 0 ? 'star' : i % 4 === 1 ? 'rect' : 'circle',
}));

const SPARKLES = ['✦', '✦', '✦', '✧', '✦'].map((s, i) => ({
  id: i,
  sym: s,
  style: {
    top: `${15 + ((i * 17) % 55)}%`,
    left: `${10 + ((i * 23) % 75)}%`,
    fontSize: `${12 + (i % 3) * 6}px`,
    animationDelay: `${i * 0.2}s`,
  },
}));

export default function LevelClearModal({
  level,
  seeds = 0,
  timeLeft = 0,
  onReplay,
  onNext,
  onHome,
  isDaily = false,
  isReplay = false,
  feathersEarned = 0,
  eggDustSeeds = 0,
  skinId = 'classic',
  eggFound = null,
  tileSeedsCollected = 0,
  baseLevelReward = 0,
  petBonusSeeds = 0,
  skillBonusSeeds = 0,
  multiplierBonusSeeds = 0,
}) {
  const timeBonusStr = timeLeft > 0 ? `+${timeLeft}s left` : '0s left';
  const totalShown =
    seeds > 0
      ? seeds
      : tileSeedsCollected + baseLevelReward + petBonusSeeds + skillBonusSeeds + multiplierBonusSeeds;

  const eggConfig = {
    brown_egg: { text: 'Brown Egg added to Hatchery', bg: 'rgba(180, 120, 60, 0.2)', border: '#D97706' },
    blue_egg: { text: 'Blue Egg added to Hatchery', bg: 'rgba(56, 189, 248, 0.2)', border: '#38BDF8' },
    golden_egg: { text: 'Golden Egg added to Hatchery', bg: 'rgba(250, 204, 21, 0.2)', border: '#FACC15' },
  };

  const currentEgg = eggFound ? eggConfig[eggFound] : null;

  return (
    <motion.div
      className="modal-backdrop modal-backdrop--visible"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      {CONFETTI.map((c) => (
        <div
          key={c.id}
          className="modal-confetti"
          style={{
            left: c.left,
            width: c.size,
            height: c.size,
            background: c.color,
            borderRadius: c.shape === 'circle' ? '50%' : c.shape === 'star' ? '2px' : '1px',
            animationDelay: c.delay,
            animationDuration: c.dur,
            transform: c.shape === 'star' ? 'rotate(45deg)' : c.shape === 'rect' ? `rotate(${c.id * 15}deg)` : 'none',
          }}
        />
      ))}

      <motion.div
        className="modal-card"
        initial={{ scale: 0.72, opacity: 0, y: 40 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={{ type: 'spring', bounce: 0.45, duration: 0.55 }}
      >
        <div className="lc-title">
          {isDaily ? 'DAILY CLEAR!' : isReplay ? 'PRACTICE CLEAR' : 'LEVEL CLEAR!'}
        </div>

        <div className="lc-art-panel">
          <div className="lc-art-bg" />
          {SPARKLES.map((sp) => (
            <span key={sp.id} className="lc-sparkle" style={sp.style}>
              {sp.sym}
            </span>
          ))}
          <ChickenSVG skinId={skinId} mood="happy" size={126} className="lc-chicken" />
          <div className="lc-chicken-shadow" />
        </div>

        <div className="lc-stats-section">
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center text-xs text-secondary font-bold mb-1">
              <span className="flex items-center gap-1">
                <ClockIcon size={13} className="text-accent-blue" /> Clear Time
              </span>
              <span className="text-primary font-black">{timeBonusStr}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-secondary flex items-center gap-1.5">
                <Sprite sheet="items" frame="seed" size={16} /> Tile Seeds
              </span>
              <span className="font-bold text-primary">{tileSeedsCollected}</span>
            </div>
            <div className="flex justify-between items-center text-sm">
              <span className="text-secondary flex items-center gap-1.5">
                <FeatIcon size={14} className="text-gold" /> Level Reward
              </span>
              <span className="font-bold text-primary">{baseLevelReward}</span>
            </div>
            {multiplierBonusSeeds > 0 && (
              <div className="flex justify-between items-center text-sm text-gold">
                <span className="flex items-center gap-1.5">
                  <DoubleScoreIcon size={14} className="text-gold" /> Multipliers
                </span>
                <span className="font-bold">+{multiplierBonusSeeds}</span>
              </div>
            )}
            {petBonusSeeds > 0 && (
              <div className="flex justify-between items-center text-sm text-accent-green">
                <span className="flex items-center gap-1.5">
                  <PawIcon size={12} className="text-accent-green" /> Pet Bonus
                </span>
                <span className="font-bold">+{petBonusSeeds}</span>
              </div>
            )}
            {skillBonusSeeds > 0 && (
              <div className="flex justify-between items-center text-sm text-accent-blue">
                <span className="flex items-center gap-1.5">
                  <StarIcon size={12} className="text-accent-blue" /> Skill Bonus
                </span>
                <span className="font-bold">+{skillBonusSeeds}</span>
              </div>
            )}

            <div className="h-px bg-white/15 my-1.5" />

            <div className="flex justify-between items-center text-lg font-black">
              <span className="text-primary">TOTAL</span>
              <span className="text-gold flex items-center gap-1.5">
                {totalShown}
                <Sprite sheet="items" frame="seed" size={20} />
              </span>
            </div>
            {feathersEarned > 0 && (
              <div className="flex justify-between items-center text-sm text-sky-300 font-black">
                <span className="flex items-center gap-1.5">
                  <Sprite sheet="items" frame="feather" size={15} /> Milestone Bonus
                </span>
                <span>+{feathersEarned} Feather{feathersEarned > 1 ? 's' : ''}</span>
              </div>
            )}
            {eggDustSeeds > 0 && (
              <div className="flex justify-between items-center text-xs text-amber-300 font-bold">
                <span>Hatchery Full (6/6) — Egg Dust</span>
                <span>+{eggDustSeeds} 🌱</span>
              </div>
            )}
            {isReplay && (
              <div className="text-[11px] text-secondary font-bold text-center mt-1">
                Practice Replay — advance to Next Level to earn rewards
              </div>
            )}
          </div>
        </div>

        {currentEgg && (
          <motion.div
            className="lc-egg-found"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            style={{
              background: currentEgg.bg,
              border: `1.5px dashed ${currentEgg.border}`,
            }}
          >
            <Sprite sheet="eggs" frame={eggFound} size={38} />
            <div>
              <div style={{ fontSize: '11px', fontWeight: 900, color: currentEgg.border, letterSpacing: '0.5px' }}>
                EGG FOUND!
              </div>
              <div className="text-primary font-bold text-sm">{currentEgg.text}</div>
            </div>
          </motion.div>
        )}

        <div className="lc-level-badge">Level {level} Complete!</div>

        {isDaily ? (
          <div className="lc-btns">
            <button
              type="button"
              className="lc-btn lc-btn--next flex items-center justify-center gap-2"
              onClick={onHome}
            >
              <HomeIcon size={16} />
              <span>DONE — HOME</span>
            </button>
          </div>
        ) : (
          <div className="lc-btns">
            <button
              type="button"
              className="lc-btn lc-btn--replay flex items-center justify-center gap-1.5"
              onClick={onReplay}
            >
              <ReloadIcon size={15} />
              <span>REPLAY</span>
            </button>
            <button
              type="button"
              className="lc-btn lc-btn--next flex items-center justify-center gap-1.5"
              onClick={onNext}
            >
              <PlayIcon size={15} />
              <span>NEXT LEVEL</span>
            </button>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}
