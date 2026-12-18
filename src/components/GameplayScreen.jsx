import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { playerStore } from '../store/playerStore';
import { audio } from '../audio/engine';
import { CHICKEN_SKINS, TILE_STYLES, TRAIL_EFFECTS } from '../data/skins';
import { PETS } from '../data/pets';
import { BIOMES, getCampaignBiome } from '../data/biomes';
import { MUTATORS } from '../data/mutators';
import {
  computeLevelClearReward,
  getPetAbilityPower,
  getPlaygroundStartPowerupChance,
  getTileSeedValue,
} from '../data/economy';
import ChickenSVG from './ChickenSVG';
import PetSVG from './PetSVG';
import TopBar from './TopBar';
import GameOverModal from './GameOverModal';
import LevelClearModal from './LevelClearModal';
import HelpModal from './HelpModal';
import { Sprite } from './Sprite';
import {
  AlertIcon,
  CheckIcon,
  FlameIcon,
  FoxIcon,
  ScrambleIcon,
  PlayIcon,
  DailyIcon,
  GemIcon,
  ClockIcon,
  MineIcon,
  RevealIcon,
  SkullIcon,
  SmokeIcon,
  SlowMoIcon,
} from './Icons';

function MutatorIcon({ icon, size = 22 }) {
  const map = {
    '💔': SkullIcon,
    '⚡': ClockIcon,
    '💣': MineIcon,
    '🙈': RevealIcon,
    '🧊': SlowMoIcon,
    '💎': GemIcon,
  };
  const Icon = map[icon];
  if (Icon) return <Icon size={size} className="text-gold" />;
  return <span style={{ fontSize: size }}>{icon}</span>;
}

const ADJ_COLORS = {
  1: '#38BDF8',
  2: '#4ADE80',
  3: '#F87171',
  4: '#C084FC',
  5: '#FB923C',
  6: '#2DD4BF',
  7: '#F472B6',
  8: '#FACC15',
};

function computeAdjMines(tiles, rows, cols) {
  const gridMap = new Map();
  for (let i = 0; i < tiles.length; i += 1) {
    const t = tiles[i];
    gridMap.set(`${t.r},${t.c}`, t);
  }
  return tiles.map((tile) => {
    let count = 0;
    for (let dr = -1; dr <= 1; dr += 1) {
      for (let dc = -1; dc <= 1; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = tile.r + dr;
        const nc = tile.c + dc;
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
          const nb = gridMap.get(`${nr},${nc}`);
          if (nb && nb.isMine) count += 1;
        }
      }
    }
    return { ...tile, adjMines: count };
  });
}

// ─── DAILY CONFIG ──────────────────────────────────────────────
function getDailyConfig(dateString) {
  let seed = dateString
    .split('')
    .reduce((a, b) => {
      const next = (a << 5) - a + b.charCodeAt(0);
      return next & next;
    }, 0);

  const sRandom = () => {
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };

  const mutatorCount = Math.floor(sRandom() * 3) + 1;
  const shuffledMutators = [...MUTATORS].sort(() => sRandom() - 0.5);
  const activeMutators = shuffledMutators.slice(0, mutatorCount);

  const lockedPet = PETS[Math.floor(sRandom() * PETS.length)];
  const lockedSkin = CHICKEN_SKINS[Math.floor(sRandom() * CHICKEN_SKINS.length)];
  const diffOffset = Math.floor(sRandom() * 13) - 4;

  return { activeMutators, lockedPet, lockedSkin, diffOffset };
}

// ─── DIFFICULTY CONFIG ───────────────────────────────────────────
function getDifficultyConfig(level) {
  let mineRate;
  const timerSpeed = 1.0;
  let obstacleFreq;
  if (level <= 5) {
    mineRate = 0.2;
    obstacleFreq = 0;
  } else if (level <= 10) {
    mineRate = 0.3;
    obstacleFreq = 0.28;
  } else if (level <= 15) {
    mineRate = 0.38;
    obstacleFreq = 0.45;
  } else if (level <= 20) {
    mineRate = 0.46;
    obstacleFreq = 0.65;
  } else {
    mineRate = 0.54;
    obstacleFreq = 0.85;
  }
  const rows = Math.min(6 + Math.floor(level / 4), 10);
  const cols = Math.min(6 + Math.floor(level / 6), 9);
  const boardSteps = rows + cols - 2;
  const timerMax = Math.round(
    Math.min(44, Math.max(28, 22 + boardSteps * 1.15 - Math.min(4, level * 0.08)))
  );
  return { mineRate, timerSpeed, rows, cols, timerMax, obstacleFreq };
}

// ─── GRID GENERATION ─────────────────────────────────────────────
function generateGrid(rows, cols, mineRate, level, isDaily, activeMutators = []) {
  let seed = 12345;
  if (isDaily) {
    const today = new Date().toDateString();
    seed = today
      .split('')
      .reduce((a, b) => {
        const next = (a << 5) - a + b.charCodeAt(0);
        return next & next;
      }, 0);
  }

  const sRandom = () => {
    if (!isDaily) return Math.random();
    const x = Math.sin(seed++) * 10000;
    return x - Math.floor(x);
  };

  const corners = [
    { startR: rows - 1, startC: 0, checkpointR: 0, checkpointC: cols - 1 },
    { startR: rows - 1, startC: cols - 1, checkpointR: 0, checkpointC: 0 },
    { startR: 0, startC: 0, checkpointR: rows - 1, checkpointC: cols - 1 },
    { startR: 0, startC: cols - 1, checkpointR: rows - 1, checkpointC: 0 },
  ];
  const layoutIdx = isDaily
    ? Math.floor(sRandom() * corners.length)
    : Math.max(0, level - 1) % corners.length;
  const { startR, startC, checkpointR, checkpointC } = corners[layoutIdx];

  const tiles = [];
  const powerupCount = activeMutators.includes('fragile') ? 0 : Math.max(1, Math.floor(level / 3));
  const powerupTypes = ['shield', 'slowmo', 'reveal', 'doublescore', 'magnet'];
  const fakeSafeCount = level >= 8 ? Math.floor(level / 8) : 0;
  const seedCount = Math.max(2, Math.floor(rows * cols * 0.1));

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      tiles.push({
        r,
        c,
        isMine: false,
        isSafe: true,
        isCheckpoint: r === checkpointR && c === checkpointC,
        isStart: r === startR && c === startC,
        state: 'hidden',
        powerup: null,
        hasSeed: false,
        isFakeSafe: false,
        adjMines: 0,
      });
    }
  }

  // Biased random walk guarantees at least one solvable path
  const pathTiles = new Set();
  let currR = startR;
  let currC = startC;
  pathTiles.add(`${currR},${currC}`);
  while (currR !== checkpointR || currC !== checkpointC) {
    const moves = [];
    if (currR > 0) moves.push([-1, 0]);
    if (currC < cols - 1) moves.push([0, 1]);
    if (currR < rows - 1) moves.push([1, 0]);
    if (currC > 0) moves.push([0, -1]);

    const biasedMoves = [];
    moves.forEach((m) => {
      const nr = currR + m[0];
      const nc = currC + m[1];
      const distPrev = Math.abs(currR - checkpointR) + Math.abs(currC - checkpointC);
      const distNext = Math.abs(nr - checkpointR) + Math.abs(nc - checkpointC);
      if (distNext < distPrev) {
        biasedMoves.push(m, m, m);
      } else if (!pathTiles.has(`${nr},${nc}`)) {
        biasedMoves.push(m);
      }
    });

    const move =
      biasedMoves.length > 0
        ? biasedMoves[Math.floor(sRandom() * biasedMoves.length)]
        : moves[Math.floor(sRandom() * moves.length)];
    currR = Math.max(0, Math.min(rows - 1, currR + move[0]));
    currC = Math.max(0, Math.min(cols - 1, currC + move[1]));
    pathTiles.add(`${currR},${currC}`);
  }

  const offPathCandidates = tiles.filter(
    (t) => !t.isCheckpoint && !t.isStart && !pathTiles.has(`${t.r},${t.c}`)
  );
  const shuffledOffPath = [...offPathCandidates].sort(() => sRandom() - 0.5);
  const mineCount = Math.min(offPathCandidates.length, Math.floor((rows * cols - 2) * mineRate));

  shuffledOffPath.slice(0, mineCount).forEach((t) => {
    const tile = tiles.find((x) => x.r === t.r && x.c === t.c);
    if (tile) {
      tile.isMine = true;
      tile.isSafe = false;
    }
  });

  // fakeSafe mines are also strictly off-path & shuffled so safe path stays 100% solvable
  const fakeCandidates = shuffledOffPath.slice(mineCount);
  fakeCandidates.slice(0, fakeSafeCount).forEach((t) => {
    const tile = tiles.find((x) => x.r === t.r && x.c === t.c);
    if (tile) {
      tile.isFakeSafe = true;
      tile.isMine = true;
      tile.isSafe = false;
    }
  });

  const safeTilesForPowerup = tiles.filter((t) => !t.isMine && !t.isCheckpoint && !t.isStart);
  safeTilesForPowerup
    .sort(() => sRandom() - 0.5)
    .slice(0, powerupCount)
    .forEach((t, i) => {
      const tile = tiles.find((x) => x.r === t.r && x.c === t.c);
      if (tile) tile.powerup = powerupTypes[i % powerupTypes.length];
    });

  const remainingSafe = tiles.filter((t) => !t.isMine && !t.isCheckpoint && !t.isStart && !t.powerup);
  remainingSafe
    .sort(() => sRandom() - 0.5)
    .slice(0, seedCount)
    .forEach((t) => {
      const tile = tiles.find((x) => x.r === t.r && x.c === t.c);
      if (tile) tile.hasSeed = true;
    });

  const checkpoint = tiles.find((t) => t.isCheckpoint);
  if (checkpoint) checkpoint.state = 'checkpoint';

  const start = tiles.find((t) => t.isStart);
  if (start) start.state = 'revealed';

  return {
    tiles: computeAdjMines(tiles, rows, cols),
    startR,
    startC,
    checkpointR,
    checkpointC,
  };
}

// ─── TRAIL PARTICLE ──────────────────────────────────────────────
function TrailParticle({ x, y, trailId, index, total, particleIndex = 0 }) {
  const trailData = TRAIL_EFFECTS.find((t) => t.id === trailId);
  const colors = trailData?.particleColors || ['#FFD700', '#FFF'];
  const color = colors[(index + particleIndex) % colors.length];

  const isSparkle = trailId === 'sparkle';
  const isRainbow = trailId === 'rainbow';
  const isBubble = trailId === 'bubble';
  const isFlower = trailId === 'flower';
  const isMusic = trailId === 'music';

  const ageFactor = Math.max(0.2, index / (total || 1));
  const opacity = Math.max(0, ageFactor * 0.85);
  const baseSize = isFlower || isMusic ? 15 : isBubble ? 13 : 10;
  const size = baseSize * ageFactor;
  const rotation = (index * 20 + particleIndex * 45) % 360;

  let content = null;
  let customStyle = {};

  if (isFlower) {
    content = (
      <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: 'none', stroke: color, strokeWidth: 1.8 }}>
        <path d="M12 2 Q12 12 2 12 Q12 12 12 22 Q12 12 22 12 Q12 12 12 2 Z" />
      </svg>
    );
    customStyle = { background: 'none', transform: `rotate(${rotation}deg)` };
  } else if (isMusic) {
    content = (
      <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: 'none', stroke: color, strokeWidth: 2 }}>
        <path d="M9 17 V3 M6 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0 M9 7 C14 7 15 3 15 3" />
      </svg>
    );
    customStyle = { background: 'none', transform: `rotate(${rotation}deg)` };
  } else if (isSparkle) {
    content = (
      <svg viewBox="0 0 24 24" style={{ width: size, height: size, fill: '#FFF176' }}>
        <polygon points="12,2 14,10 22,12 14,14 12,22 10,14 2,12 10,10" />
      </svg>
    );
    customStyle = { background: 'none', transform: `rotate(${rotation}deg)` };
  } else if (isBubble) {
    customStyle = {
      background: 'rgba(255,255,255,0.18)',
      border: `1.5px solid ${color}`,
    };
  } else if (isRainbow) {
    customStyle = {
      background: color,
      boxShadow: `0 0 8px ${color}`,
    };
  } else {
    customStyle = { background: color };
  }

  return (
    <div
      className={`trail-particle trail-particle--${trailId}`}
      style={{
        left: `${x}%`,
        top: `${y}%`,
        opacity,
        width: size,
        height: size,
        borderRadius: isMusic || isFlower || isSparkle ? '0' : '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        pointerEvents: 'none',
        ...customStyle,
      }}
    >
      {content}
    </div>
  );
}

