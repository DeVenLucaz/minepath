import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { gameStore } from '../store/gameStore';
import { playerStore } from '../store/playerStore';
import { audio } from '../audio/engine';
import { TILE_STYLES } from '../data/skins';
import { PETS } from '../data/pets';
import {
  getEndlessTileSeedAmount,
  getEndlessFloorBonus,
  getNestXpMult,
  getPetAbilityPower,
} from '../data/economy';
import ChickenSVG from './ChickenSVG';
import PetSVG from './PetSVG';
import TopBar from './TopBar';
import HelpModal from './HelpModal';
import { TrailParticle } from './TrailParticle';
import { Sprite } from './Sprite';
import { FeatIcon, MineIcon, SlowMoIcon, SeedIcon, EndlessIcon, CheckIcon } from './Icons';
import '../Styles/endless.css';

const THEMES = {
  CLASSIC: { id: 'classic', name: 'Meadow', color: '#172554', hazard: 'none' },
  LAVA: { id: 'lava', name: 'Lava', color: '#450a0a', hazard: 'lava' },
  ICE: { id: 'ice', name: 'Glacier', color: '#0c2d48', hazard: 'ice' },
  JUNGLE: { id: 'jungle', name: 'Swamp', color: '#064e3b', hazard: 'jungle' },
  GALAXY: { id: 'galaxy', name: 'Galaxy', color: '#2e1065', hazard: 'galaxy' },
};

const SPECIAL_THEMES = [THEMES.LAVA, THEMES.ICE, THEMES.JUNGLE, THEMES.GALAXY];

const BIOME_ICONS = {
  classic: FeatIcon,
  lava: MineIcon,
  ice: SlowMoIcon,
  jungle: SeedIcon,
  galaxy: EndlessIcon,
};

const GRID_SIZE = 6;
const ROWS_PER_FLOOR = 6;
const VISIBLE_ROWS = 8;
const TOTAL_ROWS_BUFFER = 11;
const INITIAL_SCROLL_SPEED = 0.48;
const POWERUP_TYPES = ['shield', 'slowmo', 'reveal', 'magnet', 'doublescore'];

const ENDLESS_ADJ_COLORS = {
  1: '#93C5FD',
  2: '#86EFAC',
  3: '#FCA5A5',
  4: '#C4B5FD',
  5: '#FCD34D',
  6: '#67E8F9',
  7: '#F9A8D4',
  8: '#FFFFFF',
};

function getPowerupIcon(type, size = 20) {
  const spriteMap = {
    shield: 'shield',
    slowmo: 'slowmo',
    reveal: 'reveal',
    magnet: 'magnet',
    doublescore: 'doublescore',
  };
  return <Sprite sheet="items" frame={spriteMap[type] || 'doublescore'} size={size} />;
}

function getThemeForFloor(floorNum, zoneOrder) {
  if (floorNum <= 1 || floorNum % 5 === 0) return THEMES.CLASSIC;
  const blockIdx = Math.floor(floorNum / 5);
  return zoneOrder[blockIdx % zoneOrder.length] || THEMES.LAVA;
}

function recomputeEndlessAdjMines(rows) {
  return rows.map((row, r) =>
    row.map((tile, c) => {
      if (tile.isMine) return { ...tile, adjMines: 0 };
      let count = 0;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < rows.length && nc >= 0 && nc < row.length && rows[nr][nc]?.isMine) {
            count += 1;
          }
        }
      }
      return { ...tile, adjMines: count };
    })
  );
}

function pickNextSafeCol(prevCol) {
  const options = [];
  for (let dc = -1; dc <= 1; dc += 1) {
    const nc = prevCol + dc;
    if (nc >= 0 && nc < GRID_SIZE) options.push(nc);
  }
  return options[Math.floor(Math.random() * options.length)];
}

function generateRow(rowNum, difficulty, zoneTheme, forceSafeCol = null, corridorCol = null) {
  const floorNum = Math.floor(rowNum / ROWS_PER_FLOOR) + 1;
  const isSafeFloor = floorNum % 5 === 0;
  const makeAllSafe = isSafeFloor || forceSafeCol !== null;
  const guaranteedCol = forceSafeCol !== null ? forceSafeCol : corridorCol;

  let mineCount = 1;
  if (!makeAllSafe) {
    const twoMineChance = Math.min(0.85, 0.25 + Math.max(0, difficulty - 40) * 0.005);
    const threeMineChance = difficulty >= 115 ? Math.min(0.42, (difficulty - 105) * 0.004) : 0;
    const roll = Math.random();
    if (roll < threeMineChance) mineCount = 3;
    else if (roll < twoMineChance) mineCount = 2;
  }

  const row = Array.from({ length: GRID_SIZE }, (_, idx) => ({
    id: `${rowNum}-${idx}`,
    rowNum,
    floorNum,
    isSafeFloor,
    zoneId: zoneTheme.id,
    state: isSafeFloor ? 'revealed' : idx === forceSafeCol ? 'revealed' : 'hidden',
    isMine: false,
    hasSeed: !makeAllSafe
      ? Math.random() < 0.26
      : isSafeFloor
      ? Math.random() < 0.42
      : false,
    powerup: null,
    adjMines: 0,
    peekUntil: 0,
    peekedByScan: false,
  }));

  if (!isSafeFloor) {
    let placed = 0;
    let attempts = 0;
    while (placed < mineCount && attempts < 28) {
      attempts += 1;
      const c = Math.floor(Math.random() * GRID_SIZE);
      if (c === guaranteedCol) continue;
      if (!row[c].isMine) {
        row[c].isMine = true;
        row[c].hasSeed = false;
        placed += 1;
      }
    }

    if (forceSafeCol === null && Math.random() < 0.08) {
      const candidates = row.filter((t) => !t.isMine);
      if (candidates.length > 0) {
        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
        chosen.powerup = POWERUP_TYPES[Math.floor(Math.random() * POWERUP_TYPES.length)];
        chosen.hasSeed = false;
      }
    }
  }

  return row;
}

