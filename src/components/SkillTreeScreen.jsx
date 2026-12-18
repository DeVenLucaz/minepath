import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { playerStore } from '../store/playerStore';
import { inventoryStore } from '../store/inventoryStore';
import { SKILLS } from '../data/skills';
import { CHICKEN_SKINS } from '../data/skins';
import TopBar from './TopBar';
import HelpModal from './HelpModal';
import ChickenSVG from './ChickenSVG';
import { Sprite } from './Sprite';
import { audio } from '../audio/engine';
import {
  ClockIcon,
  RevealIcon,
  AlertIcon,
  MineIcon,
  ShopIcon,
  StarIcon,
  EndlessIcon,
  SkullIcon,
  LockIcon,
  CrownIcon,
  SmokeIcon,
} from './Icons';

function SkillIconComponent({ icon, size = 22 }) {
  if (icon === '🪶') return <Sprite sheet="items" frame="feather" size={size + 2} />;
  if (icon === '💰' || icon === '🌾') return <Sprite sheet="items" frame="seed" size={size + 2} />;
  if (icon === '✨') return <Sprite sheet="items" frame="doublescore" size={size + 2} />;
  if (icon === '🛡️') return <Sprite sheet="items" frame="shield" size={size + 2} />;
  if (icon === '🔭' || icon === '🔍' || icon === '👁️' || icon === '🔮') {
    return <Sprite sheet="items" frame="reveal" size={size + 2} />;
  }
  const map = {
    '⚠️': AlertIcon,
    '💥': MineIcon,
    '🏷️': ShopIcon,
    '🌌': EndlessIcon,
    '⚡': ClockIcon,
    '💨': ClockIcon,
    '💀': SkullIcon,
    '🥷': SmokeIcon,
    '👑': CrownIcon,
    '👻': RevealIcon,
  };
  const Icon = map[icon] || StarIcon;
  return <Icon size={size} className="text-gold mx-auto" />;
}