// ─── CHICKEN COMPONENT ─────────────────────────
function Chicken({ skin, animState, position, cellW, cellH, gap = 3, isMagnetActive, skinSkillAnim, tiles = [] }) {
  const pixelX = position.c * (cellW + gap) + cellW / 2;
  const pixelY = position.r * (cellH + gap) + cellH / 2;

  const [trail, setTrail] = useState(null);
  const [focus, setFocus] = useState(null);
  const prevPosRef = useRef(position);
  const focusTimeoutRef = useRef(null);

  useEffect(() => {
    if (prevPosRef.current.r !== position.r || prevPosRef.current.c !== position.c) {
      setTrail({ r: prevPosRef.current.r, c: prevPosRef.current.c, key: Date.now() });

      if (position.r < prevPosRef.current.r) setFocus('up');
      else if (position.r > prevPosRef.current.r) setFocus('down');
      else if (position.c < prevPosRef.current.c) setFocus('left');
      else if (position.c > prevPosRef.current.c) setFocus('right');

      if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
      focusTimeoutRef.current = setTimeout(() => setFocus(null), 320);
      prevPosRef.current = position;
    }
  }, [position]);

  useEffect(() => {
    return () => {
      if (focusTimeoutRef.current) clearTimeout(focusTimeoutRef.current);
    };
  }, []);

  const isDangerNear = useMemo(() => {
    if (animState === 'explode' || animState === 'death' || animState === 'celebrate') return false;
    return tiles.some(
      (t) =>
        t.isMine &&
        t.state === 'hidden' &&
        Math.abs(t.r - position.r) <= 1 &&
        Math.abs(t.c - position.c) <= 1
    );
  }, [tiles, position, animState]);

  const mood =
    animState === 'explode' || animState === 'death'
      ? 'sad'
      : isDangerNear
      ? 'scared'
      : animState === 'celebrate'
      ? 'happy'
      : animState === 'moving'
      ? 'moving'
      : 'normal';

  const size = Math.round(Math.min(cellW, cellH) * 1.08);

  let animClass = '';
  if (animState === 'normal' || animState === 'idle') animClass = isDangerNear ? 'anim-shiver' : '';
  else if (animState === 'explode' || animState === 'death') animClass = 'anim-death';
  else if (animState === 'celebrate') animClass = 'anim-celebrate';
  else if (animState === 'moving' || animState === 'walk') animClass = 'anim-moving';

  const skillClass = skinSkillAnim ? `anim-${skinSkillAnim.replace(/_/g, '-')}` : '';
  const skinClass = `skin-${skin}`;

  return (
    <>
      {skin === 'space' && trail && (
        <div
          key={trail.key}
          className="space-star-trail"
          style={{
            left: trail.c * (cellW + gap) + cellW / 2,
            top: trail.r * (cellH + gap) + cellH / 2,
            transform: 'translate(-50%, -50%)',
          }}
        >
          ✦
        </div>
      )}
      {skin === 'ninja' && trail && (
        <div
          key={trail.key}
          className="ninja-ghost-trail"
          style={{
            left: trail.c * (cellW + gap) + cellW / 2,
            top: trail.r * (cellH + gap) + cellH / 2,
            transform: 'translate(-50%, -50%)',
          }}
        >
          <ChickenSVG skinId={skin} mood="normal" size={size} />
        </div>
      )}
      <div
        className={`chicken-entity ${skinClass} ${skillClass}`}
        style={{
          position: 'absolute',
          left: pixelX,
          top: pixelY,
          transform: 'translate(-50%, -50%)',
          zIndex: 20,
          transition: 'left 0.16s ease, top 0.16s ease',
          pointerEvents: 'none',
          filter:
            animState === 'explode' || animState === 'death'
              ? 'drop-shadow(0 0 10px #FF4500)'
              : 'drop-shadow(0 4px 6px rgba(0,0,0,0.45))',
        }}
      >
        <ChickenSVG skinId={skin} mood={mood} size={size} animClass={animClass} focus={focus} />
        {animState === 'shield' && <div className="shield-bubble" />}
        {isMagnetActive && <div className="magnet-pulse" />}

        {skin === 'royal' && (
          <>
            <div className="royal-sparkle s1">✦</div>
            <div className="royal-sparkle s2">✦</div>
            <div className="royal-sparkle s3">✦</div>
          </>
        )}
        {skinSkillAnim === 'ninja_shadow_step' && (
          <div className="ninja-smoke flex items-center justify-center">
            <SmokeIcon size={18} className="text-slate-200" />
          </div>
        )}
        {skinSkillAnim === 'ghost_phase_through' && <div className="ghost-ripple" />}
        {skinSkillAnim === 'royal_decree' &&
          Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="royal-coin"
              style={{
                '--dx': `${Math.cos((i * 72 * Math.PI) / 180) * 36}px`,
                '--dy': `${Math.sin((i * 72 * Math.PI) / 180) * 36}px`,
              }}
            >
              <Sprite sheet="items" frame="seed" size={16} />
            </div>
          ))}
      </div>
    </>
  );
}

// ─── PET COMPONENT ──────────────────────────────────────────────
function Pet({ petId, position, cellW, cellH, gap = 3, animClass, mood }) {
  const pet = PETS.find((p) => p.id === petId);
  if (!pet) return null;

  const centerX = position.c * (cellW + gap) + cellW / 2;
  const centerY = position.r * (cellH + gap) + cellH / 2;
  const isNearTop = position.r < 2;

  const petX = centerX + cellW * 0.36;
  const petY = isNearTop ? centerY + cellH * 0.28 : centerY - cellH * 0.28;

  return (
    <div
      className="pet-entity"
      style={{
        position: 'absolute',
        left: petX,
        top: petY,
        zIndex: 19,
        transition: 'all 0.5s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
        pointerEvents: 'none',
        transform: 'translate(-50%, -50%)',
        width: Math.max(20, cellW * 0.48),
        height: Math.max(20, cellH * 0.48),
      }}
    >
      <PetSVG petId={petId} size="100%" animClass={animClass} mood={mood} />
    </div>
  );
}

// ─── POWERUP SPRITE MAPPING ──────────────────────────────────────
function getPowerupIcon(type, size = 24) {
  const spriteMap = {
    shield: 'shield',
    slowmo: 'slowmo',
    reveal: 'reveal',
    doublescore: 'doublescore',
    magnet: 'magnet',
    golden_seed: 'golden_seed',
  };
  if (spriteMap[type]) {
    return <Sprite sheet="items" frame={spriteMap[type]} size={size} />;
  }
  return <Sprite sheet="items" frame="doublescore" size={size} />;
}

