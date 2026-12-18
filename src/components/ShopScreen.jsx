import { useState, useRef, useEffect } from 'react';
import { AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { playerStore } from '../store/playerStore';
import { CHICKEN_SKINS, TILE_STYLES, TRAIL_EFFECTS } from '../data/skins';
import { PETS } from '../data/pets';
import { PET_LEVEL_CAP, getPetAbilityPower } from '../data/economy';
import { audio } from '../audio/engine';
import TopBar from './TopBar';
import ChickenSVG from './ChickenSVG';
import PetSVG from './PetSVG';
import HelpModal from './HelpModal';
import { Sprite } from './Sprite';
import { FeatIcon, HubIcon, StarIcon, PawIcon, LockIcon, CheckIcon } from './Icons';

const TABS = [
  { id: 'skins', label: 'Skins', icon: FeatIcon },
  { id: 'tiles', label: 'Tiles', icon: HubIcon },
  { id: 'trails', label: 'Trails', icon: StarIcon },
  { id: 'pets', label: 'Pets', icon: PawIcon },
];

const STARS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${(i * 37.3 + 11) % 100}%`,
  top: `${(i * 53.7 + 7) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.27) % 3}s`,
  dur: `${1.6 + (i % 5) * 0.3}s`,
}));

function TilePreview({ style }) {
  return (
    <div className="sp-tile-preview">
      <div
        className="sp-tp-tile"
        style={{ background: style.hiddenColor, borderColor: style.borderColor }}
      >
        ?
      </div>
      <div
        className="sp-tp-tile"
        style={{ background: style.safeColor, borderColor: style.borderColor }}
      >
        1
      </div>
      <div
        className="sp-tp-tile"
        style={{ background: style.mineColor, borderColor: style.borderColor }}
      >
        <Sprite sheet="items" frame="tnt" size={18} />
      </div>
    </div>
  );
}

function TrailPreview({ trail }) {
  if (trail.id === 'none') {
    return <div className="sp-trail-preview sp-trail-none">None</div>;
  }

  return (
    <div className="sp-trail-preview">
      <div className="sp-trail-dots">
        {[0, 1, 2, 3, 4].map((i) => {
          const color = trail.particleColors[i % trail.particleColors.length];
          return (
            <div
              key={i}
              className="sp-trail-dot"
              style={{
                background: color,
                opacity: 1 - i * 0.14,
                width: `${16 - i * 2}px`,
                height: `${16 - i * 2}px`,
                animationDelay: `${i * 0.12}s`,
              }}
            />
          );
        })}
      </div>
    </div>
  );
}

function ActionBtn({ owned, equipped, price, discountedPrice, onPress, currentSeeds, allowToggle }) {
  const canAfford = currentSeeds >= discountedPrice;
  const hasDiscount = discountedPrice < price;

  if (equipped) {
    return (
      <button
        type="button"
        className="sp-btn sp-btn--equipped"
        onClick={allowToggle ? onPress : undefined}
        disabled={!allowToggle}
        aria-label={allowToggle ? 'Unequip' : 'Equipped'}
      >
        <CheckIcon size={16} />
        <span className="text-[11px] font-black">{allowToggle ? 'ON' : 'SET'}</span>
      </button>
    );
  }

  if (owned) {
    return (
      <button type="button" className="sp-btn sp-btn--equip" onClick={onPress}>
        Equip
      </button>
    );
  }

  if (!canAfford) {
    return (
      <button type="button" className="sp-btn sp-btn--locked" disabled>
        <span className="text-[9px] font-black opacity-80">NEED</span>
        <span className="flex items-center gap-1 text-xs font-black">
          {discountedPrice}
          <Sprite sheet="items" frame="seed" size={13} />
        </span>
      </button>
    );
  }

  return (
    <button type="button" className="sp-btn sp-btn--buy" onClick={onPress}>
      {hasDiscount && (
        <span className="text-[10px] line-through opacity-70 -mb-0.5">{price}</span>
      )}
      <div className="flex items-center gap-1">
        <Sprite sheet="items" frame="seed" size={14} />
        <span>{discountedPrice}</span>
      </div>
    </button>
  );
}

function RarityBadge({ rarity }) {
  if (!rarity) return null;
  const colors = {
    common: 'text-slate-200 border-slate-300/35 bg-slate-500/25',
    rare: 'text-sky-200 border-sky-400/40 bg-sky-500/25',
    epic: 'text-fuchsia-200 border-fuchsia-400/40 bg-fuchsia-500/25',
    legendary: 'text-amber-200 border-amber-400/50 bg-amber-500/25',
  };
  return (
    <div
      className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border w-fit mb-1 tracking-wider ${
        colors[rarity] || colors.common
      }`}
    >
      {rarity}
    </div>
  );
}

