import { useState, useMemo } from 'react';
import { gameStore } from '../store/gameStore';
import TopBar from './TopBar';
import ChickenSVG from './ChickenSVG';
import { Sprite } from './Sprite';
import { CrownIcon, FeatIcon, EndlessIcon } from './Icons';

const GLOBAL_PLAYERS = [
  { name: 'GoldClucker', level: 42, seeds: 98750, skin: 'royal' },
  { name: 'SilverPeck', level: 39, seeds: 89500, skin: 'ninja' },
  { name: 'BronzeBeak', level: 36, seeds: 81200, skin: 'space' },
  { name: 'SpeedyHen', level: 33, seeds: 75000, skin: 'classic' },
  { name: 'LuckyLayer', level: 30, seeds: 68100, skin: 'ghost' },
  { name: 'FeatherFinder', level: 27, seeds: 59300, skin: 'classic' },
  { name: 'CluckMaster', level: 24, seeds: 48200, skin: 'royal' },
  { name: 'EggSprinter', level: 21, seeds: 37500, skin: 'ninja' },
  { name: 'TurboTalons', level: 18, seeds: 26800, skin: 'space' },
  { name: 'PeckQueen', level: 15, seeds: 18400, skin: 'classic' },
];

const PODIUM_COLORS = {
  0: {
    bg: '#FACC15',
    pedestal: 'linear-gradient(180deg, #FBBF24 0%, #B45309 100%)',
    border: '#FDE68A',
    label: '1',
  },
  1: {
    bg: '#E2E8F0',
    pedestal: 'linear-gradient(180deg, #CBD5E1 0%, #64748B 100%)',
    border: '#F8FAFC',
    label: '2',
  },
  2: {
    bg: '#FB923C',
    pedestal: 'linear-gradient(180deg, #EA580C 0%, #9A3412 100%)',
    border: '#FDBA74',
    label: '3',
  },
};

const PODIUM_H = [104, 78, 62];
const PODIUM_ORDER = [1, 0, 2];

const STARS = Array.from({ length: 20 }, (_, i) => ({
  id: i,
  left: `${(i * 43.7 + 7) % 100}%`,
  top: `${(i * 59.3 + 11) % 100}%`,
  size: `${(i % 3) + 2}px`,
  delay: `${(i * 0.28) % 3}s`,
  dur: `${1.7 + (i % 5) * 0.3}s`,
}));

