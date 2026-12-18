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
import TopBar from './TopBar';
import HelpModal from './HelpModal';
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

const THEME_LIST = Object.values(THEMES);
const SPECIAL_THEMES = THEME_LIST.filter((t) => t.id !== 'classic');

const BIOME_ICONS = {
  classic: FeatIcon,
  lava: MineIcon,
  ice: SlowMoIcon,
  jungle: SeedIcon,
  galaxy: EndlessIcon,
};

const GRID_SIZE = 6;
const ROWS_PER_FLOOR = 6;
const INITIAL_SCROLL_SPEED = 0.5;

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

function generateRow(rowNum, difficulty, forceSafeCol = null, corridorCol = null) {
  const isSpecialFloor = rowNum % ROWS_PER_FLOOR === 0 && rowNum > 0;
  const isSafeFloor = (Math.floor(rowNum / ROWS_PER_FLOOR) + 1) % 5 === 0;
  const makeAllSafe = isSafeFloor || isSpecialFloor || forceSafeCol !== null;
  const guaranteedCol = forceSafeCol !== null ? forceSafeCol : corridorCol;

  let mineCount = 1;
  if (!makeAllSafe) {
    const baseDiff = difficulty / 100;
    if (Math.random() < 0.3 * baseDiff) mineCount = 2;
  }

  const row = Array.from({ length: GRID_SIZE }, (_, idx) => ({
    id: `${rowNum}-${idx}`,
    state: isSafeFloor || isSpecialFloor ? 'revealed' : idx === forceSafeCol ? 'revealed' : 'hidden',
    isMine: false,
    hasSeed: !isSafeFloor && !isSpecialFloor && idx !== forceSafeCol && Math.random() < 0.28,
    adjMines: 0,
  }));

  if (!isSafeFloor && !isSpecialFloor) {
    let placed = 0;
    let attempts = 0;
    while (placed < mineCount && attempts < 24) {
      attempts += 1;
      const c = Math.floor(Math.random() * GRID_SIZE);
      if (c === guaranteedCol) continue;
      if (!row[c].isMine) {
        row[c].isMine = true;
        row[c].hasSeed = false;
        placed += 1;
      }
    }
  }

  return row;
}

function buildInitialEndlessSim() {
  const initialRows = [];
  let safeCol = 2;
  for (let i = 1; i <= 10; i += 1) {
    safeCol = i <= 3 ? 2 : pickNextSafeCol(safeCol);
    // Guarantee spawn row (index 2) is safe at column 2 + continuous safe corridor upward
    initialRows.push(generateRow(i, 40, i === 3 ? 2 : null, safeCol));
  }
  const equippedPet = gameStore.getEquippedPet();
  const equippedSkin = gameStore.getEquippedSkin();
  const skills = playerStore.getSkills();
  return {
    rows: recomputeEndlessAdjMines(initialRows),
    chicken: { r: 2, c: 2 },
    safeCol,
    scrollPos: 0,
    rowCount: 1,
    totalRowsGenerated: 10,
    floor: 1,
    theme: THEMES.CLASSIC,
    difficulty: 40,
    scrollSpeed: INITIAL_SCROLL_SPEED,
    lavaElapsed: 0,
    galaxyCooldown: 0,
    runSeeds: 0,
    saveCharges: equippedPet === 'bunn_bunn' ? 1 : 0,
    shadowReady: equippedSkin === 'ninja' && skills.includes('ninja_shadow_step'),
    runRecorded: false,
    gameOver: false,
  };
}

function computeEndlessCellSize() {
  if (typeof window === 'undefined') return 54;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const side = Math.min(Math.floor((vw - 32) / GRID_SIZE), Math.floor((vh * 0.62) / 9), 58);
  return Math.max(36, side);
}