export default function ShopScreen({ onBack }) {
  const [tab, setTab] = useState('skins');
  const [seeds, setSeeds] = useState(gameStore.getSeeds());
  const [unlockedSkins, setUS] = useState(gameStore.getUnlockedSkins());
  const [unlockedTiles, setUT] = useState(gameStore.getUnlockedTiles());
  const [unlockedTrails, setUTr] = useState(gameStore.getUnlockedTrails());
  const [unlockedPets, setUP] = useState(gameStore.getUnlockedPets());
  const [equippedSkin, setES] = useState(gameStore.getEquippedSkin());
  const [equippedTile, setETile] = useState(gameStore.getEquippedTile());
  const [equippedTrail, setETrail] = useState(gameStore.getEquippedTrail());
  const [equippedPet, setEPet] = useState(gameStore.getEquippedPet());
  const [toast, setToast] = useState('');
  const [showHelp, setShowHelp] = useState(false);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const unlockedSkills = playerStore.getSkills();
  const hasDiscount = unlockedSkills.includes('shop_discount');
  const hasRoyalCrown = unlockedSkills.includes('royal_golden_crown') && equippedSkin === 'royal';
  const finalDiscount = hasRoyalCrown ? 0.2 : hasDiscount ? 0.1 : 0;

  const buildings = gameStore.getBuildings();
  const playgroundLvl = buildings.playground || 0;

  const refresh = () => {
    setSeeds(gameStore.getSeeds());
    setUS(gameStore.getUnlockedSkins());
    setUT(gameStore.getUnlockedTiles());
    setUTr(gameStore.getUnlockedTrails());
    setUP(gameStore.getUnlockedPets());
    setES(gameStore.getEquippedSkin());
    setETile(gameStore.getEquippedTile());
    setETrail(gameStore.getEquippedTrail());
    setEPet(gameStore.getEquippedPet());
  };

  const showToast = (msg) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(msg);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToast('');
    }, 2000);
  };

  const getPrice = (originalPrice) => Math.floor(originalPrice * (1 - finalDiscount));

  const buySkin = (skin) => {
    if (unlockedSkins.includes(skin.id)) {
      if (equippedSkin === skin.id) return;
      gameStore.setEquippedSkin(skin.id);
      setES(skin.id);
      showToast(`Equipped ${skin.name}!`);
    } else {
      const price = getPrice(skin.price);
      if (gameStore.spendSeeds(price)) {
        gameStore.unlockSkin(skin.id);
        gameStore.setEquippedSkin(skin.id);
        refresh();
        audio.purchase();
        showToast(`Unlocked ${skin.name}!`);
      } else {
        showToast('Not enough seeds!');
      }
    }
  };

  const buyTile = (style) => {
    if (unlockedTiles.includes(style.id)) {
      if (equippedTile === style.id) return;
      gameStore.setEquippedTile(style.id);
      setETile(style.id);
      showToast(`Equipped ${style.name}!`);
    } else {
      const price = getPrice(style.price);
      if (gameStore.spendSeeds(price)) {
        gameStore.unlockTile(style.id);
        gameStore.setEquippedTile(style.id);
        refresh();
        audio.purchase();
        showToast(`Unlocked ${style.name}!`);
      } else {
        showToast('Not enough seeds!');
      }
    }
  };

  const buyTrail = (trail) => {
    if (unlockedTrails.includes(trail.id)) {
      if (equippedTrail === trail.id) return;
      gameStore.setEquippedTrail(trail.id);
      setETrail(trail.id);
      showToast(`Equipped ${trail.name}!`);
    } else {
      const price = getPrice(trail.price);
      if (gameStore.spendSeeds(price)) {
        gameStore.unlockTrail(trail.id);
        gameStore.setEquippedTrail(trail.id);
        refresh();
        audio.purchase();
        showToast(`Unlocked ${trail.name}!`);
      } else {
        showToast('Not enough seeds!');
      }
    }
  };

  const buyPet = (pet) => {
    if (unlockedPets.includes(pet.id)) {
      const unequip = equippedPet === pet.id;
      const next = unequip ? null : pet.id;
      gameStore.setEquippedPet(next);
      setEPet(next);
      showToast(unequip ? 'Pet unequipped!' : `Equipped ${pet.name}!`);
    } else {
      const price = getPrice(pet.price);
      if (gameStore.spendSeeds(price)) {
        gameStore.unlockPet(pet.id, { fromShop: true });
        gameStore.setEquippedPet(pet.id);
        refresh();
        audio.purchase();
        showToast(`Unlocked ${pet.name}!`);
      } else {
        showToast('Not enough seeds!');
      }
    }
  };

  return (
    <div className="shop-screen">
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

      <TopBar title="SHOP" onBack={onBack} seeds={seeds} onHelp={() => setShowHelp(true)} />

      {toast && <div className="sp-toast">{toast}</div>}

      <div className="sp-tabs">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              type="button"
              key={t.id}
              className={`sp-tab ${tab === t.id ? 'sp-tab--active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              <span className="sp-tab-icon">
                <Icon size={17} />
              </span>
              <span className="sp-tab-label">{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="sp-list">
        {tab === 'skins' &&
          CHICKEN_SKINS.map((skin) => {
            const owned = unlockedSkins.includes(skin.id);
            const equipped = equippedSkin === skin.id;

            let rarity = 'common';
            if (skin.price >= 8000) rarity = 'legendary';
            else if (skin.price >= 2800) rarity = 'epic';
            else if (skin.price >= 1200) rarity = 'rare';

            return (
              <div key={skin.id} className={`sp-card ${equipped ? 'sp-card--equipped' : ''}`}>
                {!owned && (
                  <div className="absolute top-2 right-2.5 opacity-60">
                    <LockIcon size={13} className="text-secondary" />
                  </div>
                )}
                <div className="sp-card-art">
                  <ChickenSVG
                    skinId={skin.id}
                    mood={equipped ? 'happy' : 'normal'}
                    size={72}
                    focus={equipped ? 'right' : null}
                  />
                </div>
                <div className="sp-card-info">
                  <RarityBadge rarity={rarity} />
                  <div className="sp-card-name">{skin.name}</div>
                  <div className="sp-card-desc">{skin.description}</div>
                  {equipped && (
                    <div className="sp-equipped-badge flex items-center gap-1">
                      <CheckIcon size={12} />
                      <span>Equipped</span>
                    </div>
                  )}
                </div>
                <ActionBtn
                  owned={owned}
                  equipped={equipped}
                  price={skin.price}
                  discountedPrice={getPrice(skin.price)}
                  onPress={() => buySkin(skin)}
                  currentSeeds={seeds}
                  allowToggle={false}
                />
              </div>
            );
          })}

        {tab === 'tiles' &&
          TILE_STYLES.map((style) => {
            const owned = unlockedTiles.includes(style.id);
            const equipped = equippedTile === style.id;
            return (
              <div key={style.id} className={`sp-card ${equipped ? 'sp-card--equipped' : ''}`}>
                {!owned && (
                  <div className="absolute top-2 right-2.5 opacity-60">
                    <LockIcon size={13} className="text-secondary" />
                  </div>
                )}
                <TilePreview style={style} />
                <div className="sp-card-info">
                  <div className="sp-card-name">{style.name}</div>
                  {equipped && (
                    <div className="sp-equipped-badge flex items-center gap-1">
                      <CheckIcon size={12} />
                      <span>Equipped</span>
                    </div>
                  )}
                </div>
                <ActionBtn
                  owned={owned}
                  equipped={equipped}
                  price={style.price}
                  discountedPrice={getPrice(style.price)}
                  onPress={() => buyTile(style)}
                  currentSeeds={seeds}
                  allowToggle={false}
                />
              </div>
            );
          })}

        {tab === 'trails' &&
          TRAIL_EFFECTS.map((trail) => {
            const owned = unlockedTrails.includes(trail.id);
            const equipped = equippedTrail === trail.id;
            return (
              <div key={trail.id} className={`sp-card ${equipped ? 'sp-card--equipped' : ''}`}>
                {!owned && (
                  <div className="absolute top-2 right-2.5 opacity-60">
                    <LockIcon size={13} className="text-secondary" />
                  </div>
                )}
                <TrailPreview trail={trail} />
                <div className="sp-card-info">
                  <div className="sp-card-name">{trail.name}</div>
                  <div className="sp-card-desc">{trail.description}</div>
                  {equipped && (
                    <div className="sp-equipped-badge flex items-center gap-1">
                      <CheckIcon size={12} />
                      <span>Equipped</span>
                    </div>
                  )}
                </div>
                <ActionBtn
                  owned={owned}
                  equipped={equipped}
                  price={trail.price}
                  discountedPrice={getPrice(trail.price)}
                  onPress={() => buyTrail(trail)}
                  currentSeeds={seeds}
                  allowToggle={false}
                />
              </div>
            );
          })}

        {tab === 'pets' &&
          PETS.map((pet) => {
            const owned = unlockedPets.includes(pet.id);
            const equipped = equippedPet === pet.id;
            const petLvl = Math.min(PET_LEVEL_CAP, gameStore.getPetLevels()[pet.id] || 1);
            const pPower = getPetAbilityPower(playgroundLvl, petLvl);

            let bonusSummary = pet.bonusLabel;
            if (pet.bonus === 'seed_bonus') bonusSummary = `+${Math.round(pet.bonusVal * pPower * 100)}% seeds`;
            else if (pet.bonus === 'time_bonus') bonusSummary = `+${Math.round(pet.bonusVal * pPower)}s start time`;
            else if (pet.bonus === 'reveal_bonus') bonusSummary = `${Math.round(pet.bonusVal * pPower * 100)}% reveal chance`;
            else if (pet.bonus === 'safe_reveal') bonusSummary = `Reveals ${Math.floor(pet.bonusVal * pPower)} safe tile(s)`;
            else if (pet.bonus === 'mine_skip') bonusSummary = `1 mine skip per ${Math.max(2, Math.round(pet.bonusVal / Math.max(1, pPower)))} lvls`;

            return (
              <div key={pet.id} className={`sp-card ${equipped ? 'sp-card--equipped' : ''}`}>
                {!owned && (
                  <div className="absolute top-2 right-2.5 opacity-60">
                    <LockIcon size={13} className="text-secondary" />
                  </div>
                )}
                <div className="sp-card-art">
                  <PetSVG petId={pet.id} size={70} mood={equipped ? 'happy' : 'normal'} />
                </div>
                <div className="sp-card-info">
                  <RarityBadge rarity={pet.rarity} />
                  <div className="sp-card-name">
                    {pet.name} {owned ? `Lv.${petLvl}${petLvl >= PET_LEVEL_CAP ? ' MAX' : ''}` : ''}
                  </div>
                  <div className="sp-card-desc">{pet.description}</div>
                  <div className="flex items-center gap-1 text-[11px] font-bold text-accent-blue mt-1">
                    <StarIcon size={12} />
                    <span>{bonusSummary}</span>
                  </div>
                  {equipped && (
                    <div className="sp-equipped-badge flex items-center gap-1 mt-1">
                      <CheckIcon size={12} />
                      <span>Equipped</span>
                    </div>
                  )}
                </div>
                <ActionBtn
                  owned={owned}
                  equipped={equipped}
                  price={pet.price}
                  discountedPrice={getPrice(pet.price)}
                  onPress={() => buyPet(pet)}
                  currentSeeds={seeds}
                  allowToggle={true}
                />
              </div>
            );
          })}
      </div>

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Shop Guide"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: 'Skins', text: 'Play Store chicken skins — Space, Ninja, Royal, and Ghost each unlock exclusive passive skills in the Skill Tree!' },
              { heading: 'Tiles', text: 'Customizes the look of your minefield tiles visually — Campaign biomes cycle on their own!' },
              { heading: 'Trails', text: 'Leaves animated sparkles, rainbows, blossoms, bubbles, or notes as you hop.' },
              { heading: 'Pets', text: 'Companions follow behind your chicken and give real gameplay bonuses. Upgrade them with Blue Eggs!' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