const STARS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 37.3 + 11) % 100}%`,
  top: `${(i * 53.7 + 7) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.27) % 3}s`,
  dur: `${1.6 + (i % 5) * 0.3}s`,
}));

export default function SkillTreeScreen({ onBack }) {
  const [level] = useState(() => playerStore.getPlayerLevel());
  const [xp] = useState(() => playerStore.getXP());
  const [feathers, setFeathers] = useState(() => playerStore.getFeathers());
  const [unlockedSkills, setUnlockedSkills] = useState(() => playerStore.getSkills());
  const [ownedSkins] = useState(() => inventoryStore.getUnlockedSkins());
  const [showHelp, setShowHelp] = useState(false);

  const isLockedByTier = (skill) => {
    const pathSkills = SKILLS.filter(
      (s) => s.path === skill.path && (s.path !== 'skin' || s.skinId === skill.skinId)
    );
    if (skill.rarity === 'rare') {
      const basicSkill = pathSkills.find((s) => s.rarity === 'basic');
      return !basicSkill || !unlockedSkills.includes(basicSkill.id);
    }
    if (skill.rarity === 'epic') {
      const rareSkill = pathSkills.find((s) => s.rarity === 'rare');
      return !rareSkill || !unlockedSkills.includes(rareSkill.id);
    }
    return false;
  };

  const handleUnlock = (skill) => {
    if (isLockedByTier(skill)) return;
    if (skill.path === 'skin' && !ownedSkins.includes(skill.skinId)) return;

    if (feathers >= skill.cost && !unlockedSkills.includes(skill.id)) {
      playerStore.spendFeathers(skill.cost);
      playerStore.unlockSkill(skill.id);
      setFeathers(playerStore.getFeathers());
      setUnlockedSkills(playerStore.getSkills());
      audio.skillUnlock();
    }
  };

  const xpToNext = playerStore.getXPToNextLevel(level);
  const xpPct = Math.min(100, Math.round((xp / xpToNext) * 100));

  const paths = ['scout', 'tank', 'merchant'];
  const paidSkins = CHICKEN_SKINS.filter((s) => s.id !== 'classic');

  const rarityTiers = {
    basic: 'Tier 1',
    rare: 'Tier 2',
    epic: 'Tier 3',
  };

  const renderSkillNode = (skill) => {
    const isUnlocked = unlockedSkills.includes(skill.id);
    const tierLocked = !isUnlocked && isLockedByTier(skill);
    const skinLocked = skill.path === 'skin' && !ownedSkins.includes(skill.skinId);
    const isLocked = tierLocked || skinLocked;
    const canAfford = feathers >= skill.cost;

    const rarityClasses = {
      basic: 'text-emerald-200 border-emerald-400/40 bg-emerald-500/20',
      rare: 'text-sky-200 border-sky-400/40 bg-sky-500/20',
      epic: 'text-fuchsia-200 border-fuchsia-400/40 bg-fuchsia-500/20',
    };

    const lockText = skinLocked
      ? 'Need Skin'
      : skill.rarity === 'epic'
      ? 'Need Tier 2'
      : 'Need Tier 1';

    return (
      <div
        key={skill.id}
        className={`st-node ${isUnlocked ? 'st-node--unlocked' : ''}`}
        style={isLocked ? { opacity: 0.65 } : undefined}
      >
        <div
          className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border w-fit mb-1 tracking-wider ${
            rarityClasses[skill.rarity]
          }`}
        >
          {skill.rarity} • {rarityTiers[skill.rarity]}
        </div>
        <div className="st-node-icon">
          <SkillIconComponent icon={skill.icon} size={24} />
        </div>
        <div className="st-node-name flex items-center justify-center gap-1">
          {isLocked && !isUnlocked && <LockIcon size={12} className="text-secondary" />}
          <span>{skill.name}</span>
        </div>
        <div className="text-[11px] text-secondary mt-1 mb-2 min-h-[34px] leading-tight">
          {skill.description}
        </div>

        {isUnlocked ? (
          <div className="text-accent-green font-black text-xs mt-1 uppercase tracking-wide">
            UNLOCKED ✓
          </div>
        ) : (
          <button
            type="button"
            className="st-unlock-btn"
            onClick={() => handleUnlock(skill)}
            disabled={isLocked || !canAfford}
          >
            {isLocked ? (
              <span>{lockText}</span>
            ) : (
              <span className="flex items-center justify-center gap-1">
                <span>Unlock ({skill.cost}</span>
                <Sprite sheet="items" frame="feather" size={14} />
                <span>)</span>
              </span>
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="skill-tree-screen">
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
        title="SKILL TREE"
        onBack={onBack}
        showSeeds={false}
        onHelp={() => setShowHelp(true)}
      />

      <div className="st-header">
        <div className="st-player-info">
          <div className="text-primary font-black text-lg">Level {level}</div>
          <div className="st-xp-bar">
            <div className="st-xp-fill" style={{ width: `${xpPct}%` }} />
          </div>
          <div className="text-secondary text-[10px] font-bold mt-1 uppercase tracking-widest">
            {xp} / {xpToNext} XP ({xpPct}%)
          </div>
        </div>
        <div className="st-stat-badge">
          <Sprite sheet="items" frame="feather" size={22} />
          <span>{feathers}</span>
        </div>
      </div>

      <div className="text-center text-[11px] text-secondary px-5 mt-2 mb-3 leading-relaxed font-semibold">
        Earn Feathers from Level Ups, Lv.5/10 Milestones, Daily Wins, Endless, Eggs & 5★ Feats · Swipe →
      </div>

      <div className="st-path-container">
        {paths.map((pathId) => (
          <div key={pathId} className="st-path">
            <div className="st-path-title">{pathId} Path</div>
            <div className="st-nodes">
              {SKILLS.filter((s) => s.path === pathId).map((skill) => renderSkillNode(skill))}
            </div>
          </div>
        ))}

        <div className="mt-6 mb-2 pt-5 border-t border-white/15 text-center text-base font-black text-gold tracking-widest uppercase">
          Skin Exclusive Skills
        </div>

        {paidSkins.map((skin) => {
          const isSkinOwned = ownedSkins.includes(skin.id);
          return (
            <div key={skin.id} className="st-path mb-5">
              <div
                className="st-path-title flex items-center gap-2"
                style={{ opacity: isSkinOwned ? 1 : 0.6 }}
              >
                <ChickenSVG skinId={skin.id} size={26} />
                <span>{skin.name}</span>
                {!isSkinOwned && (
                  <span className="text-[10px] font-bold text-secondary normal-case">
                    (Unlock in Shop)
                  </span>
                )}
              </div>
              <div className="st-nodes">
                {SKILLS.filter((s) => s.path === 'skin' && s.skinId === skin.id).map((skill) =>
                  renderSkillNode(skill)
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Skill Tree Guide"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: 'Core Paths', text: 'Scout (vision & peeks), Tank (surviving hits), and Merchant (more seeds & discounts).' },
              { heading: 'Tier Progression', text: 'Unlock Tier 1 before Tier 2, and Tier 2 before Tier 3 in any branch.' },
              { heading: 'Skin Skills', text: 'Exclusive skills require owning that skin AND having it equipped during gameplay or Shopping.' },
              { heading: 'Feathers', text: 'Earned from Player Level Ups (+1, +2 every 5), Campaign Lv.5 milestones, Daily Wins, Endless Floor 10s, Hatchery Eggs, and 5★ Feats.' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