// ─── TILE COMPONENT ──────────────────────────────────────────────
function Tile({ tile, tileStyle, isAdjacent, isWarpTarget, onTap, onLongPress, cellW, cellH, showShadow, isFoggy, isCurrent }) {
  const styleData = TILE_STYLES.find((s) => s.id === tileStyle) || TILE_STYLES[0];
  const pressTimer = useRef(null);
  const isLongPress = useRef(false);
  const pointerOrigin = useRef(null);
  const cancelledByMove = useRef(false);

  const clearTimer = () => {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };

  useEffect(() => {
    return clearTimer;
  }, []);

  const onPointerDown = (e) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearTimer();
    isLongPress.current = false;
    cancelledByMove.current = false;
    pointerOrigin.current = { x: e.clientX, y: e.clientY };
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null;
      isLongPress.current = true;
      onLongPress(tile);
    }, 300);
  };

  const onPointerMove = (e) => {
    if (!pointerOrigin.current) return;
    const dx = e.clientX - pointerOrigin.current.x;
    const dy = e.clientY - pointerOrigin.current.y;
    if (Math.hypot(dx, dy) > 10) {
      cancelledByMove.current = true;
      clearTimer();
    }
  };

  const onPointerUp = () => {
    clearTimer();
    pointerOrigin.current = null;
    if (!isLongPress.current && !cancelledByMove.current) {
      onTap(tile);
    }
  };

  const iconSize = Math.max(18, Math.round(Math.min(cellW, cellH) * 0.56));

  let bg = styleData.hiddenColor;
  let lipColor = styleData.hiddenLip || styleData.borderColor;
  let content = null;
  let extraClass = '';

  if (tile.state === 'checkpoint') {
    bg = isFoggy ? styleData.hiddenColor : 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)';
    lipColor = isFoggy ? styleData.borderColor : '#92400E';
    content = isFoggy ? '?' : <Sprite sheet="items" frame="flag" size={iconSize + 4} />;
    extraClass = isFoggy ? 'tile-hidden tile-foggy' : 'tile-checkpoint';
  } else if (tile.state === 'hidden') {
    bg = `linear-gradient(180deg, ${styleData.hiddenTop || styleData.hiddenColor} 0%, ${styleData.hiddenColor} 100%)`;
    if (isFoggy) {
      content = <span className="opacity-45">?</span>;
    } else if (tile.powerup) {
      content = <div className="tile-powerup-float">{getPowerupIcon(tile.powerup, iconSize)}</div>;
    } else {
      content = <span className="opacity-45">·</span>;
    }
    extraClass = `tile-hidden ${tile.powerup && !isFoggy ? 'tile-powerup-glow' : ''} ${
      isAdjacent ? 'tile-adjacent tile-adjacent-pulse' : ''
    } ${isFoggy ? 'tile-foggy' : ''}`;
  } else if (tile.state === 'revealed') {
    bg = `linear-gradient(180deg, ${styleData.safeTop || styleData.safeColor} 0%, ${styleData.safeColor} 100%)`;
    lipColor = '#14532D';
    if (tile.powerup) {
      content = getPowerupIcon(tile.powerup, iconSize);
    } else if (tile.hasSeed) {
      content = <Sprite sheet="items" frame="seed" size={iconSize} />;
    } else if (tile.adjMines > 0) {
      content = (
        <span
          className="tile-adj-num"
          style={{
            color: ADJ_COLORS[tile.adjMines] || '#FFF',
            fontSize: `${Math.max(14, Math.round(Math.min(cellW, cellH) * 0.48))}px`,
          }}
        >
          {tile.adjMines}
        </span>
      );
    } else {
      content = <CheckIcon size={Math.max(14, Math.round(iconSize * 0.72))} className="text-white/65 mx-auto" />;
    }
    extraClass = `tile-revealed tile-3d-flip ${isWarpTarget ? 'tile-warp-target' : ''}`;
  } else if (tile.state === 'mine') {
    bg = `linear-gradient(180deg, #DC2626 0%, ${styleData.mineColor} 100%)`;
    lipColor = '#450A0A';
    content = <Sprite sheet="items" frame="tnt" size={iconSize + 2} />;
    extraClass = 'tile-mine tile-shake';
  } else if (tile.state === 'peeked') {
    const looksLikeMine =
      tile.peekedByReveal || tile.peekedBySkill || tile.peekedByGhost
        ? tile.isMine
        : tile.isMine && !tile.isFakeSafe;
    bg = looksLikeMine
      ? 'linear-gradient(180deg, #EF4444 0%, #B91C1C 100%)'
      : 'linear-gradient(180deg, #4ADE80 0%, #16A34A 100%)';
    lipColor = looksLikeMine ? '#7F1D1D' : '#14532D';
    content = looksLikeMine ? (
      <Sprite sheet="items" frame="bomb" size={iconSize} />
    ) : (
      <CheckIcon size={Math.max(14, Math.round(iconSize * 0.72))} className="text-white mx-auto" />
    );
    extraClass = 'tile-peeked tile-3d-flip';
  }

  return (
    <div
      className={`game-tile ${extraClass} ${isCurrent ? 'tile-current' : ''}`}
      style={{
        width: cellW,
        height: cellH,
        background: bg,
        border: `2px solid ${styleData.borderColor}`,
        borderBottom: `4px solid ${lipColor}`,
        position: 'relative',
        touchAction: 'none',
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={clearTimer}
      onPointerLeave={clearTimer}
    >
      <span className="tile-content">{content}</span>
      {showShadow && !isFoggy && (
        <div
          style={{
            position: 'absolute',
            inset: '4px',
            background: 'radial-gradient(circle, rgba(239,68,68,0.32) 0%, rgba(0,0,0,0.22) 70%)',
            borderRadius: '50%',
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  );
}

// ─── OBSTACLE OVERLAY ────────────────────────────────────────────
function ObstacleOverlay({ obstacle, onDone }) {
  useEffect(() => {
    if (!obstacle) return undefined;
    const t = setTimeout(onDone, 2200);
    return () => clearTimeout(t);
  }, [obstacle, onDone]);

  if (!obstacle) return null;
  const msgs = {
    thief: { icon: <FoxIcon size={38} className="text-amber-300 mx-auto" />, text: 'THIEF FOX!', sub: 'Swiped a buff or shaved -1.5s!', cls: 'obstacle-thief' },
    scramble: { icon: <ScrambleIcon size={38} className="text-purple-200 mx-auto" />, text: 'SCRAMBLER!', sub: 'Hid up to 4 safe tiles!', cls: 'obstacle-scramble' },
    heat: { icon: <FlameIcon size={38} className="text-orange-300 mx-auto" />, text: 'HEAT WAVE!', sub: 'Volcanic burst drained -1.2s!', cls: 'obstacle-thief' },
    wind: { icon: <AlertIcon size={38} className="text-sky-200 mx-auto" />, text: 'WIND GUST!', sub: 'Plains gust hid 2 cleared tiles!', cls: 'obstacle-scramble' },
    slip: { icon: <SlowMoIcon size={38} className="text-cyan-200 mx-auto" />, text: 'SLIPPED!', sub: 'Slid across icy stone!', cls: 'obstacle-scramble' },
  };
  const m = msgs[obstacle] || { icon: <AlertIcon size={38} className="text-white mx-auto" />, text: 'HAZARD!', sub: '', cls: '' };
  return (
    <div className={`obstacle-overlay ${m.cls}`}>
      <div className="obstacle-icon">{m.icon}</div>
      <div className="obstacle-text">{m.text}</div>
      <div className="obstacle-sub">{m.sub}</div>
    </div>
  );
}

// ─── DAILY INTRO MODAL ───────────────────────────────────────────
function DailyIntroModal({ config, onStart }) {
  return (
    <div className="modal-backdrop modal-backdrop--visible" style={{ zIndex: 1000 }}>
      <motion.div
        initial={{ scale: 0.85, opacity: 0, y: 30 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        className="modal-card p-6 text-center gap-4"
      >
        <div className="flex flex-col items-center">
          <DailyIcon size={44} className="text-gold mb-2" />
          <h2 className="text-2xl font-black text-gold uppercase tracking-tight m-0">
            DAILY CHALLENGE
          </h2>
          <p className="text-xs text-secondary font-bold tracking-widest mt-1 m-0">
            {new Date().toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
          </p>
        </div>

        <div className="w-full flex flex-col gap-3">
          <div className="text-left">
            <span className="text-[10px] font-black text-secondary uppercase tracking-widest">
              Today&apos;s Mutators
            </span>
            <div className="flex flex-col gap-2 mt-2">
              {config.activeMutators.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-3 bg-white/10 border border-white/15 p-2.5 rounded-xl"
                >
                  <MutatorIcon icon={m.icon} size={22} />
                  <div className="flex flex-col">
                    <span className="text-sm font-black text-primary">{m.name}</span>
                    <span className="text-[11px] text-secondary font-semibold">{m.description}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1 bg-white/10 border border-white/15 p-3 rounded-xl flex flex-col items-center">
              <span className="text-[9px] font-black text-secondary uppercase tracking-widest mb-1.5">
                Locked Skin
              </span>
              <ChickenSVG skinId={config.lockedSkin.id} size={54} />
              <span className="text-[11px] font-black text-primary mt-1">{config.lockedSkin.name}</span>
            </div>
            <div className="flex-1 bg-white/10 border border-white/15 p-3 rounded-xl flex flex-col items-center">
              <span className="text-[9px] font-black text-secondary uppercase tracking-widest mb-1.5">
                Locked Pet
              </span>
              <PetSVG petId={config.lockedPet.id} size={46} />
              <span className="text-[11px] font-black text-primary mt-1">{config.lockedPet.name}</span>
            </div>
          </div>
        </div>

        <button type="button" className="mo-btn mo-btn--retry mt-1" onClick={onStart}>
          START CHALLENGE
        </button>
      </motion.div>
    </div>
  );
}

// ─── MAIN GAMEPLAY SCREEN ─────────────────────────────────────────
export default function GameplayScreen({
  startLevel = 1,
  onGameOver,
  onLevelComplete,
  onVoluntaryExit,
  isDaily = false,
  frozen = false,
  onBack,
}) {
  const dailyConfig = useMemo(() => {
    if (!isDaily) return null;
    return getDailyConfig(new Date().toDateString());
  }, [isDaily]);

  const finalStartLevel = isDaily ? Math.max(1, startLevel + dailyConfig.diffOffset) : startLevel;

  const [level, setLevel] = useState(finalStartLevel);
  const [showLevelSplash, setShowLevelSplash] = useState(false);
  const [eggFound, setEggFound] = useState(null);
  const [tiles, setTiles] = useState([]);
  const [chicken, setChicken] = useState({ r: 0, c: 0 });
  const [timer, setTimer] = useState(30);
  const [timerMax, setTimerMax] = useState(30);
  const [seeds, setSeeds] = useState(gameStore.getSeeds());
  const [hasShield, setHasShield] = useState(false);
  const [shieldHits, setShieldHits] = useState(1);
  const [slowMoTimer, setSlowMoTimer] = useState(0);
  const [magnetTimer, setMagnetTimer] = useState(0);
  const [hasGoldenSeed, setHasGoldenSeed] = useState(false);
  const [warpAvailable, setWarpAvailable] = useState(false);
  const [warpArmed, setWarpArmed] = useState(false);
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const [checkpointPos, setCheckpointPos] = useState({ r: 0, c: 7 });
  const [chickenAnim, setChickenAnim] = useState('idle');
  const [shaking, setShaking] = useState(false);
  const [victoryWaves, setVictoryWaves] = useState([]);
  const [obstacle, setObstacle] = useState(null);
  const [doubleScore, setDoubleScore] = useState(false);
  const [magnetActive, setMagnetActive] = useState(false);
  const [combo, setCombo] = useState(0);
  const [gamePhase, setGamePhase] = useState('playing');
  const [gameOverReason, setGameOverReason] = useState('mine');
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [visitedTiles, setVisitedTiles] = useState([]);
  const [showHelp, setShowHelp] = useState(false);
  const [levelSeeds, setLevelSeeds] = useState(0);
  const [runSeedsEarned, setRunSeedsEarned] = useState(0);
  const [levelTimeLeft, setLevelTimeLeft] = useState(0);
  const [rows, setRows] = useState(6);
  const [cols, setCols] = useState(8);
  const [cellSize, setCellSize] = useState({ w: 44, h: 44 });
  const [revealAllActive, setRevealAllActive] = useState(false);
  const [slowMoActive, setSlowMoActive] = useState(false);
  const [modifiers, setModifiers] = useState([]);
  const [biome, setBiome] = useState(BIOMES[0]);
  const [equippedPetId, setEquippedPetId] = useState(gameStore.getEquippedPet());
  const [touchStart, setTouchStart] = useState(null);
  const [mineSkipCharges, setMineSkipCharges] = useState(0);
  const [skinSkillAnim, setSkinSkillAnim] = useState(null);
  const [petAnim, setPetAnim] = useState(null);
  const [deathFlash, setDeathFlash] = useState(false);
  const [tileSeedsCollected, setTileSeedsCollected] = useState(0);
  const [baseLevelReward, setBaseLevelReward] = useState(0);
  const [petBonusSeeds, setPetBonusSeeds] = useState(0);
  const [skillBonusSeeds, setSkillBonusSeeds] = useState(0);
  const [multiplierBonusSeeds, setMultiplierBonusSeeds] = useState(0);
  const [feathersEarned, setFeathersEarned] = useState(0);
  const [eggDustSeeds, setEggDustSeeds] = useState(0);
  const [isReplayClear, setIsReplayClear] = useState(false);
  const [floatingSeeds, setFloatingSeeds] = useState([]);
  const [showDailyIntro, setShowDailyIntro] = useState(isDaily);

  // Synced live refs for React 19 concurrency safety
  const tilesRef = useRef([]);
  const chickenRef = useRef({ r: 0, c: 0 });
  const rowsColsRef = useRef({ rows: 6, cols: 8 });
  const levelRef = useRef(finalStartLevel);
  const gamePhaseRef = useRef('playing');
  const phaseLockRef = useRef('playing'); // 'playing' | 'clearing' | 'dying' | 'gameover' | 'levelcomplete'
  const pauseRef = useRef(false);
  const diffRef = useRef(null);
  const timerVal = useRef(30);
  const timerMaxVal = useRef(30);
  const slowMoRef = useRef(false);
  const magnetRef = useRef(false);
  const revealAllRef = useRef(false);
  const doubleScoreRef = useRef(false);
  const hasShieldRef = useRef(false);
  const shieldHitsRef = useRef(1);
  const isInvincibleRef = useRef(false);
  const comboRef = useRef(0);
  const comboMultRef = useRef(1);
  const lastMoveTimeRef = useRef(0);
  const tileSeedsCollectedRef = useRef(0);
  const runSeedsEarnedRef = useRef(0);
  const minesHitInRunRef = useRef(0);
  const minesHitInLevelRef = useRef(0);
  const mineSkipChargesRef = useRef(0);
  const clearedLevelsInRunRef = useRef(new Set());
  const isReplayAttemptRef = useRef(false);
  const comboAwardedInChainRef = useRef(false);
  const warpStepUsedRef = useRef(false);
  const warpArmedRef = useRef(false);
  const moveSeqRef = useRef(1);
  const possessionUsedRef = useRef(false);
  const shadowStepUsedRef = useRef(false);
  const blastResistanceUsedRef = useRef(false);
  const hasGoldenSeedRef = useRef(false);
  const peekCountRef = useRef(0);
  const cellSizeRef = useRef({ w: 44, h: 44 });

  const timerRef = useRef(null);
  const slowMoTimerRef = useRef(null);
  const magnetTimerRef = useRef(null);
  const revealTimerRef = useRef(null);
  const elapsedPlayMsRef = useRef(0);
  const executeTileStepRef = useRef(null);
  const obstacleTimerRef = useRef(null);
  const hazardTimerRef = useRef(null);
  const chickenAnimTimerRef = useRef(null);
  const transientTimersRef = useRef([]);
  const endPhaseTimersRef = useRef([]);
  const propsRef = useRef({ onGameOver, onLevelComplete, onVoluntaryExit, onBack });

  const equippedSkin = useMemo(() => gameStore.getEquippedSkin(), []);
  const equippedTile = useMemo(() => gameStore.getEquippedTile(), []);
  const equippedTrail = useMemo(() => gameStore.getEquippedTrail(), []);
  const unlockedSkills = useMemo(() => playerStore.getSkills(), []);

  const finalSkin = isDaily ? dailyConfig.lockedSkin.id : equippedSkin;
  const finalPet = isDaily ? dailyConfig.lockedPet.id : equippedPetId;

  useEffect(() => {
    propsRef.current = { onGameOver, onLevelComplete, onVoluntaryExit, onBack };
  }, [onGameOver, onLevelComplete, onVoluntaryExit, onBack]);

  useEffect(() => {
    pauseRef.current = frozen || showHelp || showDailyIntro || showLevelSplash || showQuitConfirm;
  }, [frozen, showHelp, showDailyIntro, showLevelSplash, showQuitConfirm]);

  useEffect(() => {
    cellSizeRef.current = cellSize;
  }, [cellSize]);

  const has = useCallback((id) => unlockedSkills.includes(id), [unlockedSkills]);
  const hasSkinSkill = useCallback(
    (id, skinId) => unlockedSkills.includes(id) && finalSkin === skinId,
    [unlockedSkills, finalSkin]
  );

  const registerTimeout = useCallback((fn, delay) => {
    const id = setTimeout(() => {
      transientTimersRef.current = transientTimersRef.current.filter((t) => t !== id);
      fn();
    }, delay);
    transientTimersRef.current.push(id);
    return id;
  }, []);

  const clearAllTimers = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (slowMoTimerRef.current) {
      clearInterval(slowMoTimerRef.current);
      slowMoTimerRef.current = null;
    }
    if (magnetTimerRef.current) {
      clearInterval(magnetTimerRef.current);
      magnetTimerRef.current = null;
    }
    if (revealTimerRef.current) {
      clearTimeout(revealTimerRef.current);
      revealTimerRef.current = null;
    }
    if (obstacleTimerRef.current) {
      clearTimeout(obstacleTimerRef.current);
      obstacleTimerRef.current = null;
    }
    if (hazardTimerRef.current) {
      clearInterval(hazardTimerRef.current);
      hazardTimerRef.current = null;
    }
    if (chickenAnimTimerRef.current) {
      clearTimeout(chickenAnimTimerRef.current);
      chickenAnimTimerRef.current = null;
    }
    transientTimersRef.current.forEach((id) => clearTimeout(id));
    transientTimersRef.current = [];
    endPhaseTimersRef.current.forEach((id) => clearTimeout(id));
    endPhaseTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      clearAllTimers();
      audio.cancelTransientSfx();
    };
  }, [clearAllTimers]);

  const commitTiles = useCallback((nextTiles) => {
    tilesRef.current = nextTiles;
    setTiles(nextTiles);
  }, []);

  const triggerSkinSkill = useCallback(
    (id, duration) => {
      setSkinSkillAnim(id);
      registerTimeout(() => setSkinSkillAnim(null), duration);
    },
    [registerTimeout]
  );

  const triggerPetAnim = useCallback(
    (className, duration) => {
      setPetAnim(className);
      registerTimeout(() => setPetAnim(null), duration);
    },
    [registerTimeout]
  );

  const isAdjacent = useCallback((tile, pos) => {
    const dr = Math.abs(tile.r - pos.r);
    const dc = Math.abs(tile.c - pos.c);
    return (dr === 1 && dc === 0) || (dr === 0 && dc === 1);
  }, []);

  const isWithin8Neighbors = useCallback((tile, pos) => {
    const dr = Math.abs(tile.r - pos.r);
    const dc = Math.abs(tile.c - pos.c);
    return Math.max(dr, dc) <= 1 && !(dr === 0 && dc === 0);
  }, []);

  const isBlindMutator = useMemo(
    () => Boolean(isDaily && dailyConfig?.activeMutators.some((m) => m.id === 'blind')),
    [isDaily, dailyConfig]
  );

  const moveChicken = useCallback(
    (r, c) => {
      chickenRef.current = { r, c };
      setChicken({ r, c });
      moveSeqRef.current += 1;
      setVisitedTiles((prev) => [...prev, { r, c, id: moveSeqRef.current }]);
      if (!isReplayAttemptRef.current) {
        gameStore.incrementAchievement('roadRunner', 1);
      }
      setChickenAnim('moving');
      if (chickenAnimTimerRef.current) clearTimeout(chickenAnimTimerRef.current);
      chickenAnimTimerRef.current = setTimeout(() => {
        if (phaseLockRef.current === 'playing') {
          setChickenAnim('idle');
        }
      }, 240);

      if (!isBlindMutator && hasSkinSkill('ghost_haunting', 'ghost')) {
        const next = tilesRef.current.map((t) => {
          if (isWithin8Neighbors(t, { r, c }) && t.state === 'hidden' && t.isMine) {
            return { ...t, state: 'peeked', peekedByGhost: true, peekedBySkill: true };
          }
          return t;
        });
        commitTiles(next);
      }
    },
    [commitTiles, hasSkinSkill, isWithin8Neighbors, isBlindMutator]
  );

  const triggerGameOver = useCallback(
    (reason = 'mine') => {
      if (phaseLockRef.current !== 'playing') return;
      phaseLockRef.current = 'dying';
      gamePhaseRef.current = reason === 'timeout' ? 'gameover' : 'dying';

      clearAllTimers();
      setGameOverReason(reason);
      setChickenAnim('explode');
      setShaking(true);
      setDeathFlash(true);

      const prevBest = gameStore.getBestLevel();
      const lvl = levelRef.current;
      const runTotal = runSeedsEarnedRef.current + tileSeedsCollectedRef.current;
      setIsNewRecord(!isDaily && lvl > 1 && lvl - 1 > prevBest);
      setLevelSeeds(runTotal);

      if (!isReplayAttemptRef.current) {
        gameStore.recordAchievementMax('seedSnatcher', runTotal);
      }

      audio.gameOver();

      const flashId = setTimeout(() => {
        setShaking(false);
        setDeathFlash(false);
      }, 400);

      const delay = reason === 'timeout' ? 350 : 650;
      const modalId = setTimeout(() => {
        phaseLockRef.current = 'gameover';
        gamePhaseRef.current = 'gameover';
        setGamePhase('gameover');
        propsRef.current.onGameOver({
          level: lvl,
          seeds: runTotal,
          tileSeeds: tileSeedsCollectedRef.current,
        });
      }, delay);

      endPhaseTimersRef.current.push(flashId, modalId);
    },
    [clearAllTimers, isDaily]
  );

  const collectPowerup = useCallback(
    (type) => {
      audio.powerupCollect();
      audio.vibrate(45);

      if (type === 'shield') {
        hasShieldRef.current = true;
        setHasShield(true);
        const hits = has('shield_master') ? 2 : 1;
        shieldHitsRef.current = hits;
        setShieldHits(hits);
        gameStore.incrementAchievement('fearless', 1);
      } else if (type === 'slowmo') {
        if (slowMoTimerRef.current) clearInterval(slowMoTimerRef.current);
        slowMoRef.current = true;
        setSlowMoActive(true);
        let t = 8;
        setSlowMoTimer(t);
        slowMoTimerRef.current = setInterval(() => {
          if (pauseRef.current || phaseLockRef.current !== 'playing') return;
          t -= 1;
          setSlowMoTimer(slowMoRef.current ? Math.max(0, t) : 0);
          if (t <= 0) {
            clearInterval(slowMoTimerRef.current);
            slowMoTimerRef.current = null;
            slowMoRef.current = false;
            setSlowMoActive(false);
            setSlowMoTimer(0);
          }
        }, 1000);
      } else if (type === 'reveal') {
        if (revealTimerRef.current) clearTimeout(revealTimerRef.current);
        revealAllRef.current = true;
        setRevealAllActive(true);

        let range = has('wider_vision') ? 4 : 2;
        if (hasSkinSkill('space_orbit_scan', 'space')) range += 2;

        const curChicken = chickenRef.current;
        const peekedNow = tilesRef.current.map((t) => {
          const dr = Math.abs(t.r - curChicken.r);
          const dc = Math.abs(t.c - curChicken.c);
          if (t.state === 'hidden' && t.isMine && dr <= range && dc <= range) {
            return { ...t, state: 'peeked', peekedByReveal: true };
          }
          return t;
        });
        commitTiles(peekedNow);

        revealTimerRef.current = setTimeout(() => {
          revealTimerRef.current = null;
          if (phaseLockRef.current !== 'playing') return;
          revealAllRef.current = false;
          setRevealAllActive(false);
          const reverted = tilesRef.current.map((t) => {
            if (t.state === 'peeked' && t.peekedByReveal && !t.peekedByGhost) {
              return { ...t, state: 'hidden', peekedByReveal: false };
            }
            return t;
          });
          commitTiles(reverted);
        }, 2500);
      } else if (type === 'doublescore') {
        doubleScoreRef.current = true;
        setDoubleScore(true);
      } else if (type === 'magnet') {
        if (magnetTimerRef.current) clearInterval(magnetTimerRef.current);
        magnetRef.current = true;
        setMagnetActive(true);
        let t = 12;
        setMagnetTimer(t);
        magnetTimerRef.current = setInterval(() => {
          if (pauseRef.current || phaseLockRef.current !== 'playing') return;
          t -= 1;
          setMagnetTimer(magnetRef.current ? Math.max(0, t) : 0);
          if (t <= 0) {
            clearInterval(magnetTimerRef.current);
            magnetTimerRef.current = null;
            magnetRef.current = false;
            setMagnetActive(false);
            setMagnetTimer(0);
          }
        }, 1000);
      } else if (type === 'golden_seed') {
        hasGoldenSeedRef.current = true;
        setHasGoldenSeed(true);
      }
    },
    [commitTiles, has, hasSkinSkill]
  );

  const awardTileSeed = useCallback(
    (tile, count = 1) => {
      if (isReplayAttemptRef.current || (!isDaily && clearedLevelsInRunRef.current.has(levelRef.current))) {
        return;
      }

      const pet = PETS.find((p) => p.id === finalPet);
      const buildings = gameStore.getBuildings();
      const petLvl = pet ? gameStore.getPetLevel(pet.id) : 1;
      const abilityPower = getPetAbilityPower(buildings.playground || 0, petLvl);
      let amt = getTileSeedValue(levelRef.current) * count;
      if (pet?.bonus === 'seed_bonus' && Math.random() < Math.min(0.45, 0.1 * abilityPower)) {
        amt += 1;
        if (finalPet === 'chick_yellow') triggerPetAnim('pet-bonus-yeller', 400);
      }
      if (has('seed_finder') && Math.random() < 0.08) {
        amt += 1;
      }
      if (isDaily && dailyConfig?.activeMutators.some((m) => m.id === 'wealthy')) {
        amt *= 2;
      }

      tileSeedsCollectedRef.current += amt;
      setTileSeedsCollected(tileSeedsCollectedRef.current);
      const liveRunTotal = runSeedsEarnedRef.current + tileSeedsCollectedRef.current;
      gameStore.recordAchievementMax('seedSnatcher', liveRunTotal);
      setSeeds((s) => s + amt);
      audio.seedCollect();

      const gap = 3;
      const cs = cellSizeRef.current;
      const fx = tile.c * (cs.w + gap) + cs.w / 2;
      const fy = tile.r * (cs.h + gap) + cs.h / 2;
      const fid = Date.now() + Math.random();
      setFloatingSeeds((prev) => [...prev, { id: fid, x: fx, y: fy, amount: amt }]);
      registerTimeout(() => {
        setFloatingSeeds((prev) => prev.filter((f) => f.id !== fid));
      }, 750);
    },
    [dailyConfig, finalPet, has, isDaily, registerTimeout, triggerPetAnim]
  );

  const handleMineHit = useCallback(
    (tile, cause = 'mine') => {
      if (phaseLockRef.current !== 'playing') return;
      if (isInvincibleRef.current) return;

      audio.vibrate([90, 40, 90]);

      const neutralizeTile = (targetTile) => {
        if (!targetTile) return;
        const { rows: curRows, cols: curCols } = rowsColsRef.current;
        const updated = tilesRef.current.map((t) =>
          t.r === targetTile.r && t.c === targetTile.c
            ? { ...t, state: 'revealed', isMine: false, isSafe: true, isFakeSafe: false }
            : t
        );
        commitTiles(computeAdjMines(updated, curRows, curCols));
        moveChicken(targetTile.r, targetTile.c);
      };

      if (has('tough_feathers') && Math.random() < 0.05) {
        minesHitInLevelRef.current += 1;
        audio.powerupCollect();
        neutralizeTile(tile);
        setChickenAnim('shield');
        registerTimeout(() => setChickenAnim('idle'), 550);
        return;
      }

      if (has('blast_resistance') && !blastResistanceUsedRef.current && cause === 'mine') {
        minesHitInLevelRef.current += 1;
        blastResistanceUsedRef.current = true;
        timerVal.current = Math.max(2, timerVal.current * 0.5);
        setTimer(timerVal.current);
        audio.mineExplosion();
        neutralizeTile(tile);
        return;
      }

      if (hasSkinSkill('ghost_possession', 'ghost') && !possessionUsedRef.current && cause === 'mine') {
        minesHitInLevelRef.current += 1;
        possessionUsedRef.current = true;
        isInvincibleRef.current = true;
        audio.powerupCollect();
        neutralizeTile(tile);
        setChickenAnim('shield');
        registerTimeout(() => {
          isInvincibleRef.current = false;
          if (phaseLockRef.current === 'playing') setChickenAnim('idle');
        }, 1000);
        return;
      }

      if (mineSkipChargesRef.current > 0 && cause === 'mine') {
        minesHitInLevelRef.current += 1;
        mineSkipChargesRef.current -= 1;
        setMineSkipCharges(mineSkipChargesRef.current);
        if (finalPet === 'bunn_bunn') triggerPetAnim('pet-bonus-bunn', 400);
        audio.powerupCollect();
        neutralizeTile(tile);
        setChickenAnim('shield');
        registerTimeout(() => setChickenAnim('idle'), 550);
        return;
      }

      minesHitInRunRef.current += 1;
      minesHitInLevelRef.current += 1;
      comboRef.current = 0;
      comboMultRef.current = 1;
      comboAwardedInChainRef.current = false;
      setCombo(0);
      triggerGameOver('mine');
    },
    [commitTiles, finalPet, has, hasSkinSkill, moveChicken, registerTimeout, triggerGameOver, triggerPetAnim]
  );

  const handleLevelComplete = useCallback(() => {
    if (phaseLockRef.current !== 'playing') return;
    phaseLockRef.current = 'clearing';
    gamePhaseRef.current = 'clearing';
    clearAllTimers();

    setChickenAnim('celebrate');
    audio.levelComplete();
    audio.vibrate([40, 30, 80]);

    setVictoryWaves([Date.now(), Date.now() + 180, Date.now() + 360]);

    const lvl = levelRef.current;
    const timeLeft = Math.floor(timerVal.current);
    const alreadyCleared = !isDaily && clearedLevelsInRunRef.current.has(lvl);
    const isPracticeReplay = isReplayAttemptRef.current || alreadyCleared;

    if (isPracticeReplay) {
      setIsReplayClear(true);
      setEggFound(null);
      setFeathersEarned(0);
      setEggDustSeeds(0);
      setBaseLevelReward(0);
      setPetBonusSeeds(0);
      setSkillBonusSeeds(0);
      setMultiplierBonusSeeds(0);
      setLevelSeeds(0);
      setLevelTimeLeft(timeLeft);

      const completeTimer = setTimeout(() => {
        phaseLockRef.current = 'levelcomplete';
        gamePhaseRef.current = 'levelcomplete';
        setGamePhase('levelcomplete');
        propsRef.current.onLevelComplete({
          level: lvl,
          seeds: 0,
          timeLeft,
          tileSeedsCollected: 0,
          baseLevelReward: 0,
          petBonusSeeds: 0,
          skillBonusSeeds: 0,
          multiplierBonusSeeds: 0,
          eggFound: null,
          isReplay: true,
          feathersEarned: 0,
          eggDustSeeds: 0,
        });
        setSeeds(gameStore.getSeeds());
      }, 550);
      endPhaseTimersRef.current.push(completeTimer);
      return;
    }

    if (!isDaily) {
      clearedLevelsInRunRef.current.add(lvl);
    }

    const pet = PETS.find((p) => p.id === finalPet);
    const buildings = gameStore.getBuildings();
    const siloLvl = buildings.silo || 0;
    const playgroundLvl = buildings.playground || 0;
    const petLevel = pet ? gameStore.getPetLevel(pet.id) : 1;
    const abilityPower = getPetAbilityPower(playgroundLvl, petLevel);

    const hasSeedFinder = has('seed_finder');
    const hasRoyalDecree = hasSkinSkill('royal_decree', 'royal');
    const hasRoyalTax = hasSkinSkill('royal_tax_collection', 'royal');
    if (hasRoyalDecree) triggerSkinSkill('royal_decree', 600);

    const rewardLvl = isDaily
      ? Math.min(16, Math.max(6, Math.round((lvl + Math.max(6, gameStore.getBestLevel() + 2)) / 2)))
      : lvl;
    const hasBiomeHazard = !isDaily && Boolean(biome?.hazard && biome.hazard !== 'none');
    const collectedOnTiles = tileSeedsCollectedRef.current;

    const breakdown = computeLevelClearReward({
      level: rewardLvl,
      timeLeft,
      siloLevel: siloLvl,
      comboMult: comboMultRef.current,
      doubleScore: doubleScoreRef.current,
      pet,
      abilityPower,
      hasSeedFinder,
      hasRoyalDecree,
      hasRoyalTax,
      hasGoldenSeed: hasGoldenSeedRef.current,
      isPerfect: minesHitInLevelRef.current === 0,
      hasBiomeHazard,
      tileSeedsCollected: collectedOnTiles,
    });

    const mutatorCount = isDaily && dailyConfig?.activeMutators ? dailyConfig.activeMutators.length : 0;
    const mutatorBonusSeeds = isDaily ? Math.floor(breakdown.baseRaw * mutatorCount * 0.2) : 0;

    let bonusFeathers = 0;
    if (!isDaily && lvl % 5 === 0) {
      bonusFeathers = 1;
      playerStore.addFeathers(1);
      audio.featherEarned();
    } else if (isDaily && !gameStore.getDailyChallenge().completed) {
      bonusFeathers = 1;
    }

    let foundEgg = null;
    let dustBonus = 0;
    const eggDropChance = lvl <= 4 ? 0.25 : lvl <= 9 ? 0.32 : 0.4;
    if (!isDaily && Math.random() < eggDropChance) {
      const roll = Math.random() * 100;
      let type = 'brown_egg';
      if (lvl <= 5) {
        if (roll < 3) type = 'golden_egg';
        else if (roll < 13) type = 'blue_egg';
      } else if (lvl <= 15) {
        if (roll < 7) type = 'golden_egg';
        else if (roll < 25) type = 'blue_egg';
      } else if (lvl <= 30) {
        if (roll < 12) type = 'golden_egg';
        else if (roll < 37) type = 'blue_egg';
      } else {
        if (roll < 18) type = 'golden_egg';
        else if (roll < 50) type = 'blue_egg';
      }
      const addRes = gameStore.addEgg(type);
      if (addRes && addRes.full) {
        dustBonus = 40;
      } else {
        foundEgg = type;
        audio.powerupCollect();
      }
    }

    const totalEarned = breakdown.totalEarned + mutatorBonusSeeds + dustBonus;
    const totalSkillBonus = breakdown.skillBonusSeeds + mutatorBonusSeeds + dustBonus;

    setIsReplayClear(false);
    setFeathersEarned(bonusFeathers);
    setEggDustSeeds(dustBonus);
    setEggFound(foundEgg);

    if (!isDaily) {
      gameStore.recordAchievementMax('firstSteps', lvl);
      gameStore.recordAchievementMax('earlyBird', lvl);
      gameStore.incrementAchievement('survivor', 1);
      if (minesHitInLevelRef.current === 0) {
        gameStore.incrementAchievement('mineMaster', 1);
      }
    }

    const cumulativeRunSeeds = runSeedsEarnedRef.current + totalEarned;
    gameStore.recordAchievementMax('seedSnatcher', cumulativeRunSeeds);
    if (elapsedPlayMsRef.current < 15000) {
      gameStore.incrementAchievement('speedyClucker', 1);
    }

    runSeedsEarnedRef.current += totalEarned;
    setRunSeedsEarned(runSeedsEarnedRef.current);

    setBaseLevelReward(breakdown.baseRaw);
    setPetBonusSeeds(breakdown.petBonusSeeds);
    setSkillBonusSeeds(totalSkillBonus);
    setMultiplierBonusSeeds(breakdown.multiplierBonusSeeds);
    setLevelSeeds(totalEarned);
    setLevelTimeLeft(timeLeft);

    const completeTimer = setTimeout(() => {
      phaseLockRef.current = 'levelcomplete';
      gamePhaseRef.current = 'levelcomplete';
      setGamePhase('levelcomplete');
      propsRef.current.onLevelComplete({
        level: lvl,
        seeds: totalEarned,
        timeLeft,
        tileSeedsCollected: collectedOnTiles,
        baseLevelReward: breakdown.baseRaw,
        petBonusSeeds: breakdown.petBonusSeeds,
        skillBonusSeeds: totalSkillBonus,
        multiplierBonusSeeds: breakdown.multiplierBonusSeeds,
        eggFound: foundEgg,
        isReplay: false,
        feathersEarned: bonusFeathers,
        eggDustSeeds: dustBonus,
      });
      setSeeds(gameStore.getSeeds());
    }, 550);

    endPhaseTimersRef.current.push(completeTimer);
  }, [biome, clearAllTimers, dailyConfig, finalPet, has, hasSkinSkill, isDaily, triggerSkinSkill]);

  const handleTimeoutOrPossession = useCallback(() => {
    if (hasSkinSkill('ghost_possession', 'ghost') && !possessionUsedRef.current) {
      possessionUsedRef.current = true;
      isInvincibleRef.current = true;
      audio.powerupCollect();
      timerVal.current = 10;
      setTimer(10);
      setChickenAnim('shield');
      registerTimeout(() => {
        isInvincibleRef.current = false;
        if (phaseLockRef.current === 'playing') setChickenAnim('idle');
      }, 1000);
      return true;
    }
    triggerGameOver('timeout');
    return false;
  }, [hasSkinSkill, registerTimeout, triggerGameOver]);

  const executeTileStep = useCallback(
    (rawTile, allowSlide = true) => {
      if (frozen || showDailyIntro || showLevelSplash || showQuitConfirm) return;
      if (phaseLockRef.current !== 'playing') return;

      const tile = tilesRef.current.find((t) => t.r === rawTile.r && t.c === rawTile.c);
      if (!tile) return;

      const curChicken = chickenRef.current;

      // Warp Step cannot target the tile you are already standing on
      const isSameTile = tile.r === curChicken.r && tile.c === curChicken.c;
      if (isSameTile) return;

      if (tile.state === 'revealed' && !isAdjacent(tile, curChicken)) {
        if (warpArmedRef.current && hasSkinSkill('space_warp_step', 'space') && !warpStepUsedRef.current) {
          warpStepUsedRef.current = true;
          warpArmedRef.current = false;
          setWarpArmed(false);
          setWarpAvailable(false);
          audio.powerupCollect();
          moveChicken(tile.r, tile.c);
          triggerSkinSkill('space_warp_step', 600);
          if (tile.powerup) {
            const pType = tile.powerup;
            commitTiles(
              tilesRef.current.map((t) =>
                t.r === tile.r && t.c === tile.c ? { ...t, powerup: null } : t
              )
            );
            collectPowerup(pType);
          }
          if (tile.hasSeed) {
            commitTiles(
              tilesRef.current.map((t) =>
                t.r === tile.r && t.c === tile.c ? { ...t, hasSeed: false } : t
              )
            );
            awardTileSeed(tile, 1);
          }
          return;
        }
      }

      if (!isAdjacent(tile, curChicken)) return;

      if (tile.state === 'checkpoint') {
        const now = Date.now();
        if (now - lastMoveTimeRef.current < 1500 && comboRef.current >= 5 && !comboAwardedInChainRef.current) {
          comboAwardedInChainRef.current = true;
          gameStore.incrementAchievement('comboKing', 1);
        }
        handleLevelComplete();
        return;
      }

      // Already revealed tile: refresh active fast-chain window & collect any remaining items
      if (tile.state === 'revealed') {
        if (comboRef.current > 0 && Date.now() - lastMoveTimeRef.current < 1500) {
          lastMoveTimeRef.current = Date.now();
        }
        audio.safeTap();
        moveChicken(tile.r, tile.c);
        if (tile.powerup || tile.hasSeed) {
          const pType = tile.powerup;
          const hadSeed = tile.hasSeed;
          commitTiles(
            tilesRef.current.map((t) =>
              t.r === tile.r && t.c === tile.c ? { ...t, powerup: null, hasSeed: false } : t
            )
          );
          if (pType) collectPowerup(pType);
          if (hadSeed) awardTileSeed(tile, 1);
        }
        return;
      }

      if (tile.state !== 'hidden' && tile.state !== 'peeked') return;

      // --- SKILL: Shadow Step (only consumes on actual mine step!) ---
      if (
        tile.state === 'hidden' &&
        tile.isMine &&
        hasSkinSkill('ninja_shadow_step', 'ninja') &&
        !shadowStepUsedRef.current
      ) {
        shadowStepUsedRef.current = true;
        const { rows: curR, cols: curC } = rowsColsRef.current;
        const updated = tilesRef.current.map((t) =>
          t.r === tile.r && t.c === tile.c
            ? { ...t, state: 'revealed', isMine: false, isSafe: true, isFakeSafe: false }
            : t
        );
        commitTiles(computeAdjMines(updated, curR, curC));
        audio.safeTap();
        moveChicken(tile.r, tile.c);
        triggerSkinSkill('ninja_shadow_step', 500);
        return;
      }

      if (tile.isMine) {
        if (isInvincibleRef.current) {
          const { rows: curR, cols: curC } = rowsColsRef.current;
          const updated = tilesRef.current.map((t) =>
            t.r === tile.r && t.c === tile.c
              ? { ...t, state: 'revealed', isMine: false, isSafe: true, isFakeSafe: false }
              : t
          );
          commitTiles(computeAdjMines(updated, curR, curC));
          moveChicken(tile.r, tile.c);
          return;
        }

        if (tile.isFakeSafe) audio.fakeMinePop();

        if (hasShieldRef.current) {
          minesHitInLevelRef.current += 1;
          const remainingHits = shieldHitsRef.current - 1;
          shieldHitsRef.current = remainingHits;
          setShieldHits(remainingHits);
          if (remainingHits <= 0) {
            hasShieldRef.current = false;
            setHasShield(false);
          }
          const { rows: curR, cols: curC } = rowsColsRef.current;
          const updated = tilesRef.current.map((t) =>
            t.r === tile.r && t.c === tile.c
              ? { ...t, state: 'revealed', isMine: false, isSafe: true, isFakeSafe: false }
              : t
          );
          commitTiles(computeAdjMines(updated, curR, curC));
          moveChicken(tile.r, tile.c);
          setChickenAnim('shield');
          registerTimeout(() => setChickenAnim('idle'), 550);
          return;
        }

        if (hasSkinSkill('space_zero_gravity', 'space') && Math.random() < 0.15) {
          const { rows: curR, cols: curC } = rowsColsRef.current;
          const updated = tilesRef.current.map((t) =>
            t.r === tile.r && t.c === tile.c
              ? { ...t, state: 'revealed', isMine: false, isSafe: true, isFakeSafe: false }
              : t
          );
          commitTiles(computeAdjMines(updated, curR, curC));
          moveChicken(tile.r, tile.c);
          triggerSkinSkill('space_zero_gravity', 900);
          return;
        }

        if (hasSkinSkill('ghost_phase_through', 'ghost') && Math.random() < 0.2) {
          const { rows: curR, cols: curC } = rowsColsRef.current;
          const updated = tilesRef.current.map((t) =>
            t.r === tile.r && t.c === tile.c
              ? { ...t, state: 'revealed', isMine: false, isSafe: true, isFakeSafe: false }
              : t
          );
          commitTiles(computeAdjMines(updated, curR, curC));
          moveChicken(tile.r, tile.c);
          triggerSkinSkill('ghost_phase_through', 500);
          return;
        }

        commitTiles(
          tilesRef.current.map((t) => (t.r === tile.r && t.c === tile.c ? { ...t, state: 'mine' } : t))
        );
        handleMineHit(tile, 'mine');
        return;
      }

      // Safe hidden/peeked tile stepped!
      const pType = tile.powerup;
      const hadSeed = tile.hasSeed;

      let workingTiles = tilesRef.current.map((t) =>
        t.r === tile.r && t.c === tile.c
          ? { ...t, state: 'revealed', powerup: null, hasSeed: false }
          : t
      );
      audio.safeTap();
      moveChicken(tile.r, tile.c);

      const now = Date.now();
      const timeDiff = now - lastMoveTimeRef.current;
      const newCombo = timeDiff < 1500 ? comboRef.current + 1 : 1;
      comboRef.current = newCombo;
      lastMoveTimeRef.current = now;
      setCombo(newCombo);

      // --- SKILL: Hazard Sense (8-neighbor truthful peek) ---
      if (!isBlindMutator && has('hazard_sense') && Math.random() < 0.1) {
        workingTiles = workingTiles.map((t) => {
          if (isWithin8Neighbors(t, { r: tile.r, c: tile.c }) && t.state === 'hidden' && t.isMine) {
            return { ...t, state: 'peeked', peekedByGhost: true, peekedBySkill: true };
          }
          return t;
        });
      }

      // --- PET BONUS: reveal_bonus (Shadow) ---
      const pet = PETS.find((p) => p.id === finalPet);
      const buildings = gameStore.getBuildings();
      const playgroundLvl = buildings.playground || 0;
      const petLevel = pet ? gameStore.getPetLevel(pet.id) : 1;
      const abilityPower = getPetAbilityPower(playgroundLvl, petLevel);

      if (!isBlindMutator && pet?.bonus === 'reveal_bonus' && Math.random() < pet.bonusVal * abilityPower) {
        if (finalPet === 'chick_ninja') triggerPetAnim('pet-bonus-shadow', 300);
        workingTiles = workingTiles.map((t) => {
          if (isAdjacent(t, { r: tile.r, c: tile.c }) && t.state === 'hidden' && !t.isMine) {
            return { ...t, state: 'revealed' };
          }
          return t;
        });
      }

      // --- MAGNET: Synchronous pickup of adjacent seeds & powerups ---
      let magnetSeedTotal = 0;
      const magnetPowerups = [];
      if (magnetRef.current) {
        workingTiles = workingTiles.map((t) => {
          if (isAdjacent(t, { r: tile.r, c: tile.c }) && !t.isMine) {
            const changedSeed = Boolean(t.hasSeed);
            const changedPow = Boolean(t.powerup);
            if (changedSeed) magnetSeedTotal += 1;
            if (changedPow) magnetPowerups.push(t.powerup);
            if (changedSeed || changedPow) {
              return { ...t, hasSeed: false, powerup: null, state: 'revealed' };
            }
          }
          return t;
        });
      }

      commitTiles(workingTiles);

      const mult = newCombo >= 10 ? 1.8 : newCombo >= 6 ? 1.5 : newCombo >= 3 ? 1.2 : 1;
      if (newCombo >= 6 && !comboAwardedInChainRef.current) {
        comboAwardedInChainRef.current = true;
        gameStore.incrementAchievement('comboKing', 1);
      }
      if (newCombo <= 1) comboAwardedInChainRef.current = false;
      comboMultRef.current = mult;

      if (pType) collectPowerup(pType);
      magnetPowerups.forEach((p) => collectPowerup(p));
      if (hadSeed) awardTileSeed(tile, 1);
      if (magnetSeedTotal > 0) awardTileSeed(tile, magnetSeedTotal);

      // --- BIOME & MUTATOR SLIP HAZARD ---
      const shouldSlip =
        allowSlide &&
        ((biome.hazard === 'slip' && Math.random() < 0.14) ||
          (isDaily && dailyConfig?.activeMutators.some((m) => m.id === 'slippery') && Math.random() < 0.1));

      if (shouldSlip && phaseLockRef.current === 'playing') {
        const dr = tile.r - curChicken.r;
        const dc = tile.c - curChicken.c;
        const snr = tile.r + dr;
        const snc = tile.c + dc;
        const slideTile = tilesRef.current.find((t) => t.r === snr && t.c === snc);
        if (slideTile && !slideTile.isMine) {
          setObstacle('slip');
          registerTimeout(() => {
            if (phaseLockRef.current === 'playing') {
              executeTileStepRef.current?.(slideTile, false);
            }
          }, 160);
        }
      }
    },
    [
      awardTileSeed,
      biome.hazard,
      collectPowerup,
      commitTiles,
      dailyConfig,
      finalPet,
      frozen,
      handleLevelComplete,
      handleMineHit,
      has,
      hasSkinSkill,
      isAdjacent,
      isBlindMutator,
      isDaily,
      isWithin8Neighbors,
      moveChicken,
      registerTimeout,
      showDailyIntro,
      showLevelSplash,
      showQuitConfirm,
      triggerPetAnim,
      triggerSkinSkill,
    ]
  );

  const triggerObstacle = useCallback(
    (type) => {
      if (phaseLockRef.current !== 'playing') return;
      setObstacle(type);
      if (type === 'thief') {
        audio.thiefFox();
        // Fairly steal ONE active buff (or shave 1.5s if none active) instead of wiping all buffs
        const activeBuffs = [];
        if (hasShieldRef.current) activeBuffs.push('shield');
        if (doubleScoreRef.current) activeBuffs.push('doublescore');
        if (slowMoRef.current) activeBuffs.push('slowmo');
        if (magnetRef.current) activeBuffs.push('magnet');
        if (hasGoldenSeedRef.current) activeBuffs.push('golden_seed');

        if (activeBuffs.length > 0) {
          const stolen = activeBuffs[Math.floor(Math.random() * activeBuffs.length)];
          if (stolen === 'shield') {
            hasShieldRef.current = false;
            shieldHitsRef.current = 0;
            setHasShield(false);
            setShieldHits(0);
          } else if (stolen === 'doublescore') {
            doubleScoreRef.current = false;
            setDoubleScore(false);
          } else if (stolen === 'slowmo') {
            if (slowMoTimerRef.current) clearInterval(slowMoTimerRef.current);
            slowMoTimerRef.current = null;
            slowMoRef.current = false;
            setSlowMoActive(false);
            setSlowMoTimer(0);
          } else if (stolen === 'magnet') {
            if (magnetTimerRef.current) clearInterval(magnetTimerRef.current);
            magnetTimerRef.current = null;
            magnetRef.current = false;
            setMagnetActive(false);
            setMagnetTimer(0);
          } else if (stolen === 'golden_seed') {
            hasGoldenSeedRef.current = false;
            setHasGoldenSeed(false);
          }
        } else {
          timerVal.current = Math.max(2, timerVal.current - 1.5);
          setTimer(timerVal.current);
        }
      } else if (type === 'scramble' || type === 'wind') {
        if (type === 'wind') audio.windGust();
        else audio.obstacleScramble();

        const cur = chickenRef.current;
        const limit = type === 'wind' ? 2 : 4;
        const candidates = tilesRef.current.filter(
          (t) => t.state === 'revealed' && !t.isStart && !(t.r === cur.r && t.c === cur.c)
        );
        const pickedKeys = new Set(
          [...candidates]
            .sort(() => Math.random() - 0.5)
            .slice(0, limit)
            .map((t) => `${t.r},${t.c}`)
        );
        if (pickedKeys.size > 0) {
          const next = tilesRef.current.map((t) =>
            pickedKeys.has(`${t.r},${t.c}`) ? { ...t, state: 'hidden' } : t
          );
          commitTiles(next);
        }
      } else if (type === 'heat') {
        audio.mineExplosion();
        const drain = hasShieldRef.current || slowMoRef.current ? 0.6 : 1.2;
        timerVal.current = Math.max(0.5, timerVal.current - drain);
        setTimer(timerVal.current);
      }
    },
    [commitTiles]
  );

  const initLevel = useCallback(
    (lvl, { resetRun = false, isReplay = false } = {}) => {
      clearAllTimers();
      isReplayAttemptRef.current = isReplay;
      minesHitInLevelRef.current = 0;
      comboAwardedInChainRef.current = false;

      if (resetRun) {
        warpStepUsedRef.current = false;
        warpArmedRef.current = false;
        possessionUsedRef.current = false;
        blastResistanceUsedRef.current = false;
        mineSkipChargesRef.current = 0;
        minesHitInRunRef.current = 0;
        runSeedsEarnedRef.current = 0;
        peekCountRef.current = 0;
        clearedLevelsInRunRef.current = new Set();
        setMineSkipCharges(0);
        setRunSeedsEarned(0);
        setWarpArmed(false);
        setWarpAvailable(hasSkinSkill('space_warp_step', 'space'));
      } else {
        warpArmedRef.current = false;
        setWarpArmed(false);
        setWarpAvailable(hasSkinSkill('space_warp_step', 'space') && !warpStepUsedRef.current);
      }

      const activeMutatorIds = isDaily ? dailyConfig.activeMutators.map((m) => m.id) : [];
      const diff = getDifficultyConfig(lvl);
      if (activeMutatorIds.includes('minefield')) diff.mineRate = Math.min(0.68, diff.mineRate + 0.15);
      if (activeMutatorIds.includes('rush_hour')) {
        diff.timerMax = Math.max(20, Math.round(diff.timerMax * 0.7));
      }
      diffRef.current = diff;

      const currentBiome = isDaily ? BIOMES[0] : getCampaignBiome(lvl);
      setBiome(currentBiome);

      const activeMods = [];
      if (currentBiome.hazard && currentBiome.hazard !== 'none') {
        activeMods.push(currentBiome.hazard);
      }
      setModifiers(activeMods);

      const {
        tiles: newTiles,
        startR,
        startC,
        checkpointR,
        checkpointC,
      } = generateGrid(diff.rows, diff.cols, diff.mineRate, lvl, isDaily, activeMutatorIds);

      if (has('golden_touch') && Math.random() < 0.05) {
        const safeTiles = newTiles.filter((t) => !t.isMine && !t.isCheckpoint && !t.isStart && !t.powerup);
        if (safeTiles.length > 0) {
          const target = safeTiles[Math.floor(Math.random() * safeTiles.length)];
          target.powerup = 'golden_seed';
        }
      }

      const activePetId = isDaily ? dailyConfig.lockedPet.id : gameStore.getEquippedPet();
      setEquippedPetId(gameStore.getEquippedPet());
      setSeeds(gameStore.getSeeds());

      const buildings = gameStore.getBuildings();
      const pet = PETS.find((p) => p.id === activePetId);
      const playgroundLvl = buildings.playground || 0;
      const petLevel = pet ? gameStore.getPetLevel(pet.id) : 1;
      const abilityPower = getPetAbilityPower(playgroundLvl, petLevel);

      let startTime = diff.timerMax;
      if (pet?.bonus === 'time_bonus') {
        startTime += pet.bonusVal * abilityPower;
        triggerPetAnim('pet-bonus-bluey', 300);
      }

      if (resetRun && pet?.bonus === 'mine_skip') {
        const freq = Math.max(2, Math.round(pet.bonusVal / Math.max(1, abilityPower)));
        if (lvl % freq === 0) {
          mineSkipChargesRef.current = 1;
          setMineSkipCharges(1);
          triggerPetAnim('pet-bonus-bunn', 400);
        }
      } else if (!resetRun && pet?.bonus === 'mine_skip') {
        const freq = Math.max(2, Math.round(pet.bonusVal / Math.max(1, abilityPower)));
        if (lvl > 0 && lvl % freq === 0) {
          mineSkipChargesRef.current += 1;
          setMineSkipCharges(mineSkipChargesRef.current);
          triggerPetAnim('pet-bonus-bunn', 400);
        }
      }

      if (pet?.bonus === 'safe_reveal') {
        const numReveals = Math.floor(pet.bonusVal * abilityPower);
        const safeHiddenTiles = newTiles.filter(
          (t) => !t.isMine && !t.isCheckpoint && !t.isStart && t.state === 'hidden'
        );
        let revealedAny = false;
        for (let i = 0; i < numReveals && safeHiddenTiles.length > 0; i += 1) {
          const randIdx = Math.floor(Math.random() * safeHiddenTiles.length);
          safeHiddenTiles[randIdx].state = 'revealed';
          safeHiddenTiles.splice(randIdx, 1);
          revealedAny = true;
        }
        if (revealedAny) triggerPetAnim('pet-bonus-sparky', 400);
      }

      const startPowerChance = getPlaygroundStartPowerupChance(playgroundLvl);
      if (startPowerChance > 0 && Math.random() < startPowerChance) {
        const startPowerups = ['shield', 'slowmo', 'magnet'];
        const randomPower = startPowerups[Math.floor(Math.random() * startPowerups.length)];
        registerTimeout(() => {
          if (phaseLockRef.current === 'playing') collectPowerup(randomPower);
        }, 450);
      }

      rowsColsRef.current = { rows: diff.rows, cols: diff.cols };
      setRows(diff.rows);
      setCols(diff.cols);
      setCheckpointPos({ r: checkpointR, c: checkpointC });
      commitTiles(newTiles);

      chickenRef.current = { r: startR, c: startC };
      setChicken({ r: startR, c: startC });
      moveSeqRef.current += 1;
      setVisitedTiles([{ r: startR, c: startC, id: moveSeqRef.current }]);

      timerVal.current = startTime;
      timerMaxVal.current = startTime;
      setTimer(startTime);
      setTimerMax(startTime);

      hasShieldRef.current = false;
      shieldHitsRef.current = 1;
      doubleScoreRef.current = false;
      magnetRef.current = false;
      slowMoRef.current = false;
      revealAllRef.current = false;
      shadowStepUsedRef.current = false;
      hasGoldenSeedRef.current = false;
      isInvincibleRef.current = false;
      comboRef.current = 0;
      comboMultRef.current = 1;
      lastMoveTimeRef.current = 0;
      tileSeedsCollectedRef.current = 0;
      elapsedPlayMsRef.current = 0;

      if (!isDaily) {
        gameStore.recordAchievementMax('earlyBird', lvl);
      }

      setHasShield(false);
      setShieldHits(1);
      setDoubleScore(false);
      setMagnetActive(false);
      setSlowMoActive(false);
      setSlowMoTimer(0);
      setMagnetTimer(0);
      setHasGoldenSeed(false);
      setRevealAllActive(false);
      setCombo(0);
      setVictoryWaves([]);
      setObstacle(null);
      setChickenAnim('idle');
      setEggFound(null);
      setIsNewRecord(false);

      levelRef.current = lvl;
      setLevel(lvl);
      phaseLockRef.current = 'playing';
      gamePhaseRef.current = 'playing';
      setGamePhase('playing');

      setTileSeedsCollected(0);
      setBaseLevelReward(0);
      setPetBonusSeeds(0);
      setSkillBonusSeeds(0);
      setMultiplierBonusSeeds(0);
      setLevelSeeds(0);
      setFloatingSeeds([]);

      setShowLevelSplash(true);
      registerTimeout(() => setShowLevelSplash(false), 900);
    },
    [
      clearAllTimers,
      collectPowerup,
      commitTiles,
      dailyConfig,
      has,
      hasSkinSkill,
      isDaily,
      registerTimeout,
      triggerPetAnim,
    ]
  );

  useEffect(() => {
    executeTileStepRef.current = executeTileStep;
  }, [executeTileStep]);

  // Initialize run cleanly using finalStartLevel (fixing Daily difficulty offset!)
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) initLevel(finalStartLevel, { resetRun: true });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finalStartLevel, isDaily]);

  // Main countdown & biome hazard timers
  useEffect(() => {
    if (gamePhase !== 'playing') return undefined;

    if (timerRef.current) clearInterval(timerRef.current);
    const buildings = gameStore.getBuildings();
    const nestLvl = Math.min(6, buildings.nest || 0);
    const nestBuff = Math.max(0.5, 1 - nestLvl * 0.05);

    timerRef.current = setInterval(() => {
      if (pauseRef.current || phaseLockRef.current !== 'playing') return;
      elapsedPlayMsRef.current += 100;
      const diff = diffRef.current;
      const drainRate = diff ? diff.timerSpeed : 1;
      const slowFactor = slowMoRef.current ? 0.5 : 1;
      const drain = (drainRate * slowFactor * nestBuff) / 10;
      timerVal.current = Math.max(0, timerVal.current - drain);
      setTimer(timerVal.current);

      if (timerVal.current <= 0) {
        handleTimeoutOrPossession();
      } else if (timerVal.current <= 5 && Math.random() < 0.25) {
        audio.timerLow();
      }
    }, 100);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [gamePhase, handleTimeoutOrPossession]);

  // Obstacles + Active Biome Hazards (fire, wind)
  useEffect(() => {
    if (gamePhase !== 'playing') return undefined;
    const diff = diffRef.current;

    if (diff && diff.obstacleFreq > 0) {
      const scheduleObstacle = () => {
        const delay = ((12 + Math.random() * 14) * 1000) / diff.obstacleFreq;
        obstacleTimerRef.current = setTimeout(() => {
          if (phaseLockRef.current !== 'playing') return;
          if (!pauseRef.current) {
            const types = ['thief', 'scramble'];
            triggerObstacle(types[Math.floor(Math.random() * types.length)]);
          }
          scheduleObstacle();
        }, delay);
      };
      scheduleObstacle();
    }

    if (biome.hazard === 'fire' || biome.hazard === 'wind') {
      const intervalMs = biome.hazard === 'fire' ? 10500 : 14000;
      hazardTimerRef.current = setInterval(() => {
        if (pauseRef.current || phaseLockRef.current !== 'playing') return;
        triggerObstacle(biome.hazard === 'fire' ? 'heat' : 'wind');
      }, intervalMs);
    }

    return () => {
      if (obstacleTimerRef.current) {
        clearTimeout(obstacleTimerRef.current);
        obstacleTimerRef.current = null;
      }
      if (hazardTimerRef.current) {
        clearInterval(hazardTimerRef.current);
        hazardTimerRef.current = null;
      }
    };
  }, [biome.hazard, gamePhase, level, triggerObstacle]);

  const handleTouchStartGrid = (e) => {
    const t = e.touches[0];
    setTouchStart({ x: t.clientX, y: t.clientY });
  };

  const handleTouchEndGrid = (e) => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    setTouchStart(null);

    if (Math.abs(dx) < 36 && Math.abs(dy) < 36) return;

    const dir =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? [0, 1]
          : [0, -1]
        : dy > 0
        ? [1, 0]
        : [-1, 0];

    const cur = chickenRef.current;
    const nr = cur.r + dir[0];
    const nc = cur.c + dir[1];
    const adjTile = tilesRef.current.find((tile) => tile.r === nr && tile.c === nc);
    if (adjTile) {
      executeTileStep(adjTile, true);
    }
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (showHelp) setShowHelp(false);
        else if (gamePhaseRef.current === 'playing') setShowQuitConfirm((prev) => !prev);
        return;
      }
      if (pauseRef.current || phaseLockRef.current !== 'playing') return;
      const keyMap = {
        ArrowUp: [-1, 0],
        w: [-1, 0],
        W: [-1, 0],
        ArrowDown: [1, 0],
        s: [1, 0],
        S: [1, 0],
        ArrowLeft: [0, -1],
        a: [0, -1],
        A: [0, -1],
        ArrowRight: [0, 1],
        d: [0, 1],
        D: [0, 1],
      };
      const dir = keyMap[e.key];
      if (!dir) return;
      e.preventDefault();
      const cur = chickenRef.current;
      const adjTile = tilesRef.current.find(
        (tile) => tile.r === cur.r + dir[0] && tile.c === cur.c + dir[1]
      );
      if (adjTile) executeTileStepRef.current?.(adjTile, true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showHelp]);

  const handleTopBack = useCallback(() => {
    if (
      gamePhaseRef.current === 'playing' &&
      (tileSeedsCollectedRef.current > 0 || clearedLevelsInRunRef.current.size > 0 || levelRef.current > 1)
    ) {
      setShowQuitConfirm(true);
      return;
    }
    propsRef.current.onBack();
  }, []);

  const confirmVoluntaryExit = useCallback(() => {
    setShowQuitConfirm(false);
    clearAllTimers();
    const exitHandler = propsRef.current.onVoluntaryExit;
    if (exitHandler) {
      exitHandler({
        level: levelRef.current,
        clearedCount: clearedLevelsInRunRef.current.size,
        tileSeeds: isReplayAttemptRef.current ? 0 : tileSeedsCollectedRef.current,
        runSeeds: runSeedsEarnedRef.current + tileSeedsCollectedRef.current,
      });
    } else {
      propsRef.current.onBack();
    }
  }, [clearAllTimers]);

  const handleLongPress = useCallback(
    (rawTile) => {
      if (frozen || showDailyIntro || showLevelSplash || showQuitConfirm) return;
      if (phaseLockRef.current !== 'playing') return;
      const tile = tilesRef.current.find((t) => t.r === rawTile.r && t.c === rawTile.c);
      if (!tile) return;
      if (!isAdjacent(tile, chickenRef.current)) return;
      if (tile.state !== 'hidden') return;

      const currentPeek = peekCountRef.current + 1;
      peekCountRef.current = currentPeek;

      let cost = has('fast_peek') ? 1 : 2;
      if (hasSkinSkill('ninja_smoke_bomb', 'ninja') && currentPeek % 3 === 0) {
        cost = 0;
      }

      timerVal.current = Math.max(0, timerVal.current - cost);
      setTimer(timerVal.current);

      if (timerVal.current <= 0) {
        handleTimeoutOrPossession();
        return;
      }

      audio.peek();

      commitTiles(
        tilesRef.current.map((t) =>
          t.r === tile.r && t.c === tile.c ? { ...t, state: 'peeked' } : t
        )
      );

      // Only hide real (non-fakeSafe) mines after 3s so fakeSafe does not leak!
      if (tile.isMine && !tile.isFakeSafe) {
        registerTimeout(() => {
          if (phaseLockRef.current !== 'playing') return;
          commitTiles(
            tilesRef.current.map((t) =>
              t.r === tile.r && t.c === tile.c && t.state === 'peeked' && !t.peekedByGhost
                ? { ...t, state: 'hidden' }
                : t
            )
          );
        }, 3000);
      }
    },
    [
      commitTiles,
      frozen,
      handleTimeoutOrPossession,
      has,
      hasSkinSkill,
      isAdjacent,
      registerTimeout,
      showDailyIntro,
      showLevelSplash,
      showQuitConfirm,
    ]
  );

  // Responsive grid sizing (fits 9 columns cleanly on 360px phones)
  useEffect(() => {
    const updateSize = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 3;
      const availW = Math.max(240, vw - 24 - (cols - 1) * gap);
      const availH = Math.max(240, vh * 0.56 - (rows - 1) * gap);
      const side = Math.min(Math.floor(availW / cols), Math.floor(availH / rows), 62);
      const finalSide = Math.max(30, side);
      setCellSize({ w: finalSide, h: finalSide });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [rows, cols]);

  const timerPct = timerMax > 0 ? Math.max(0, Math.min(100, (timer / timerMax) * 100)) : 0;
  const timerColor = timerPct > 50 ? '#22C55E' : timerPct > 25 ? '#F59E0B' : '#EF4444';

  return (
    <div
      className={`gameplay-screen ${shaking ? 'screen-shake' : ''}`}
      style={{
        background: `linear-gradient(160deg, ${biome.color} 0%, #171f66 55%, #0f172a 100%)`,
      }}
      onTouchStart={handleTouchStartGrid}
      onTouchEnd={handleTouchEndGrid}
    >
      <div
        className="death-flash-overlay"
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(239, 68, 68, 0.35)',
          zIndex: 999,
          pointerEvents: 'none',
          opacity: deathFlash ? 1 : 0,
          transition: 'opacity 0.4s ease-out',
        }}
      />
      <div
        className="tension-overlay"
        style={{
          position: 'fixed',
          inset: 0,
          background: 'radial-gradient(circle, transparent 52%, rgba(239,68,68,0.45) 100%)',
          zIndex: 998,
          pointerEvents: 'none',
          opacity: timerPct <= 25 && gamePhase === 'playing' ? 1 : 0,
          animation: timerPct <= 25 && gamePhase === 'playing' ? 'tension-pulse 0.8s infinite' : 'none',
          transition: 'opacity 0.5s ease-out',
        }}
      />

      <TopBar
        title={isDaily ? 'DAILY RUN' : biome.name.toUpperCase()}
        onBack={handleTopBack}
        showSeeds={false}
        petOverride={finalPet}
        onHelp={() => setShowHelp(true)}
      />

      {showDailyIntro && (
        <DailyIntroModal config={dailyConfig} onStart={() => setShowDailyIntro(false)} />
      )}

      {showLevelSplash && (
        <div className="fixed inset-0 flex items-center justify-center z-[100] pointer-events-none">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1.05, opacity: 1 }}
            exit={{ scale: 1.3, opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="text-gold font-black text-5xl tracking-tight"
            style={{ textShadow: '0 4px 0 #7C2D12, 0 10px 24px rgba(0,0,0,0.6)' }}
          >
            LEVEL {level}
          </motion.div>
        </div>
      )}

      <ObstacleOverlay obstacle={obstacle} onDone={() => setObstacle(null)} />

      <div className="hud-v3">
        <div className="hud-row hud-row--top">
          <div className="hud-level-badge">Lv.{level}</div>

          <div className="hud-timer-wrap">
            <div className={`hud-timer-bar ${slowMoActive ? 'hud-timer--slow' : ''}`}>
              <div className="hud-timer-fill" style={{ width: `${timerPct}%`, background: timerColor }} />
              <span className="hud-timer-text">{Math.ceil(timer)}s</span>
            </div>
          </div>

          <div className="hud-seeds-chip flex items-center gap-1.5">
            <Sprite sheet="items" frame="seed" size={16} />
            <span className="hud-seeds-val">{seeds}</span>
          </div>
        </div>

        <div className="hud-row hud-row--bottom">
          {warpAvailable && (
            <button
              type="button"
              className={`hud-warp-btn ${warpArmed ? 'hud-warp-btn--armed' : ''}`}
              onClick={() => {
                warpArmedRef.current = !warpArmedRef.current;
                setWarpArmed(warpArmedRef.current);
              }}
            >
              ⚡ {warpArmed ? 'TAP TILE' : 'WARP'}
            </button>
          )}

          <div className="hud-status-row">
            {combo > 1 && (
              <div className="hud-badge hud-badge--combo">
                {combo}x <span className="hud-badge-sub">COMBO</span>
              </div>
            )}
            {hasShield && (
              <div className="hud-badge hud-badge--shield flex items-center gap-1">
                <Sprite sheet="items" frame="shield" size={15} />
                <span>{shieldHits > 1 ? `x${shieldHits}` : ''}</span>
              </div>
            )}
            {doubleScore && (
              <div className="hud-badge hud-badge--double flex items-center gap-1">
                <Sprite sheet="items" frame="doublescore" size={15} />
                <span>2X</span>
              </div>
            )}
            {hasGoldenSeed && (
              <div className="hud-badge hud-badge--double flex items-center gap-1">
                <Sprite sheet="items" frame="golden_seed" size={15} />
                <span>GOLD</span>
              </div>
            )}
            {slowMoActive && (
              <div className="hud-badge hud-badge--slow flex items-center gap-1">
                <Sprite sheet="items" frame="slowmo" size={15} />
                <span>{slowMoTimer}s</span>
              </div>
            )}
            {magnetActive && (
              <div className="hud-badge hud-badge--combo flex items-center gap-1">
                <Sprite sheet="items" frame="magnet" size={15} />
                <span>{magnetTimer}s</span>
              </div>
            )}
            {revealAllActive && (
              <div className="hud-badge hud-badge--shield flex items-center gap-1">
                <Sprite sheet="items" frame="reveal" size={15} />
                <span>SCAN</span>
              </div>
            )}
            {mineSkipCharges > 0 && (
              <div className="hud-badge hud-badge--skip flex items-center gap-1">
                <PlayIcon size={12} className="-rotate-90" />
                <span>{mineSkipCharges}</span>
              </div>
            )}
            {!warpAvailable &&
              combo <= 1 &&
              !hasShield &&
              !doubleScore &&
              !hasGoldenSeed &&
              !slowMoActive &&
              !magnetActive &&
              !revealAllActive &&
              mineSkipCharges <= 0 &&
              modifiers.length === 0 && (
                <div className="hud-powerup-empty">No Buff</div>
              )}
            {modifiers.map((mod) => (
              <div key={mod} className="hud-badge hud-badge--biome uppercase text-[10px]">
                {mod}
              </div>
            ))}
            {isDaily &&
              dailyConfig.activeMutators.map((m) => (
                <div
                  key={m.id}
                  className="hud-badge bg-white/15 flex items-center justify-center"
                  title={m.name}
                  style={{ width: '26px', height: '26px', padding: 0 }}
                >
                  <MutatorIcon icon={m.icon} size={15} />
                </div>
              ))}
          </div>
        </div>
      </div>

      <div className="grid-container">
        <div
          className="grid"
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${cols}, ${cellSize.w}px)`,
            gridTemplateRows: `repeat(${rows}, ${cellSize.h}px)`,
            gap: '3px',
            position: 'relative',
          }}
        >
          {tiles.map((tile) => {
            const adj = isAdjacent(tile, chicken);
            const showShadow =
              !isBlindMutator &&
              hasSkinSkill('ninja_assassins_eye', 'ninja') &&
              adj &&
              tile.state === 'hidden' &&
              tile.isMine;

            const isCurrent = tile.r === chicken.r && tile.c === chicken.c;
            const isWarpTarget =
              warpArmed && tile.state === 'revealed' && !adj && !isCurrent;
            const dist = Math.max(Math.abs(tile.r - chicken.r), Math.abs(tile.c - chicken.c));
            const isFoggy = biome.hazard === 'fog' && !revealAllActive && dist > 2;

            return (
              <Tile
                key={`${tile.r}-${tile.c}`}
                tile={tile}
                tileStyle={equippedTile !== 'classic' ? equippedTile : biome.tileStyle}
                isAdjacent={adj}
                isWarpTarget={isWarpTarget}
                onTap={(t) => executeTileStep(t, true)}
                onLongPress={handleLongPress}
                cellW={cellSize.w}
                cellH={cellSize.h}
                showShadow={showShadow}
                isFoggy={isFoggy}
                isCurrent={isCurrent}
              />
            );
          })}

          {victoryWaves.map((waveId, idx) => (
            <div
              key={waveId}
              className="success-ring"
              style={{
                left: checkpointPos.c * (cellSize.w + 3) + cellSize.w / 2,
                top: checkpointPos.r * (cellSize.h + 3) + cellSize.h / 2,
                animationDelay: `${idx * 0.18}s`,
              }}
            />
          ))}

          <div
            className="trail-overlay"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
              zIndex: 15,
            }}
          >
            {equippedTrail !== 'none' &&
              visitedTiles.slice(-14, -1).map((pos, i, arr) => {
                const totalW = cols * cellSize.w + (cols - 1) * 3;
                const totalH = rows * cellSize.h + (rows - 1) * 3;
                const centerX = ((pos.c * (cellSize.w + 3) + cellSize.w / 2) / totalW) * 100;
                const centerY = ((pos.r * (cellSize.h + 3) + cellSize.h / 2) / totalH) * 100;
                const dotSeed = pos.r * 100 + pos.c;
                const numDots = 2 + (dotSeed % 3);

                return Array.from({ length: numDots }).map((_, j) => {
                  const pSeed = dotSeed + j * 37;
                  const offsetX = Math.sin(pSeed) * 4;
                  const offsetY = Math.cos(pSeed * 0.8) * 3 + 2;

                  return (
                    <TrailParticle
                      key={`trail-${pos.id ?? i}-${j}`}
                      x={centerX + offsetX}
                      y={centerY + offsetY}
                      trailId={equippedTrail}
                      index={i + 1}
                      particleIndex={j}
                      total={arr.length}
                    />
                  );
                });
              })}
          </div>

          <div
            className="chicken-overlay"
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            <Chicken
              skin={finalSkin}
              animState={chickenAnim}
              position={chicken}
              cellW={cellSize.w}
              cellH={cellSize.h}
              gap={3}
              isMagnetActive={magnetActive}
              skinSkillAnim={skinSkillAnim}
              tiles={tiles}
            />
            {finalPet && (
              <Pet
                petId={finalPet}
                position={chicken}
                cellW={cellSize.w}
                cellH={cellSize.h}
                gap={3}
                animClass={petAnim}
                mood={
                  chickenAnim === 'explode' || chickenAnim === 'death'
                    ? 'sad'
                    : chickenAnim === 'celebrate'
                    ? 'happy'
                    : 'normal'
                }
              />
            )}
          </div>

          {floatingSeeds.map((fs) => (
            <div
              key={fs.id}
              className="floating-seed-popup"
              style={{
                left: fs.x,
                top: fs.y,
              }}
            >
              +{fs.amount} <Sprite sheet="items" frame="seed" size={16} />
            </div>
          ))}
        </div>
      </div>

      {level === 1 && gamePhase === 'playing' && (
        <div className="hint-bar">
          Tap, swipe, or arrow keys to hop • Numbers show nearby mines • Long-press to peek (-2s)
        </div>
      )}

      {showQuitConfirm && (
        <div className="modal-backdrop modal-backdrop--visible">
          <div className="modal-card p-6 text-center max-w-xs w-full">
            <div className="mo-title mb-2" style={{ fontSize: '24px' }}>
              LEAVE RUN?
            </div>
            <p className="text-secondary text-sm font-semibold mb-5">
              Collected seeds ({tileSeedsCollected}) and progress so far will be saved.
            </p>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                className="mo-btn mo-btn--retry"
                onClick={() => setShowQuitConfirm(false)}
              >
                KEEP PLAYING
              </button>
              <button type="button" className="mo-btn mo-btn--home" onClick={confirmVoluntaryExit}>
                SAVE & EXIT
              </button>
            </div>
          </div>
        </div>
      )}

      {gamePhase === 'gameover' && (
        <GameOverModal
          level={level}
          seeds={runSeedsEarned + tileSeedsCollected}
          skinId={finalSkin}
          isNewRecord={isNewRecord}
          reason={gameOverReason}
          isDaily={isDaily}
          onRetry={() => initLevel(finalStartLevel, { resetRun: true })}
          onHome={onBack}
        />
      )}

      {gamePhase === 'levelcomplete' && (
        <LevelClearModal
          level={level}
          seeds={levelSeeds}
          timeLeft={levelTimeLeft}
          isDaily={isDaily}
          isReplay={isReplayClear}
          feathersEarned={feathersEarned}
          eggDustSeeds={eggDustSeeds}
          skinId={finalSkin}
          tileSeedsCollected={tileSeedsCollected}
          baseLevelReward={baseLevelReward}
          petBonusSeeds={petBonusSeeds}
          skillBonusSeeds={skillBonusSeeds}
          multiplierBonusSeeds={multiplierBonusSeeds}
          eggFound={eggFound}
          onHome={onBack}
          onReplay={() => initLevel(level, { resetRun: false, isReplay: true })}
          onNext={() => initLevel(level + 1, { resetRun: false, isReplay: false })}
        />
      )}

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Gameplay Tips"
            onClose={() => setShowHelp(false)}
            content={[
              { heading: 'Movement', text: 'Tap, swipe, or use Arrow / WASD keys to hop onto adjacent tiles.' },
              { heading: 'Mine Numbers', text: 'Revealed tiles show how many mines hide in the 8 surrounding squares (watch for disguised traps at Level 8+!).' },
              { heading: 'Peek', text: 'Long-press any adjacent hidden stone to peek (-2s; -1s with Quick Eyes) without breaking combo!' },
              { heading: 'Power-Ups & Hazards', text: 'Grab Shields, Slow-Mo Hourglasses, Spyglass Reveals, Magnets, and 2X Stars. Watch for Biome hazards!' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