export default function LeaderboardScreen({ onBack }) {
  const [tab, setTab] = useState('global');
  const [myRuns] = useState(() => gameStore.getLeaderboard());
  const [bestLevel] = useState(() => gameStore.getBestLevel());
  const [bestEndless] = useState(() => gameStore.getBestEndless());
  const equippedSkin = useMemo(() => gameStore.getEquippedSkin(), []);

  const myGlobalRank = useMemo(() => {
    const rank = GLOBAL_PLAYERS.findIndex((p) => bestLevel > p.level);
    return rank === -1 ? GLOBAL_PLAYERS.length + 1 : rank + 1;
  }, [bestLevel]);

  const myBestSeeds = useMemo(() => {
    if (!myRuns.length) return gameStore.getSeeds();
    return Math.max(...myRuns.map((r) => r.seeds || 0));
  }, [myRuns]);

  return (
    <div className="leaderboard-screen">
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

      <TopBar title="RANKS" onBack={onBack} />

      <div className="lb-big-title flex items-center justify-center gap-2">
        <CrownIcon size={24} className="text-gold" />
        <span>TOP CHICKENS</span>
      </div>

      <div className="lb-tabs">
        <button
          type="button"
          className={`lb-tab ${tab === 'global' ? 'lb-tab--active' : ''}`}
          onClick={() => setTab('global')}
        >
          Champions
        </button>
        <button
          type="button"
          className={`lb-tab ${tab === 'myruns' ? 'lb-tab--active' : ''}`}
          onClick={() => setTab('myruns')}
        >
          My Runs
        </button>
      </div>

      {tab === 'global' && (
        <div className="lb-global">
          <div className="lb-podium">
            {PODIUM_ORDER.map((rank) => {
              const player = GLOBAL_PLAYERS[rank];
              const pc = PODIUM_COLORS[rank];
              const h = PODIUM_H[rank];
              return (
                <div key={rank} className="lb-podium-slot">
                  <div className="lb-podium-crown">
                    <CrownIcon
                      size={rank === 0 ? 28 : 22}
                      style={{ color: pc.bg, filter: `drop-shadow(0 0 6px ${pc.bg}88)` }}
                    />
                  </div>
                  <div className="lb-podium-chicken">
                    <ChickenSVG
                      skinId={player.skin}
                      mood="happy"
                      size={rank === 0 ? 74 : 58}
                      focus={rank === 0 ? null : rank === 1 ? 'right' : 'left'}
                    />
                  </div>
                  <div className="lb-podium-name">{player.name}</div>
                  <div className="lb-podium-score">Lv.{player.level}</div>
                  <div
                    className="lb-pedestal"
                    style={{
                      height: h,
                      background: pc.pedestal,
                      borderColor: pc.border,
                    }}
                  >
                    <span className="lb-pedestal-num">{pc.label}</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lb-rankings-wrap">
            <div className="lb-rankings-label">Rankings 4–10</div>
            <div className="lb-rankings-list">
              {GLOBAL_PLAYERS.slice(3).map((p, i) => (
                <div key={p.name} className="lb-row">
                  <span className="lb-row-rank">{i + 4}</span>
                  <div className="lb-row-avatar">
                    <ChickenSVG skinId={p.skin} mood="normal" size={34} />
                  </div>
                  <span className="lb-row-name">{p.name}</span>
                  <span className="lb-row-score">Lv.{p.level}</span>
                </div>
              ))}
            </div>

            <div className="lb-my-row">
              <span className="lb-row-rank lb-my-rank">#{myGlobalRank}</span>
              <div className="lb-row-avatar lb-my-avatar">
                <ChickenSVG skinId={equippedSkin} mood="normal" size={34} />
              </div>
              <span className="lb-row-name lb-my-name">You (Lv.{bestLevel})</span>
              <span className="lb-row-score lb-my-score flex items-center gap-1">
                {myBestSeeds.toLocaleString()}
                <Sprite sheet="items" frame="seed" size={14} />
              </span>
            </div>
          </div>
        </div>
      )}

      {tab === 'myruns' && (
        <div className="lb-myruns">
          <div className="grid grid-cols-2 gap-2.5 w-full mb-3">
            <div className="lb-pb-banner">
              <span className="lb-pb-label flex items-center gap-1.5">
                <FeatIcon size={15} className="text-gold" /> Best Level
              </span>
              <span className="lb-pb-val">Lv.{bestLevel}</span>
            </div>
            <div className="lb-pb-banner">
              <span className="lb-pb-label flex items-center gap-1.5">
                <EndlessIcon size={15} className="text-accent-blue" /> Best Floor
              </span>
              <span className="lb-pb-val">Fl.{bestEndless}</span>
            </div>
          </div>

          {myRuns.length === 0 ? (
            <div className="lb-empty">
              <ChickenSVG skinId={equippedSkin} mood="sad" size={104} />
              <div className="lb-empty-text">No runs recorded yet!</div>
              <div className="lb-empty-sub">Play Campaign, Daily, or Endless to track your best runs here.</div>
            </div>
          ) : (
            <div className="lb-runs-list">
              <div className="lb-runs-header">
                <span>#</span>
                <span>Stage</span>
                <span>Seeds</span>
                <span>Date</span>
              </div>
              {myRuns.map((run, i) => (
                <div key={i} className={`lb-run-row ${i === 0 ? 'lb-run-row--best' : ''}`}>
                  <span className="lb-run-rank">#{i + 1}</span>
                  <span className="lb-run-level">
                    {run.mode === 'endless' ? `Fl.${run.level}` : run.mode === 'daily' ? `Daily Lv.${run.level}` : `Lv.${run.level}`}
                  </span>
                  <span className="lb-run-seeds flex items-center gap-1">
                    {(run.seeds || 0).toLocaleString()}
                    <Sprite sheet="items" frame="seed" size={14} />
                  </span>
                  <span className="lb-run-date">{run.date}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