export default function EndlessTileScreen({ onBack }) {
  const [bootSim] = useState(buildInitialEndlessSim);
  const [floor, setFloor] = useState(1);
  const [theme, setTheme] = useState(THEMES.CLASSIC);
  const [difficulty, setDifficulty] = useState(40);
  const [rows, setRows] = useState(bootSim.rows);
  const [chicken, setChicken] = useState({ r: 2, c: 2 });
  const [scrollPos, setScrollPos] = useState(0);
  const [runSeeds, setRunSeeds] = useState(0);
  const [isGameOver, setIsGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [lavaTimer, setLavaTimer] = useState(0);
  const [hazardNote, setHazardNote] = useState('');
  const [totalSeeds, setTotalSeeds] = useState(() => gameStore.getSeeds());
  const [saveCharges, setSaveCharges] = useState(bootSim.saveCharges);
  const [cellSize, setCellSize] = useState(computeEndlessCellSize);

  const equippedSkin = useMemo(() => gameStore.getEquippedSkin(), []);
  const touchStartRef = useRef(null);
  const requestRef = useRef(null);
  const noteTimeoutRef = useRef(null);
  const lastFrameRef = useRef(0);
  const isPausedRef = useRef(false);
  const showHelpRef = useRef(false);
  const gameLoopRef = useRef(() => {});

  const simRef = useRef(bootSim);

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

  const saveRunProgress = useCallback(() => {
    const s = simRef.current;
    if (s.runRecorded) return;
    s.runRecorded = true;
    gameStore.updateBestEndless(s.floor);
    gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);
    if (s.floor > 1 || s.runSeeds > 0) {
      gameStore.addLeaderboardEntry({
        level: s.floor,
        seeds: s.runSeeds,
        mode: 'endless',
      });
      const nestLvl = gameStore.getBuildings().nest || 0;
      playerStore.addXP(Math.floor(s.floor * 12 * getNestXpMult(nestLvl)));
    }
  }, []);

  const endRun = useCallback(() => {
    const s = simRef.current;
    if (s.gameOver) return;
    s.gameOver = true;
    setIsGameOver(true);
    audio.gameOver();
    saveRunProgress();
  }, [saveRunProgress]);

  const syncView = useCallback(() => {
    const s = simRef.current;
    setRows([...s.rows]);
    setChicken({ ...s.chicken });
    setScrollPos(s.scrollPos);
    setFloor(s.floor);
    setTheme(s.theme);
    setDifficulty(s.difficulty);
    setRunSeeds(s.runSeeds);
    setLavaTimer(s.lavaElapsed);
    setSaveCharges(s.saveCharges);
    setTotalSeeds(gameStore.getSeeds());
  }, []);

  const awardEndlessSeed = useCallback((s, tile) => {
    if (!tile?.hasSeed) return;
    tile.hasSeed = false;
    let amt = getEndlessTileSeedAmount(s.floor);
    if (playerStore.getSkills().includes('seed_finder') && Math.random() < 0.08) {
      amt += 1;
    }
    s.runSeeds += amt;
    gameStore.addSeeds(amt);
    gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);
    audio.seedCollect();
  }, []);

  const stepChicken = useCallback(
    (dr, dc, allowIceSlide = true) => {
      const s = simRef.current;
      if (s.gameOver) return;

      const nr = s.chicken.r + dr;
      const nc = s.chicken.c + dc;
      if (nr < 0 || nc < 0 || nc >= GRID_SIZE || nr >= s.rows.length) return;

      const target = s.rows[nr][nc];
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
          flashHazard('BUNN-BUNN SAVE!');
          audio.powerupCollect();
        } else if (canSpaceDodge || canGhostPhase || canTough) {
          target.isMine = false;
          s.rows = recomputeEndlessAdjMines(s.rows);
          flashHazard('DODGED MINE!');
          audio.powerupCollect();
        } else {
          audio.vibrate([90, 40, 90]);
          syncView();
          endRun();
          return;
        }
      }

      audio.safeTap();
      s.chicken = { r: nr, c: nc };
      s.lavaElapsed = 0;
      gameStore.incrementAchievement('roadRunner', 1);

      awardEndlessSeed(s, target);

      // Ice hazard: 22% chance to glide 1 extra safe tile in same direction
      if (allowIceSlide && s.theme.hazard === 'ice' && Math.random() < 0.22) {
        const sr = nr + dr;
        const sc = nc + dc;
        if (sr >= 0 && sc >= 0 && sc < GRID_SIZE && sr < s.rows.length) {
          const slideTarget = s.rows[sr][sc];
          if (!slideTarget.isMine) {
            slideTarget.state = 'revealed';
            s.chicken = { r: sr, c: sc };
            gameStore.incrementAchievement('roadRunner', 1);
            awardEndlessSeed(s, slideTarget);
            flashHazard('ICE SLIP!');
          }
        }
      }

      syncView();
    },
    [awardEndlessSeed, endRun, equippedSkin, flashHazard, syncView]
  );

  const advanceFrame = useCallback(() => {
    const now = Date.now();
    const dt = Math.min(0.1, (now - lastFrameRef.current) / 1000);
    lastFrameRef.current = now;

    const s = simRef.current;
    if (!s.gameOver && !isPausedRef.current && !showHelpRef.current) {
      s.scrollPos += s.scrollSpeed * dt;

      if (s.scrollPos >= 1) {
        s.scrollPos -= 1;
        s.totalRowsGenerated += 1;
        s.safeCol = pickNextSafeCol(s.safeCol);
        const newRow = generateRow(s.totalRowsGenerated, s.difficulty, null, s.safeCol);
        s.rows = recomputeEndlessAdjMines([...s.rows.slice(1), newRow]);
        s.chicken = { r: s.chicken.r - 1, c: s.chicken.c };

        if (s.chicken.r < 0) {
          syncView();
          endRun();
          return;
        }

        s.rowCount += 1;
        if (s.rowCount % ROWS_PER_FLOOR === 0) {
          const clearedFloor = s.floor;
          s.floor += 1;
          gameStore.updateBestEndless(s.floor);

          const buildings = gameStore.getBuildings();
          const equippedPetId = gameStore.getEquippedPet();
          const pet = PETS.find((p) => p.id === equippedPetId) || null;
          const petLvl = pet ? gameStore.getPetLevel(pet.id) : 1;
          const abilityPower = getPetAbilityPower(buildings.playground || 0, petLvl);
          const skills = playerStore.getSkills();
          const hasSeedFinder = skills.includes('seed_finder');
          const { seeds: floorSeeds, feathers: floorFeathers } = getEndlessFloorBonus(clearedFloor, {
            siloLevel: buildings.silo || 0,
            hasSeedFinder,
            pet,
            abilityPower,
          });
          s.runSeeds += floorSeeds;
          gameStore.addSeeds(floorSeeds);
          gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);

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

          if (floorFeathers > 0) {
            playerStore.addFeathers(floorFeathers);
            audio.featherEarned();
            flashHazard(`FLOOR ${clearedFloor} CLEAR! +${floorSeeds} 🌱 +${floorFeathers} 🪶`);
          }

          if (s.floor % 5 === 0) {
            s.theme = THEMES.CLASSIC;
            audio.safeFloor();
            if (floorFeathers === 0) {
              flashHazard(`SAFE FLOOR ${s.floor}! +${floorSeeds} 🌱`);
            }
          } else if ((s.floor - 1) % 5 === 0) {
            s.theme = SPECIAL_THEMES[Math.floor(Math.random() * SPECIAL_THEMES.length)];
            flashHazard(`${s.theme.name.toUpperCase()} ZONE!`);
          }
          if (s.floor % 10 === 0) {
            s.difficulty = Math.min(200, s.difficulty + 15);
            s.scrollSpeed = Math.min(1.4, s.scrollSpeed + 0.08);
          }
        }
      }

      // Lava hazard: accumulates ONLY while standing still; cleared on every step
      if (s.theme.hazard === 'lava') {
        s.lavaElapsed += dt;
        if (s.lavaElapsed >= 4) {
          syncView();
          endRun();
          return;
        }
      } else {
        s.lavaElapsed = 0;
      }

      // Galaxy hazard: rhythmic gravity pull onto safe sideways neighbor every 3.2s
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
            gameStore.incrementAchievement('roadRunner', 1);
            awardEndlessSeed(s, curRow[altCol]);
            flashHazard('GRAVITY PULL!');
          }
        }
      } else {
        s.galaxyCooldown = 0;
      }

      setRows([...s.rows]);
      setChicken({ ...s.chicken });
      setScrollPos(s.scrollPos);
      setFloor(s.floor);
      setTheme(s.theme);
      setDifficulty(s.difficulty);
      setRunSeeds(s.runSeeds);
      setLavaTimer(s.lavaElapsed);
      setSaveCharges(s.saveCharges);
      setTotalSeeds(gameStore.getSeeds());
    }
  }, [awardEndlessSeed, endRun, equippedSkin, flashHazard, syncView]);

  useEffect(() => {
    gameLoopRef.current = advanceFrame;
  }, [advanceFrame]);

  const initGame = useCallback(() => {
    simRef.current = buildInitialEndlessSim();
    setIsGameOver(false);
    setIsPaused(false);
    isPausedRef.current = false;
    setHazardNote('');
    syncView();
    lastFrameRef.current = Date.now();
    audio.init();
    audio.startEndlessBackground(true);
  }, [syncView]);

  useEffect(() => {
    lastFrameRef.current = Date.now();
    audio.init();
    audio.startEndlessBackground(true);
    const tick = () => {
      gameLoopRef.current();
      requestRef.current = requestAnimationFrame(tick);
    };
    requestRef.current = requestAnimationFrame(tick);
    return () => {
      if (requestRef.current) cancelAnimationFrame(requestRef.current);
      if (noteTimeoutRef.current) clearTimeout(noteTimeoutRef.current);
      audio.stopEndlessBackground();
    };
  }, []);

  const stepChickenRef = useRef(stepChicken);
  useEffect(() => {
    stepChickenRef.current = stepChicken;
  }, [stepChicken]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        if (!simRef.current.gameOver && !showHelpRef.current) {
          e.preventDefault();
          setIsPaused((prev) => !prev);
        }
        return;
      }
      if (isPausedRef.current || simRef.current.gameOver || showHelpRef.current) return;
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
    if (Math.abs(dx) < 32 && Math.abs(dy) < 32) return;

    // Visually higher rows have higher array index (`rows.slice().reverse()`)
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

  const handleTileClick = (r, c) => {
    if (isPaused || isGameOver || showHelp) return;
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

  const currentTileStyle = TILE_STYLES.find((s) => s.id === theme.id) || TILE_STYLES[0];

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
        onHelp={() => setShowHelp(true)}
      />

      <div className="endless-hud">
        <div className="hud-item">
          <span className="hud-label">Floor</span>
          <span className="hud-val">{floor}</span>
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
          <span className="hud-label">Loot / Diff</span>
          <span className="hud-val text-gold flex items-center gap-1">
            <span>+{runSeeds} · {difficulty}%</span>
            {saveCharges > 0 && (
              <span className="inline-flex items-center gap-0.5 text-sky-300 text-xs">
                <Sprite sheet="items" frame="shield" size={13} />
                {saveCharges}
              </span>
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
          className="endless-grid"
          style={{
            transform: `translateY(${scrollPos * cellSize}px)`,
            display: 'grid',
            gridTemplateColumns: `repeat(${GRID_SIZE}, ${cellSize}px)`,
            gap: '3px',
            padding: '4px',
          }}
        >
          {rows
            .slice()
            .reverse()
            .map((row, rIdx) => {
              const actualR = rows.length - 1 - rIdx;
              return row.map((tile, cIdx) => {
                const isChickenHere = chicken.r === actualR && chicken.c === cIdx;
                const dist = Math.max(Math.abs(actualR - chicken.r), Math.abs(cIdx - chicken.c));
                const isFogged = theme.hazard === 'jungle' && tile.state === 'hidden' && dist > 1;

                const tileBg =
                  isGameOver && tile.isMine
                    ? currentTileStyle.mineColor
                    : tile.state === 'revealed'
                    ? currentTileStyle.safeColor
                    : currentTileStyle.hiddenColor;

                return (
                  <div
                    key={tile.id}
                    className={`endless-tile ${tile.state} ${tile.isMine && isGameOver ? 'mine' : ''} ${
                      isFogged ? 'fog' : ''
                    }`}
                    onClick={() => handleTileClick(actualR, cIdx)}
                    style={{
                      width: cellSize,
                      height: cellSize,
                      background: tileBg,
                      borderColor: currentTileStyle.borderColor,
                    }}
                  >
                    {tile.state === 'revealed' && !tile.isMine && !tile.hasSeed && (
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
                    {tile.hasSeed && !isFogged && !(isGameOver && tile.isMine) && (
                      <Sprite sheet="items" frame="seed" size={Math.round(cellSize * 0.56)} />
                    )}
                    {isGameOver && tile.isMine && (
                      <Sprite sheet="items" frame="tnt" size={Math.round(cellSize * 0.6)} />
                    )}
                    {isChickenHere && (
                      <div className="chicken-wrap">
                        <ChickenSVG
                          skinId={equippedSkin}
                          size={Math.round(cellSize * 1.05)}
                          mood={isGameOver ? 'sad' : 'normal'}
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
        </div>
        <div className="death-line" style={{ bottom: '0px' }} />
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
          <p className="text-secondary font-bold uppercase tracking-widest mb-8">Floor {floor} • +{runSeeds} Seeds</p>
          <button
            type="button"
            className="btn-retry"
            onClick={() => setIsPaused(false)}
          >
            RESUME
          </button>
          <button type="button" className="btn-exit" onClick={handleExit}>
            SAVE & EXIT
          </button>
        </div>
      )}

      {isGameOver && (
        <div className="gameover-overlay">
          <ChickenSVG skinId={equippedSkin} size={110} mood="sad" className="mb-3" />
          <h2 className="shake">GAME OVER</h2>
          <div className="gameover-stats">
            <div className="text-primary font-black text-xl mb-1">Floor {floor}</div>
            <div className="text-sm font-bold text-gold mb-1">+{runSeeds} Seeds Collected</div>
            <div className="text-xs uppercase font-bold opacity-75">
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
              { heading: 'Goal', text: 'Tap, swipe, or use Arrow / WASD keys to climb as rows scroll down — numbers show nearby mines, and a safe path always leads forward!' },
              { heading: 'Safe Floors & Save', text: 'You can Pause or Save & End anytime cleanly! Every 5th floor is mine-free and grants a zone break.' },
              { heading: 'Zone Hazards', text: 'Lava burns if you stand still >4s, Glacier slides 22% of hops, Swamp hides distant tiles with mist, and Galaxy shifts sideways every ~3.2s.' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
