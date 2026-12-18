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

function generateRow(rowNum, difficulty, forceSafeCol = null) {
  const isSpecialFloor = rowNum % ROWS_PER_FLOOR === 0 && rowNum > 0;
  const isSafeFloor = (Math.floor(rowNum / ROWS_PER_FLOOR) + 1) % 5 === 0;
  const makeAllSafe = isSafeFloor || isSpecialFloor || forceSafeCol !== null;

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
  }));

  if (!isSafeFloor && !isSpecialFloor) {
    let placed = 0;
    let attempts = 0;
    while (placed < mineCount && attempts < 20) {
      attempts += 1;
      const c = Math.floor(Math.random() * GRID_SIZE);
      if (c === forceSafeCol) continue;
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
  for (let i = 1; i <= 10; i += 1) {
    // Guarantee spawn row (index 2) is safe at column 2
    initialRows.push(generateRow(i, 40, i === 3 ? 2 : null));
  }
  return {
    rows: initialRows,
    chicken: { r: 2, c: 2 },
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
  const [cellSize, setCellSize] = useState(computeEndlessCellSize);

  const equippedSkin = useMemo(() => gameStore.getEquippedSkin(), []);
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

  const endRun = useCallback(() => {
    const s = simRef.current;
    if (s.gameOver) return;
    s.gameOver = true;
    setIsGameOver(true);
    audio.gameOver();
    gameStore.updateBestEndless(s.floor);
    gameStore.recordAchievementMax('seedSnatcher', s.runSeeds);
    gameStore.addLeaderboardEntry({
      level: s.floor,
      seeds: s.runSeeds,
      mode: 'endless',
    });
    const nestLvl = gameStore.getBuildings().nest || 0;
    playerStore.addXP(Math.floor(s.floor * 12 * getNestXpMult(nestLvl)));
  }, []);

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
        audio.vibrate([90, 40, 90]);
        syncView();
        endRun();
        return;
      }

      audio.safeTap();
      s.chicken = { r: nr, c: nc };
      s.lavaElapsed = 0;
      gameStore.incrementAchievement('roadRunner', 1);

      const collectEndlessSeed = (tile) => {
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
      };

      collectEndlessSeed(target);

      // Ice hazard: 22% chance to glide 1 extra safe tile in same direction
      if (allowIceSlide && s.theme.hazard === 'ice' && Math.random() < 0.22) {
        const sr = nr + dr;
        const sc = nc + dc;
        if (sr >= 0 && sc >= 0 && sc < GRID_SIZE && sr < s.rows.length) {
          const slideTarget = s.rows[sr][sc];
          if (!slideTarget.isMine) {
            slideTarget.state = 'revealed';
            s.chicken = { r: sr, c: sc };
            collectEndlessSeed(slideTarget);
            flashHazard('ICE SLIP!');
          }
        }
      }

      syncView();
    },
    [endRun, flashHazard, syncView]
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
        s.rows = [...s.rows.slice(1), generateRow(s.totalRowsGenerated, s.difficulty)];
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
          const hasSeedFinder = playerStore.getSkills().includes('seed_finder');
          const { seeds: floorSeeds, feathers: floorFeathers } = getEndlessFloorBonus(clearedFloor, {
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
    }
  }, [endRun, flashHazard, syncView]);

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
    audio.stopEndlessBackground();
    onBack();
  };

  const isSafeFloor = floor % 5 === 0;
  const currentTileStyle = TILE_STYLES.find((s) => s.id === theme.id) || TILE_STYLES[0];

  return (
    <div
      className={`endless-screen theme-${theme.id}`}
      style={{ background: `linear-gradient(160deg, ${theme.color} 0%, #0f172a 100%)` }}
    >
      <TopBar
        title="ENDLESS"
        onBack={handleExit}
        showSeeds={true}
        seeds={gameStore.getSeeds()}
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
          <span className="hud-val text-gold">
            +{runSeeds} · {difficulty}%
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
                      <CheckIcon size={15} className="text-white/65 mx-auto" />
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
        {isSafeFloor && !isGameOver && (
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
        )}
        {!isSafeFloor && !isGameOver && (
          <button type="button" className="btn-end" onClick={handleExit}>
            END RUN
          </button>
        )}
      </div>

      {isPaused && (
        <div className="pause-overlay">
          <h2 className="text-4xl font-black text-gold mb-2">PAUSED</h2>
          <p className="text-secondary font-bold uppercase tracking-widest mb-8">Safe Floor {floor}</p>
          <button
            type="button"
            className="btn-retry"
            onClick={() => setIsPaused(false)}
          >
            RESUME
          </button>
          <button type="button" className="btn-exit" onClick={handleExit}>
            QUIT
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
              { heading: 'Goal', text: 'Tap adjacent tiles to climb as rows scroll downward — never cross the bottom red laser line!' },
              { heading: 'Safe Floors', text: 'Every 5th floor is mine-free and lets you pause.' },
              { heading: 'Zone Hazards', text: 'Lava burns if you stand still >4s, Glacier slides 22% of hops, Swamp hides distant tiles with mist, and Galaxy shifts sideways every ~3.2s.' },
            ]}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