function getPeekMaxForPlayer(skills) {
  return skills.includes('fast_peek') ? 3 : 2;
}

function buildInitialEndlessSim() {
  const zoneOrder = [...SPECIAL_THEMES].sort(() => Math.random() - 0.5);
  const initialRows = [];
  let safeCol = 2;
  for (let i = 0; i < TOTAL_ROWS_BUFFER; i += 1) {
    safeCol = i <= 2 ? 2 : pickNextSafeCol(safeCol);
    const floorNum = Math.floor(i / ROWS_PER_FLOOR) + 1;
    const rowTheme = getThemeForFloor(floorNum, zoneOrder);
    initialRows.push(generateRow(i, 40, rowTheme, i === 2 ? 2 : null, safeCol));
  }
  const equippedPet = gameStore.getEquippedPet();
  const equippedSkin = gameStore.getEquippedSkin();
  const skills = playerStore.getSkills();
  const startPeekMax = getPeekMaxForPlayer(skills);

  return {
    rows: recomputeEndlessAdjMines(initialRows),
    chicken: { r: 2, c: 2 },
    safeCol,
    zoneOrder,
    scrollPos: 0,
    totalRowsGenerated: TOTAL_ROWS_BUFFER - 1,
    floor: 1,
    highestFloorAwarded: 1,
    theme: THEMES.CLASSIC,
    difficulty: 40,
    scrollSpeed: INITIAL_SCROLL_SPEED,
    lavaElapsed: 0,
    galaxyCooldown: 0,
    runSeeds: 0,
    saveCharges: equippedPet === 'bunn_bunn' ? 1 : 0,
    shadowReady: equippedSkin === 'ninja' && skills.includes('ninja_shadow_step'),
    peekCharges: startPeekMax,
    peekMax: startPeekMax,
    combo: 0,
    bestCombo: 0,
    comboAwarded: false,
    lastStepAt: 0,
    hops: 0,
    slowMoTimer: 0,
    magnetTimer: 0,
    doubleTimer: 0,
    revealTimer: 0,
    trail: [],
    trailSeq: 1,
    floatingSeeds: [],
    floatingSeq: 1,
    prevBestFloor: gameStore.getBestEndless(),
    xpEarned: 0,
    isNewBestFloor: false,
    runRecorded: false,
    gameOver: false,
  };
}

function computeEndlessCellSize() {
  if (typeof window === 'undefined') return 50;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const side = Math.min(
    Math.floor((vw - 30) / GRID_SIZE),
    Math.floor((vh * 0.54) / VISIBLE_ROWS),
    56
  );
  return Math.max(34, side);
}

function spawnFloatingSeedHelper(s, r, c, amount) {
  s.floatingSeq += 1;
  s.floatingSeeds.push({ id: s.floatingSeq, r, c, amount, ttl: 0.75 });
}

function awardEndlessSeedHelper(s, tile, r, c, countMult = 1) {
  if (!tile?.hasSeed) return;
  tile.hasSeed = false;
  const skills = playerStore.getSkills();
  let amt = getEndlessTileSeedAmount(s.floor) * countMult;
  if (skills.includes('seed_finder') && Math.random() < 0.08) {
    amt += 1;
  }
  if (s.combo >= 10) amt = Math.ceil(amt * 1.8);
  else if (s.combo >= 6) amt = Math.ceil(amt * 1.5);
  else if (s.combo >= 3) amt = Math.ceil(amt * 1.25);

  if (s.doubleTimer > 0) amt *= 2;

  s.runSeeds += amt;
  gameStore.addSeeds(amt);
  gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);
  audio.seedCollect();
  spawnFloatingSeedHelper(s, r, c, amt);
}

function collectEndlessPowerupHelper(s, pType, flashHazard) {
  if (!pType) return;
  audio.powerupCollect();
  audio.vibrate(45);
  const skills = playerStore.getSkills();

  if (pType === 'shield') {
    const gain = skills.includes('shield_master') ? 2 : 1;
    s.saveCharges = Math.min(3, s.saveCharges + gain);
    gameStore.incrementAchievement('fearless', 1);
    flashHazard(`+${gain} SHIELD!`);
  } else if (pType === 'slowmo') {
    s.slowMoTimer = 5;
    flashHazard('SCROLL FREEZE (5s)!');
  } else if (pType === 'magnet') {
    s.magnetTimer = 8;
    flashHazard('SEED MAGNET (8s)!');
  } else if (pType === 'doublescore') {
    s.doubleTimer = 8;
    flashHazard('2X LOOT (8s)!');
  } else if (pType === 'reveal') {
    s.revealTimer = 3.5;
    const range = skills.includes('wider_vision') ? 4 : 3;
    s.rows.forEach((row, r) => {
      if (r >= s.chicken.r - 1 && r <= s.chicken.r + range) {
        row.forEach((t) => {
          if (t.state === 'hidden' && t.isMine) {
            t.state = 'peeked';
            t.peekedByScan = true;
          }
        });
      }
    });
    flashHazard('MINE SCANNER!');
  }
}

function shiftTowerRowHelper(s) {
  s.totalRowsGenerated += 1;
  s.safeCol = pickNextSafeCol(s.safeCol);
  const nextRowNum = s.totalRowsGenerated;
  const nextFloorNum = Math.floor(nextRowNum / ROWS_PER_FLOOR) + 1;
  const nextTheme = getThemeForFloor(nextFloorNum, s.zoneOrder);
  const nextRow = generateRow(nextRowNum, s.difficulty, nextTheme, null, s.safeCol);

  s.rows = recomputeEndlessAdjMines([...s.rows.slice(1), nextRow]);
  s.chicken = { r: s.chicken.r - 1, c: s.chicken.c };
  s.trail = s.trail.map((pt) => ({ ...pt, r: pt.r - 1 })).filter((pt) => pt.r >= 0);
  s.floatingSeeds = s.floatingSeeds.map((fs) => ({ ...fs, r: fs.r - 1 })).filter((fs) => fs.r >= 0);
}

