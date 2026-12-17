import { useEffect, useState, useRef } from 'react';
import { AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { playerStore } from '../store/playerStore';
import { BUILDING_CAPS } from '../store/hubStore';
import { audio } from '../audio/engine';
import { PETS } from '../data/pets';
import TopBar from './TopBar';
import HelpModal from './HelpModal';
import RewardModal from './RewardModal';
import PetSVG from './PetSVG';
import { Sprite } from './Sprite';
import { GiftIcon, GemIcon } from './Icons';

function syncStoredEggs(now) {
  const stored = gameStore.getEggs();
  let changed = false;
  const next = stored.map((egg) => {
    if (egg.status === 'incubating' && now >= egg.hatchTime) {
      changed = true;
      return { ...egg, status: 'ready' };
    }
    return egg;
  });
  if (changed) gameStore.updateEggs(next);
  return next;
}

function rollEggReward(eggType, abilityPower) {
  if (eggType === 'golden_egg') {
    const unlocked = gameStore.getUnlockedPets();
    const available = PETS.filter((p) => !unlocked.includes(p.id));
    const roll = Math.random();
    let targetRarity = 'common';
    if (roll < 0.1) targetRarity = 'epic';
    else if (roll < 0.3) targetRarity = 'rare';

    let pool = available.filter((p) => p.rarity === targetRarity);
    if (pool.length === 0) pool = available;

    if (pool.length > 0) {
      const reward = pool[Math.floor(Math.random() * pool.length)];
      gameStore.unlockPet(reward.id, { fromShop: false });
      return {
        kind: 'pet',
        petId: reward.id,
        title: 'NEW PET UNLOCKED!',
        msg: `Hatched a ${reward.rarity} companion: ${reward.name}! Check the Shop Pets tab to equip.`,
        feathers: 0,
      };
    }

    const seedsReward = Math.floor(1000 * abilityPower);
    gameStore.addSeeds(seedsReward);
    return {
      kind: 'golden_seed',
      title: 'EGG HATCHED!',
      msg: `All pets owned! You gained ${seedsReward} Seeds instead.`,
      feathers: 0,
    };
  }

  if (eggType === 'blue_egg') {
    const unlocked = gameStore.getUnlockedPets();
    let outcome;
    if (unlocked.length > 0) {
      const target = unlocked[Math.floor(Math.random() * unlocked.length)];
      const petObj = PETS.find((p) => p.id === target);
      const newLvl = gameStore.upgradePet(target);
      outcome = {
        kind: 'pet',
        petId: target,
        title: 'PET UPGRADED!',
        msg: `Upgraded ${petObj ? petObj.name : target} to Level ${newLvl}!`,
        feathers: 0,
      };
    } else {
      const seedsReward = Math.floor(300 * abilityPower);
      gameStore.addSeeds(seedsReward);
      outcome = {
        kind: 'seed',
        title: 'EGG HATCHED!',
        msg: `No pets yet — gained ${seedsReward} Seeds!`,
        feathers: 0,
      };
    }

    if (Math.random() < 0.4) {
      const fAmt = Math.floor(Math.random() * 3) + 2;
      playerStore.addFeathers(fAmt);
      outcome.feathers = fAmt;
      outcome.msg += ` +${fAmt} Bonus Feathers!`;
    }
    return outcome;
  }

  const seedsReward = Math.floor((100 + Math.random() * 200) * abilityPower);
  gameStore.addSeeds(seedsReward);
  let bonusF = 0;
  let msg = `Found ${seedsReward} Seeds inside!`;
  if (Math.random() < 0.2) {
    bonusF = Math.floor(Math.random() * 2) + 1;
    playerStore.addFeathers(bonusF);
    msg += ` +${bonusF} Bonus Feather(s)!`;
  }
  return {
    kind: 'seed',
    title: 'BROWN EGG BURST!',
    msg,
    feathers: bonusF,
  };
}

const STARS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 43.3 + 7) % 100}%`,
  top: `${(i * 57.7 + 13) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.31) % 3}s`,
  dur: `${2 + (i % 4) * 0.4}s`,
}));

export default function HubUpgradesScreen({ onBack }) {
  const [seeds, setSeeds] = useState(() => gameStore.getSeeds());
  const [buildings, setBuildings] = useState(() => gameStore.getBuildings());
  const [eggs, setEggs] = useState(() => syncStoredEggs(Date.now()));
  const [hatchState, setHatchState] = useState({ index: null, stage: null, reward: null });
  const [showHelp, setShowHelp] = useState(false);
  const [rewardModal, setRewardModal] = useState({ open: false, title: '', message: '', emoji: null });
  const [currentTime, setCurrentTime] = useState(() => Date.now());
  const hatchTimersRef = useRef([]);

  const clearHatchTimers = () => {
    hatchTimersRef.current.forEach((id) => clearTimeout(id));
    hatchTimersRef.current = [];
  };

  useEffect(() => {
    const timerInterval = setInterval(() => {
      const now = Date.now();
      setCurrentTime(now);
      setEggs(syncStoredEggs(now));
    }, 1000);

    return () => {
      clearInterval(timerInterval);
      clearHatchTimers();
    };
  }, []);

  const handleUpgrade = (id) => {
    const curLvl = buildings[id] || 0;
    const cap = BUILDING_CAPS[id] || 10;
    if (curLvl >= cap) return;
    const cost = (curLvl + 1) * 500;
    if (gameStore.spendSeeds(cost)) {
      const newLvl = gameStore.upgradeBuilding(id);
      setBuildings((prev) => ({ ...prev, [id]: newLvl }));
      setSeeds(gameStore.getSeeds());
      audio.powerupCollect();
    }
  };

  const handleHatch = (index) => {
    const egg = eggs[index];
    if (!egg || egg.status !== 'ready' || hatchState.index !== null) return;

    const currentBuildings = gameStore.getBuildings();
    const playgroundLvl = currentBuildings.playground || 0;
    const abilityPower = 1 + playgroundLvl * 0.25;
    const rolled = rollEggReward(egg.eggType, abilityPower);
    if (rolled.feathers > 0) audio.featherEarned();

    let rewardEmoji = <GiftIcon size={64} className="text-gold mx-auto" />;
    if (rolled.kind === 'pet' && rolled.petId) {
      rewardEmoji = (
        <div className="flex justify-center">
          <PetSVG petId={rolled.petId} size={90} mood="happy" />
        </div>
      );
    } else if (rolled.kind === 'golden_seed') {
      rewardEmoji = <Sprite sheet="items" frame="golden_seed" size={72} />;
    } else if (rolled.kind === 'seed') {
      rewardEmoji = <Sprite sheet="items" frame="seed" size={72} />;
    } else if (egg.eggType === 'blue_egg') {
      rewardEmoji = <GemIcon size={64} className="text-accent-blue mx-auto" />;
    }

    const resultMsg = rolled.msg;
    const title = rolled.title;

    // Consume egg immediately atomically with granting reward so no reload-duplication occurs
    gameStore.removeEgg(index);
    setSeeds(gameStore.getSeeds());

    setHatchState({ index, stage: 'shake', reward: rewardEmoji });
    audio.eggHatch();

    clearHatchTimers();
    hatchTimersRef.current.push(
      setTimeout(() => {
        setHatchState((prev) => ({ ...prev, stage: 'explode' }));
        audio.obstacleScramble();
      }, 380),
      setTimeout(() => {
        setHatchState((prev) => ({ ...prev, stage: 'reward' }));
      }, 680),
      setTimeout(() => {
        setEggs(gameStore.getEggs());
        setRewardModal({ open: true, title, message: resultMsg, emoji: rewardEmoji });
        setHatchState({ index: null, stage: null, reward: null });
        audio.levelComplete();
      }, 1050)
    );
  };

  const getBuildingInfo = (id) => {
    switch (id) {
      case 'silo':
        return {
          name: 'Seed Silo',
          desc: 'Gathers offline seeds & boosts level rewards (+10%/lvl).',
        };
      case 'nest':
        return {
          name: 'Training Nest',
          desc: 'Speeds up egg hatching (-15%/lvl, max -90%), boosts clear XP (+20%/lvl) & slows timer.',
        };
      case 'playground':
        return {
          name: 'Pet Playground',
          desc: 'Boosts pet power (+25%/lvl), tile seeds & bonus start powerup chance.',
        };
      default:
        return { name: id, desc: '' };
    }
  };

  const getBuildingStat = (id, lvl) => {
    switch (id) {
      case 'silo':
        return `+${lvl * 10} seeds/hr · +${lvl * 10}% loot`;
      case 'nest':
        return `-${Math.min(90, lvl * 15)}% hatch · +${lvl * 20}% XP`;
      case 'playground':
        return `+${lvl * 25}% pet power`;
      default:
        return '';
    }
  };

  const formatTime = (ms) => {
    const totalSec = Math.max(0, Math.ceil(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    if (h > 0) {
      return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="hub-screen">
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

      <TopBar title="MY HUB" onBack={onBack} seeds={seeds} onHelp={() => setShowHelp(true)} />

      <div className="hub-content">
        <div className="sanctuary-section-title">Sanctuary Farm Buildings</div>
        <div className="sanctuary-grid">
          {['silo', 'nest', 'playground'].map((id) => {
            const lvl = buildings[id] || 0;
            const cap = BUILDING_CAPS[id] || 10;
            const isMax = lvl >= cap;
            const info = getBuildingInfo(id);
            const cost = (lvl + 1) * 500;
            return (
              <div key={id} className="building-card">
                <div className="building-icon">
                  <Sprite sheet="buildings" frame={id} size={74} />
                </div>
                <div className="building-name">{info.name}</div>
                <div className="building-desc">{info.desc}</div>
                <div className="building-lvl">
                  Level {lvl} <span className="opacity-60 text-[10px]">/ {cap}</span>
                </div>
                <div className="building-stat">{getBuildingStat(id, lvl)}</div>
                {isMax ? (
                  <div className="building-max-badge">MAXED</div>
                ) : (
                  <button
                    type="button"
                    className="building-upgrade-btn"
                    onClick={() => handleUpgrade(id)}
                    disabled={seeds < cost}
                  >
                    <span>UPGRADE</span>
                    <span className="inline-flex items-center gap-1">
                      {cost.toLocaleString()}
                      <Sprite sheet="items" frame="seed" size={14} />
                    </span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        <div className="sanctuary-section-title">Hatchery & Eggs</div>
        <div className="hatchery-container">
          <div className="hatchery-list">
            {eggs.length > 0 ? (
              eggs.map((egg, i) => {
                const isHatching = hatchState.index === i;
                const timeLeft = Math.max(0, egg.hatchTime - currentTime);

                return (
                  <div key={`${egg.eggType}-${i}`} className={`egg-card egg-type-${egg.eggType}`}>
                    {egg.status === 'ready' && !isHatching && <div className="egg-indicator-dot" />}

                    <div className="egg-name">{egg.eggType.replace('_', ' ')}</div>

                    <div
                      className={`egg-icon flex items-center justify-center ${isHatching ? `hatch-${hatchState.stage}` : ''}`}
                      style={{ minHeight: '64px' }}
                    >
                      {isHatching && hatchState.stage === 'reward' ? (
                        hatchState.reward
                      ) : (
                        <Sprite sheet="eggs" frame={egg.eggType} size={58} />
                      )}
                    </div>

                    {egg.status === 'incubating' ? (
                      <div className="egg-timer">{formatTime(timeLeft)}</div>
                    ) : (
                      <button
                        type="button"
                        className="egg-ready-btn"
                        onClick={() => handleHatch(i)}
                        disabled={isHatching}
                      >
                        {isHatching ? 'HATCHING...' : 'HATCH!'}
                      </button>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="egg-empty">No eggs found yet. Complete levels to discover eggs!</div>
            )}
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Sanctuary & Hatchery"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: 'Buildings', text: 'Upgrade your Silo for passive seeds & run loot, Training Nest for faster egg hatching & XP, and Playground to power up pets.' },
              { heading: 'Brown Eggs', text: 'Common eggs (2h base). Hatch for seeds with a 20% chance of bonus Feathers.' },
              { heading: 'Blue Eggs', text: 'Uncommon eggs (4h base) that upgrade an owned pet and have a 40% chance of Feathers.' },
              { heading: 'Golden Eggs', text: 'Rare eggs (6h base) that hatch new companion pets!' },
              { heading: 'Finding Eggs', text: 'Eggs drop with a 40% chance whenever you clear a campaign level.' },
            ]}
          />
        )}
      </AnimatePresence>

      <RewardModal
        isOpen={rewardModal.open}
        title={rewardModal.title}
        message={rewardModal.message}
        rewardEmoji={rewardModal.emoji}
        onConfirm={() => setRewardModal((r) => ({ ...r, open: false }))}
      />
    </div>
  );
}