function checkFloorAdvancementHelper(s, { equippedPet, equippedSkin, flashHazard }) {
  const standingRow = s.rows[s.chicken.r];
  const targetFloor = standingRow?.[0]?.floorNum || s.floor;
  if (targetFloor <= s.floor) return;

  const buildings = gameStore.getBuildings();
  const pet = PETS.find((p) => p.id === equippedPet) || null;
  const petLvl = pet ? gameStore.getPetLevel(pet.id) : 1;
  const abilityPower = getPetAbilityPower(buildings.playground || 0, petLvl);
  const skills = playerStore.getSkills();
  const hasSeedFinder = skills.includes('seed_finder');

  for (let f = s.floor; f < targetFloor; f += 1) {
    const { seeds: floorSeeds, feathers: floorFeathers } = getEndlessFloorBonus(f, {
      siloLevel: buildings.silo || 0,
      hasSeedFinder,
      pet,
      abilityPower,
    });
    s.runSeeds += floorSeeds;
    gameStore.addSeeds(floorSeeds);
    gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);

    if (floorFeathers > 0) {
      playerStore.addFeathers(floorFeathers);
      audio.featherEarned();
      flashHazard(`FLOOR ${f} CLEAR! +${floorSeeds} 🌱 +${floorFeathers} 🪶`);
    }
  }

  s.floor = targetFloor;
  gameStore.updateBestEndless(s.floor);

  const newTheme = getThemeForFloor(s.floor, s.zoneOrder);
  const themeChanged = newTheme.id !== s.theme.id;
  s.theme = newTheme;

  s.difficulty = Math.min(200, 40 + Math.floor((s.floor - 1) / 5) * 18);
  s.scrollSpeed = Math.min(1.35, INITIAL_SCROLL_SPEED + Math.floor((s.floor - 1) / 5) * 0.08);

  s.peekMax = getPeekMaxForPlayer(skills);
  s.peekCharges = s.peekMax;

  if (pet?.bonus === 'safe_reveal' && s.rows[s.chicken.r + 1]) {
    const safeAbove = s.rows[s.chicken.r + 1].filter((t) => !t.isMine && t.state === 'hidden');
    if (safeAbove.length > 0) {
      safeAbove[Math.floor(Math.random() * safeAbove.length)].state = 'revealed';
    }
  }
  if (pet?.bonus === 'mine_skip' && s.floor % 5 === 0 && s.saveCharges < 1) {
    s.saveCharges = 1;
  }
  if (equippedSkin === 'ninja' && skills.includes('ninja_shadow_step')) {
    s.shadowReady = true;
  }

  if (s.floor % 5 === 0) {
    audio.safeFloor();
    flashHazard(`SAFE FLOOR ${s.floor}!`);
  } else if (themeChanged && newTheme.id !== 'classic') {
    flashHazard(`${newTheme.name.toUpperCase()} ZONE!`);
  }
}

function runEndlessStep(s, dr, dc, allowIceSlide, ctx) {
  if (!s || s.gameOver) return;
  const { equippedPet, equippedSkin, flashHazard, onMoveAnim, onEndRun } = ctx;

  const nr = s.chicken.r + dr;
  const nc = s.chicken.c + dc;
  if (nr < 0 || nc < 0 || nc >= GRID_SIZE || nr >= s.rows.length) return;

  const target = s.rows[nr][nc];
  const wasHidden = target.state === 'hidden' || target.state === 'peeked';
  target.state = 'revealed';

  if (target.isMine) {
    const skills = playerStore.getSkills();
    const canSpaceDodge = equippedSkin === 'space' && skills.includes('space_zero_gravity') && Math.random() < 0.15;
    const canGhostPhase = equippedSkin === 'ghost' && skills.includes('ghost_phase_through') && Math.random() < 0.2;
    const canTough = skills.includes('tough_feathers') && Math.random() < 0.05;

    if (s.shadowReady) {
      s.shadowReady = false;
      target.isMine = false;
      s.rows = recomputeEndlessAdjMines(s.rows);
      flashHazard('SHADOW STEP SAVE!');
      audio.powerupCollect();
    } else if (s.saveCharges > 0) {
      s.saveCharges -= 1;
      target.isMine = false;
      s.rows = recomputeEndlessAdjMines(s.rows);
      flashHazard('SHIELD SAVED!');
      audio.powerupCollect();
    } else if (canSpaceDodge || canGhostPhase || canTough) {
      target.isMine = false;
      s.rows = recomputeEndlessAdjMines(s.rows);
      flashHazard('DODGED MINE!');
      audio.powerupCollect();
    } else {
      audio.vibrate([90, 40, 90]);
      onEndRun();
      return;
    }
  }

  audio.safeTap();

  const prevR = s.chicken.r;
  const prevC = s.chicken.c;
  s.trailSeq += 1;
  s.trail = [...s.trail.slice(-11), { r: prevR, c: prevC, id: s.trailSeq }];
  s.chicken = { r: nr, c: nc };
  s.lavaElapsed = 0;
  s.hops += 1;
  gameStore.incrementAchievement('roadRunner', 1);

  const now = Date.now();
  if (wasHidden) {
    s.combo = now - s.lastStepAt < 1800 ? s.combo + 1 : 1;
    s.lastStepAt = now;
    if (s.combo > s.bestCombo) s.bestCombo = s.combo;
    if (s.combo >= 6 && !s.comboAwarded) {
      s.comboAwarded = true;
      gameStore.incrementAchievement('comboKing', 1);
    }
  } else if (s.combo > 0 && now - s.lastStepAt < 1800) {
    s.lastStepAt = now;
  } else if (now - s.lastStepAt >= 1800) {
    s.combo = 0;
    s.comboAwarded = false;
  }

  onMoveAnim();

  if (target.powerup) {
    const picked = target.powerup;
    target.powerup = null;
    collectEndlessPowerupHelper(s, picked, flashHazard);
  }
  awardEndlessSeedHelper(s, target, nr, nc);

  if (s.magnetTimer > 0) {
    for (let mdr = -1; mdr <= 1; mdr += 1) {
      for (let mdc = -1; mdc <= 1; mdc += 1) {
        const mr = nr + mdr;
        const mc = nc + mdc;
        const nb = s.rows[mr]?.[mc];
        if (nb && !nb.isMine) {
          const pulledPow = nb.powerup;
          nb.powerup = null;
          if (pulledPow) collectEndlessPowerupHelper(s, pulledPow, flashHazard);
          if (nb.hasSeed) awardEndlessSeedHelper(s, nb, mr, mc);
        }
      }
    }
  }

  // Ice hazard: 22% chance to glide 1 extra safe tile in same direction
  if (allowIceSlide && s.theme.hazard === 'ice' && Math.random() < 0.22) {
    const sr = nr + dr;
    const sc = nc + dc;
    const slideTarget = s.rows[sr]?.[sc];
    if (slideTarget && !slideTarget.isMine) {
      slideTarget.state = 'revealed';
      s.chicken = { r: sr, c: sc };
      s.hops += 1;
      gameStore.incrementAchievement('roadRunner', 1);
      const sp = slideTarget.powerup;
      slideTarget.powerup = null;
      if (sp) collectEndlessPowerupHelper(s, sp, flashHazard);
      awardEndlessSeedHelper(s, slideTarget, sr, sc);
      flashHazard('ICE SLIP!');
    }
  }

  while (!s.gameOver && s.chicken.r >= 5) {
    shiftTowerRowHelper(s);
    s.scrollPos = Math.min(s.scrollPos, 0.2);
  }

  checkFloorAdvancementHelper(s, { equippedPet, equippedSkin, flashHazard });
}

function runEndlessPeek(s, r, c, flashHazard) {
  if (!s || s.gameOver) return false;
  const cur = s.chicken;
  const dr = r - cur.r;
  const dc = c - cur.c;
  if (Math.abs(dr) + Math.abs(dc) !== 1) return false;

  const tile = s.rows[r]?.[c];
  if (!tile || tile.state !== 'hidden') return false;
  if (s.peekCharges <= 0) {
    flashHazard('NO PEEKS LEFT THIS FLOOR!');
    return false;
  }

  s.peekCharges -= 1;
  tile.state = 'peeked';
  tile.peekUntil = Date.now() + 3000;
  tile.peekedByScan = false;
  audio.peek();
  return true;
}

function runEndlessTick(s, dt, now, ctx) {
  if (!s || s.gameOver) return;
  const { equippedPet, equippedSkin, flashHazard, onEndRun } = ctx;

  if (s.slowMoTimer > 0) s.slowMoTimer = Math.max(0, s.slowMoTimer - dt);
  if (s.magnetTimer > 0) s.magnetTimer = Math.max(0, s.magnetTimer - dt);
  if (s.doubleTimer > 0) s.doubleTimer = Math.max(0, s.doubleTimer - dt);

  if (s.revealTimer > 0) {
    s.revealTimer = Math.max(0, s.revealTimer - dt);
    if (s.revealTimer === 0) {
      s.rows.forEach((row) => {
        row.forEach((t) => {
          if (t.state === 'peeked' && t.peekedByScan) {
            t.state = 'hidden';
            t.peekedByScan = false;
          }
        });
      });
    }
  }

  s.rows.forEach((row) => {
    row.forEach((t) => {
      if (t.state === 'peeked' && !t.peekedByScan && t.peekUntil > 0 && now >= t.peekUntil) {
        t.state = 'hidden';
        t.peekUntil = 0;
      }
    });
  });

  if (s.floatingSeeds.length > 0) {
    s.floatingSeeds = s.floatingSeeds
      .map((fs) => ({ ...fs, ttl: fs.ttl - dt }))
      .filter((fs) => fs.ttl > 0);
  }

  const scrollFactor = s.slowMoTimer > 0 ? 0.15 : 1;
  s.scrollPos += s.scrollSpeed * scrollFactor * dt;

  if (s.scrollPos >= 1) {
    s.scrollPos -= 1;
    shiftTowerRowHelper(s);

    if (s.chicken.r < 0) {
      onEndRun();
      return;
    }
    checkFloorAdvancementHelper(s, { equippedPet, equippedSkin, flashHazard });
  }

  if (s.theme.hazard === 'lava' && s.slowMoTimer <= 0) {
    s.lavaElapsed += dt;
    if (s.lavaElapsed >= 4) {
      onEndRun();
      return;
    }
  } else {
    s.lavaElapsed = 0;
  }

  if (s.theme.hazard === 'galaxy') {
    s.galaxyCooldown += dt;
    if (s.galaxyCooldown >= 3.2) {
      s.galaxyCooldown = 0;
      const dir = Math.random() < 0.5 ? -1 : 1;
      const altCol = s.chicken.c + dir;
      const curRow = s.rows[s.chicken.r];
      if (altCol >= 0 && altCol < GRID_SIZE && curRow && !curRow[altCol].isMine) {
        curRow[altCol].state = 'revealed';
        s.chicken = { r: s.chicken.r, c: altCol };
        s.hops += 1;
        gameStore.incrementAchievement('roadRunner', 1);
        const gp = curRow[altCol].powerup;
        curRow[altCol].powerup = null;
        if (gp) collectEndlessPowerupHelper(s, gp, flashHazard);
        awardEndlessSeedHelper(s, curRow[altCol], s.chicken.r, altCol);
        flashHazard('GRAVITY PULL!');
      }
    }
  } else {
    s.galaxyCooldown = 0;
  }
}

export default function EndlessTileScreen({ onBack }) {
  const [floor, setFloor] = useState(1);
  const [theme, setTheme] = useState(THEMES.CLASSIC);
  const [difficulty, setDifficulty] = useState(40);
  const [rows, setRows] = useState([]);
  const [chicken, setChicken] = useState({ r: 2, c: 2 });
  const [scrollPos, setScrollPos] = useState(0);
  const [runSeeds, setRunSeeds] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [lavaTimer, setLavaTimer] = useState(0);
  const [hazardNote, setHazardNote] = useState('');
  const [totalSeeds, setTotalSeeds] = useState(() => gameStore.getSeeds());
  const [saveCharges, setSaveCharges] = useState(0);
  const [peekCharges, setPeekCharges] = useState(2);
  const [combo, setCombo] = useState(0);
  const [slowMoTimer, setSlowMoTimer] = useState(0);
  const [magnetTimer, setMagnetTimer] = useState(0);
  const [doubleTimer, setDoubleTimer] = useState(0);
  const [revealTimer, setRevealTimer] = useState(0);
  const [trail, setTrail] = useState([]);
  const [floatingSeeds, setFloatingSeeds] = useState([]);
  const [chickenMood, setChickenMood] = useState('normal');
  const [summaryStats, setSummaryStats] = useState({
    bestCombo: 0,
    hops: 0,
    xpEarned: 0,
    isNewBest: false,
  });
  const [cellSize, setCellSize] = useState(computeEndlessCellSize);

  const equippedSkin = useMemo(() => gameStore.getEquippedSkin(), []);
  const equippedPet = useMemo(() => gameStore.getEquippedPet(), []);
  const equippedTrail = useMemo(() => gameStore.getEquippedTrail(), []);

  const touchStartRef = useRef(null);
  const swipedRef = useRef(false);
  const pressTimerRef = useRef(null);
  const pressOriginRef = useRef(null);
  const longPressedTileRef = useRef(false);
  const moodTimerRef = useRef(null);
  const requestRef = useRef(null);
  const noteTimeoutRef = useRef(null);
  const lastFrameRef = useRef(0);
  const isPausedRef = useRef(false);
  const showHelpRef = useRef(false);
  const gameLoopRef = useRef(() => {});
  const simRef = useRef(null);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    showHelpRef.current = showHelp;
  }, [showHelp]);

  useEffect(() => {
    const updateCell = () => setCellSize(computeEndlessCellSize());
    window.addEventListener('resize', updateCell);
    return () => window.removeEventListener('resize', updateCell);
  }, []);

  const flashHazard = useCallback((msg) => {
    setHazardNote(msg);
    if (noteTimeoutRef.current) clearTimeout(noteTimeoutRef.current);
    noteTimeoutRef.current = setTimeout(() => setHazardNote(''), 1400);
  }, []);

  const clearLongPressTimer = useCallback(() => {
    if (pressTimerRef.current) {
      clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  }, []);

  const syncView = useCallback(() => {
    const s = simRef.current;
    if (!s) return;
    setRows(s.rows.map((row) => row.map((t) => ({ ...t }))));
    setChicken({ ...s.chicken });
    setScrollPos(s.scrollPos);
    setFloor(s.floor);
    setTheme(s.theme);
    setDifficulty(s.difficulty);
    setRunSeeds(s.runSeeds);
    setLavaTimer(s.lavaElapsed);
    setSaveCharges(s.saveCharges);
    setPeekCharges(s.peekCharges);
    setCombo(s.combo);
    setSlowMoTimer(Math.ceil(s.slowMoTimer));
    setMagnetTimer(Math.ceil(s.magnetTimer));
    setDoubleTimer(Math.ceil(s.doubleTimer));
    setRevealTimer(Math.ceil(s.revealTimer));
    setTrail(s.trail.map((pt) => ({ ...pt })));
    setFloatingSeeds(s.floatingSeeds.map((fs) => ({ ...fs })));
    setTotalSeeds(gameStore.getSeeds());
  }, []);

  const saveRunProgress = useCallback(() => {
    const s = simRef.current;
    if (!s || s.runRecorded) return;
    s.runRecorded = true;
    gameStore.updateBestEndless(s.floor);
    gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);
    s.isNewBestFloor = s.floor > s.prevBestFloor && s.floor > 1;
    if (s.floor > 1 || s.runSeeds > 0) {
      gameStore.addLeaderboardEntry({
        level: s.floor,
        seeds: s.runSeeds,
        mode: 'endless',
      });
      const nestLvl = gameStore.getBuildings().nest || 0;
      const xp = Math.floor(s.floor * 12 * getNestXpMult(nestLvl));
      s.xpEarned = xp;
      playerStore.addXP(xp);
    }
    setSummaryStats({
      bestCombo: s.bestCombo,
      hops: s.hops,
      xpEarned: s.xpEarned,
      isNewBest: s.isNewBestFloor,
    });
  }, []);

  const endRun = useCallback(() => {
    const s = simRef.current;
    if (!s || s.gameOver) return;
    s.gameOver = true;
    clearLongPressTimer();
    setChickenMood('sad');
    setIsGameOver(true);
    audio.gameOver();
    saveRunProgress();
  }, [clearLongPressTimer, saveRunProgress]);

  const triggerMoveAnim = useCallback(() => {
    setChickenMood('moving');
    if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
    moodTimerRef.current = setTimeout(() => {
      if (simRef.current && !simRef.current.gameOver) setChickenMood('normal');
    }, 220);
  }, []);

  const stepChicken = useCallback(
    (dr, dc, allowIceSlide = true) => {
      const s = simRef.current;
      if (!s || s.gameOver) return;
      runEndlessStep(s, dr, dc, allowIceSlide, {
        equippedPet,
        equippedSkin,
        flashHazard,
        onMoveAnim: triggerMoveAnim,
        onEndRun: endRun,
      });
      syncView();
    },
    [endRun, equippedPet, equippedSkin, flashHazard, syncView, triggerMoveAnim]
  );

  const handleLongPressTile = useCallback(
    (r, c) => {
      const s = simRef.current;
      if (!s || s.gameOver || isPausedRef.current || showHelpRef.current) return;
      if (runEndlessPeek(s, r, c, flashHazard)) {
        syncView();
      }
    },
    [flashHazard, syncView]
  );

  const advanceFrame = useCallback(() => {
    const now = Date.now();
    const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
    lastFrameRef.current = now;

    const s = simRef.current;
    if (s && !s.gameOver && !isPausedRef.current && !showHelpRef.current) {
      runEndlessTick(s, dt, now, {
        equippedPet,
        equippedSkin,
        flashHazard,
        onEndRun: endRun,
      });
      syncView();
    }
  }, [endRun, equippedPet, equippedSkin, flashHazard, syncView]);

  useEffect(() => {
    gameLoopRef.current = advanceFrame;
  }, [advanceFrame]);

  const initGame = useCallback(() => {
    simRef.current = buildInitialEndlessSim();
    setIsGameOver(false);
    setIsPaused(false);
    isPausedRef.current = false;
    setChickenMood('normal');
    setHazardNote('');
    syncView();
    lastFrameRef.current = Date.now();
    audio.init();
    audio.startEndlessBackground(true);
  }, [syncView]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) initGame();
    });
    const tick = () => {
      gameLoopRef.current();
      requestRef.current = requestAnimationFrame(tick);
    };
    requestRef.current = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      clearLongPressTimer();
      if (moodTimerRef.current) clearTimeout(moodTimerRef.current);
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (noteTimeoutRef.current) clearTimeout(noteTimeoutRef.current);
      audio.stopEndlessBackground();
    };
  }, [clearLongPressTimer, initGame]);

  const stepChickenRef = useRef(stepChicken);
  useEffect(() => {
    stepChickenRef.current = stepChicken;
  }, [stepChicken]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'p' || e.key === 'P') {
        if (showHelpRef.current) {
          if (e.key === 'Escape') setShowHelp(false);
          return;
        }
        if (!simRef.current || simRef.current.gameOver) return;
        e.preventDefault();
        setIsPaused((prev) => !prev);
        return;
      }
      if (isPausedRef.current || !simRef.current || simRef.current.gameOver || showHelpRef.current) return;
      const keyMap = {
        ArrowUp: [1, 0],
        w: [1, 0],
        W: [1, 0],
        ArrowDown: [-1, 0],
        s: [-1, 0],
        S: [-1, 0],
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
      stepChickenRef.current(dir[0], dir[1]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleTouchStartGrid = (e) => {
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    swipedRef.current = false;
  };

  const handleTouchEndGrid = (e) => {
    if (!touchStartRef.current || isPaused || isGameOver || showHelp) {
      touchStartRef.current = null;
      return;
    }
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    if (Math.abs(dx) < 28 && Math.abs(dy) < 28) return;

    swipedRef.current = true;
    clearLongPressTimer();
    setTimeout(() => {
      swipedRef.current = false;
    }, 90);

    const dir =
      Math.abs(dx) > Math.abs(dy)
        ? dx > 0
          ? [0, 1]
          : [0, -1]
        : dy < 0
        ? [1, 0]
        : [-1, 0];
    stepChicken(dir[0], dir[1]);
  };

  const handleTilePointerDown = (e, r, c) => {
    if (isPaused || isGameOver || showHelp) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearLongPressTimer();
    longPressedTileRef.current = false;
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    pressTimerRef.current = setTimeout(() => {
      pressTimerRef.current = null;
      longPressedTileRef.current = true;
      handleLongPressTile(r, c);
    }, 300);
  };

  const handleTilePointerMove = (e) => {
    if (!pressOriginRef.current) return;
    if (
      Math.hypot(e.clientX - pressOriginRef.current.x, e.clientY - pressOriginRef.current.y) > 10
    ) {
      clearLongPressTimer();
    }
  };

  const handleTilePointerUp = (r, c) => {
    clearLongPressTimer();
    pressOriginRef.current = null;
    if (swipedRef.current || longPressedTileRef.current) return;
    if (isPaused || isGameOver || showHelp || !simRef.current) return;
    const cur = simRef.current.chicken;
    const dr = r - cur.r;
    const dc = c - cur.c;
    if ((Math.abs(dr) === 1 && dc === 0) || (dr === 0 && Math.abs(dc) === 1)) {
      stepChicken(dr, dc);
    }
  };

  const handleExit = () => {
    saveRunProgress();
    audio.stopEndlessBackground();
    onBack();
  };

  const gap = 3;
  const gridWidth = GRID_SIZE * cellSize + (GRID_SIZE - 1) * gap;
  const viewportHeight = VISIBLE_ROWS * cellSize + (VISIBLE_ROWS - 1) * gap + 8;
  const fullGridHeight = rows.length * cellSize + (rows.length - 1) * gap;
  const isDangerLow = !isGameOver && chicken.r <= 1;

  return (
    <div
      className={`endless-screen theme-${theme.id}`}
      style={{ background: `linear-gradient(160deg, ${theme.color} 0%, #0f172a 100%)` }}
      onTouchStart={handleTouchStartGrid}
      onTouchEnd={handleTouchEndGrid}
    >
      <TopBar
        title="ENDLESS"
        onBack={handleExit}
        showSeeds={true}
        seeds={totalSeeds}
        petOverride={equippedPet}
        onHelp={() => setShowHelp(true)}
      />

      <div className="endless-hud">
        <div className="hud-item">
          <span className="hud-label">Floor</span>
          <span className="hud-val flex items-center gap-1.5">
            <span>{floor}</span>
            {combo > 1 && <span className="endless-combo-pill">{combo}x</span>}
          </span>
        </div>
        <div className="hud-item items-center">
          <span className="hud-label">Zone</span>
          <span className="hud-val flex items-center gap-1.5">
            {React.createElement(BIOME_ICONS[theme.id] || FeatIcon, {
              size: 16,
              className: 'text-gold',
            })}
            <span>{theme.name}</span>
          </span>
        </div>
        <div className="hud-item items-end">
          <span className="hud-label">Loot / Buffs</span>
          <span className="hud-val text-gold flex items-center gap-1.5 flex-wrap justify-end">
            <span>+{runSeeds}</span>
            <span className="inline-flex items-center gap-0.5 text-sky-200 text-[11px]">
              👁{peekCharges}
            </span>
            {saveCharges > 0 && (
              <span className="inline-flex items-center gap-0.5 text-sky-300 text-xs">
                <Sprite sheet="items" frame="shield" size={13} />
                {saveCharges}
              </span>
            )}
            {slowMoTimer > 0 && (
              <span className="text-purple-200 text-[11px]">⏳{slowMoTimer}s</span>
            )}
            {magnetTimer > 0 && (
              <span className="text-rose-200 text-[11px]">🧲{magnetTimer}s</span>
            )}
            {doubleTimer > 0 && (
              <span className="text-amber-300 text-[11px]">2X:{doubleTimer}s</span>
            )}
            {revealTimer > 0 && (
              <span className="text-emerald-200 text-[11px]">🔭</span>
            )}
          </span>
        </div>
        <div className="hud-progress-wrap">
          <div className="hud-progress-bar" style={{ width: `${(((floor - 1) % 5) / 5) * 100}%` }} />
        </div>
      </div>

      {hazardNote && <div className="endless-hazard-pill">{hazardNote}</div>}

      <div className="endless-grid-container">
        <div
          className={`endless-viewport ${isDangerLow ? 'endless-viewport--danger' : ''}`}
          style={{ width: gridWidth + 12, height: viewportHeight }}
        >
          <div
            className="endless-grid"
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              transform: `translateY(${scrollPos * (cellSize + gap)}px)`,
              display: 'grid',
              gridTemplateColumns: `repeat(${GRID_SIZE}, ${cellSize}px)`,
              gap: `${gap}px`,
              padding: '4px',
            }}
          >
            {rows
              .slice()
              .reverse()
              .map((row, rIdx) => {
                const actualR = rows.length - 1 - rIdx;
                return row.map((tile, cIdx) => {
                  const tileStyle = TILE_STYLES.find((s) => s.id === tile.zoneId) || TILE_STYLES[0];
                  const isChickenHere = chicken.r === actualR && chicken.c === cIdx;
                  const dist = Math.max(Math.abs(actualR - chicken.r), Math.abs(cIdx - chicken.c));
                  const isAdj = Math.abs(actualR - chicken.r) + Math.abs(cIdx - chicken.c) === 1;
                  const isFogged = theme.hazard === 'jungle' && tile.state === 'hidden' && dist > 1;
                  const showMineEnd = isGameOver && tile.isMine;

                  let tileBg = tileStyle.hiddenColor;
                  if (showMineEnd) tileBg = tileStyle.mineColor;
                  else if (tile.state === 'peeked') {
                    tileBg = tile.isMine
                      ? 'linear-gradient(180deg, #EF4444 0%, #B91C1C 100%)'
                      : 'linear-gradient(180deg, #4ADE80 0%, #16A34A 100%)';
                  } else if (tile.state === 'revealed') {
                    tileBg = tileStyle.safeColor;
                  }

                  return (
                    <div
                      key={tile.id}
                      className={`endless-tile ${tile.state} ${showMineEnd ? 'mine' : ''} ${
                        isFogged ? 'fog' : ''
                      } ${isAdj && !isGameOver && tile.state !== 'revealed' ? 'tile-adjacent' : ''}`}
                      onPointerDown={(e) => handleTilePointerDown(e, actualR, cIdx)}
                      onPointerMove={handleTilePointerMove}
                      onPointerUp={() => handleTilePointerUp(actualR, cIdx)}
                      onPointerCancel={clearLongPressTimer}
                      onPointerLeave={clearLongPressTimer}
                      style={{
                        width: cellSize,
                        height: cellSize,
                        background: tileBg,
                        borderColor: tileStyle.borderColor,
                        touchAction: 'none',
                      }}
                    >
                      {tile.state === 'revealed' && !tile.isMine && !tile.hasSeed && !tile.powerup && (
                        tile.adjMines > 0 ? (
                          <span
                            className="tile-adj-num"
                            style={{
                              color: ENDLESS_ADJ_COLORS[tile.adjMines] || '#FFF',
                              fontSize: `${Math.max(13, Math.round(cellSize * 0.44))}px`,
                            }}
                          >
                            {tile.adjMines}
                          </span>
                        ) : (
                          <CheckIcon size={15} className="text-white/65 mx-auto" />
                        )
                      )}
                      {tile.state === 'peeked' && !showMineEnd && (
                        tile.isMine ? (
                          <Sprite sheet="items" frame="bomb" size={Math.round(cellSize * 0.54)} />
                        ) : (
                          <CheckIcon size={15} className="text-white mx-auto" />
                        )
                      )}
                      {tile.state === 'hidden' && tile.powerup && !isFogged && !showMineEnd && (
                        <div className="tile-powerup-float">
                          {getPowerupIcon(tile.powerup, Math.round(cellSize * 0.54))}
                        </div>
                      )}
                      {tile.state === 'revealed' && tile.hasSeed && !showMineEnd && (
                        <Sprite sheet="items" frame="seed" size={Math.round(cellSize * 0.54)} />
                      )}
                      {showMineEnd && (
                        <Sprite sheet="items" frame="tnt" size={Math.round(cellSize * 0.6)} />
                      )}
                      {isChickenHere && (
                        <div className="chicken-wrap">
                          {equippedPet && (
                            <div
                              className="endless-pet-follower"
                              style={{
                                position: 'absolute',
                                left: -Math.round(cellSize * 0.34),
                                bottom: Math.round(cellSize * 0.04),
                                zIndex: 14,
                              }}
                            >
                              <PetSVG
                                petId={equippedPet}
                                size={Math.round(cellSize * 0.56)}
                                mood={isGameOver ? 'sad' : chicken.r <= 1 ? 'scared' : 'normal'}
                              />
                            </div>
                          )}
                          <ChickenSVG
                            skinId={equippedSkin}
                            size={Math.round(cellSize * 1.04)}
                            mood={isGameOver ? 'sad' : chicken.r <= 1 ? 'scared' : chickenMood}
                          />
                          {theme.hazard === 'lava' && lavaTimer > 0 && (
                            <div className="lava-timer-bar">
                              <div
                                className="lava-timer-fill"
                                style={{ width: `${Math.min(100, (lavaTimer / 4) * 100)}%` }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                });
              })}

            {equippedTrail !== 'none' && (
              <div
                style={{
                  position: 'absolute',
                  inset: '4px',
                  pointerEvents: 'none',
                  zIndex: 12,
                }}
              >
                {trail.map((pos, idx) => {
                  const visualR = rows.length - 1 - pos.r;
                  const cx = ((pos.c * (cellSize + gap) + cellSize / 2) / gridWidth) * 100;
                  const cy = ((visualR * (cellSize + gap) + cellSize / 2) / fullGridHeight) * 100;
                  return [0, 1].map((j) => (
                    <TrailParticle
                      key={`etrail-${pos.id}-${j}`}
                      x={cx + Math.sin(pos.id + j * 17) * 2.5}
                      y={cy + Math.cos(pos.id + j * 29) * 2.5}
                      trailId={equippedTrail}
                      index={idx + 1}
                      particleIndex={j}
                      total={trail.length}
                    />
                  ));
                })}
              </div>
            )}

            {floatingSeeds.map((fs) => {
              const visualR = rows.length - 1 - fs.r;
              return (
                <div
                  key={fs.id}
                  className="floating-seed-popup"
                  style={{
                    left: fs.c * (cellSize + gap) + cellSize / 2 + 4,
                    top: visualR * (cellSize + gap) + 4,
                  }}
                >
                  +{fs.amount} <Sprite sheet="items" frame="seed" size={14} />
                </div>
              );
            })}
          </div>
          <div className="death-line" style={{ bottom: '0px' }} />
        </div>
      </div>

      <div className="endless-controls">
        {!isGameOver && (
          <>
            <button
              type="button"
              className="btn-pause"
              onClick={() => {
                setIsPaused((prev) => !prev);
                audio.init();
              }}
            >
              {isPaused ? 'RESUME' : 'PAUSE'}
            </button>
            <button type="button" className="btn-end" onClick={handleExit}>
              END & SAVE
            </button>
          </>
        )}
      </div>

      {isPaused && (
        <div className="pause-overlay">
          <h2 className="text-4xl font-black text-gold mb-2">PAUSED</h2>
          <p className="text-secondary font-bold uppercase tracking-widest mb-8">
            Floor {floor} • +{runSeeds} Seeds • {peekCharges} Peeks Left
          </p>
          <button type="button" className="btn-retry" onClick={() => setIsPaused(false)}>
            RESUME
          </button>
          <button type="button" className="btn-exit" onClick={handleExit}>
            SAVE & EXIT
          </button>
        </div>
      )}

      {isGameOver && (
        <div className="gameover-overlay">
          <ChickenSVG skinId={equippedSkin} size={110} mood="sad" className="mb-2" />
          {summaryStats.isNewBest && (
            <div className="endless-record-badge">★ NEW BEST FLOOR! ★</div>
          )}
          <h2 className="shake">GAME OVER</h2>
          <div className="gameover-stats">
            <div className="text-primary font-black text-xl mb-1">Floor {floor}</div>
            <div className="text-sm font-bold text-gold mb-2">+{runSeeds} Seeds Collected</div>
            <div className="flex justify-between text-xs text-secondary font-bold px-2 mb-1">
              <span>Hops: {summaryStats.hops}</span>
              <span>Best Combo: {summaryStats.bestCombo}x</span>
              <span>+{summaryStats.xpEarned} XP</span>
            </div>
            <div className="text-[11px] uppercase font-bold opacity-75 mt-1">
              Zone: {theme.name} • Difficulty: {difficulty}%
            </div>
          </div>
          <button type="button" className="btn-retry" onClick={initGame}>
            TRY AGAIN
          </button>
          <button type="button" className="btn-exit" onClick={handleExit}>
            HOME
          </button>
        </div>
      )}

      <AnimatePresence>
        {showHelp && (
          <HelpModal
            title="Endless Mode"
            onClose={() => setShowHelp(false)}
            content={[
              {
                heading: 'Goal & Controls',
                text: 'Tap, swipe, or use Arrow / WASD keys to climb continuously. Climbing past center pushes the camera ahead so you are never stuck at the top!',
              },
              {
                heading: 'Minesweeper Clues & Peeks',
                text: 'Safe numbers show nearby mines, and a continuous safe corridor always exists upward. Long-press any adjacent hidden tile to peek safely (2/floor, or 3 with Quick Eyes)!',
              },
              {
                heading: 'Power-Ups & Hazards',
                text: 'Grab Shields, Freeze Hourglasses, Scanners, Magnets, and 2X stars. Watch Lava (4s timer), Glacier slides, Swamp mist, and Galaxy gravity pulls. Every 5th floor is a Safe Zone!',
              },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
