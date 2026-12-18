import { useState, useCallback, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import SanctuaryScreen from './components/SanctuaryScreen';
import HubUpgradesScreen from './components/HubUpgradesScreen';
import SkillTreeScreen from './components/SkillTreeScreen';
import GameplayScreen from './components/GameplayScreen';
import EndlessTileScreen from './components/EndlessTileScreen';
import ShopScreen from './components/ShopScreen';
import LeaderboardScreen from './components/LeaderboardScreen';
import SettingsScreen from './components/SettingsScreen';
import AchievementsScreen from './components/AchievementsScreen';
import TutorialOverlay from './components/TutorialOverlay';
import RewardModal from './components/RewardModal';
import { gameStore } from './store/gameStore';
import { playerStore } from './store/playerStore';
import { getNestXpMult } from './data/economy';
import { audio } from './audio/engine';
import './Styles/index.css';

export default function App() {
  const [screen, setScreen] = useState('home');
  const [currentLevel, setCurrentLevel] = useState(1);
  const [runKey, setRunKey] = useState(1);
  const [showTutorial, setShowTutorial] = useState(false);
  const [isDaily, setIsDaily] = useState(false);
  const [seedsVersion, setSeedsVersion] = useState(0);

  // Reward Modal State (collect initial offline Silo earnings lazily on mount)
  const [reward, setReward] = useState(() => {
    const passive = gameStore.collectPassiveIncome();
    if (passive > 0) {
      return {
        open: true,
        title: 'WELCOME BACK!',
        message: `While you were away, your Seed Silo gathered ${passive} seeds!`,
        emoji: '🌾',
      };
    }
    return { open: false, title: '', message: '', emoji: '' };
  });

  const collectAndNotifyPassive = useCallback(() => {
    const passive = gameStore.collectPassiveIncome();
    if (passive > 0) {
      setSeedsVersion((v) => v + 1);
      setReward({
        open: true,
        title: 'WELCOME BACK!',
        message: `While you were away, your Seed Silo gathered ${passive} seeds!`,
        emoji: '🌾',
      });
    }
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (!document.hidden) collectAndNotifyPassive();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [collectAndNotifyPassive]);

  // ── Navigation helpers ──
  const goHome = useCallback(() => {
    audio.init();
    audio.cancelTransientSfx();
    audio.stopEndlessBackground();
    if (screen === 'game' || screen === 'endless') {
      audio.fadeInBackground();
    } else {
      audio.startBackground();
    }
    setCurrentLevel(1);
    setIsDaily(false);
    setSeedsVersion((v) => v + 1);
    setScreen('home');
  }, [screen]);

  const goPlay = useCallback(() => {
    if (!gameStore.isTutorialComplete()) {
      setShowTutorial(true);
    } else {
      audio.init();
      audio.stopEndlessBackground();
      audio.startBackground();
      setCurrentLevel(1);
      setIsDaily(false);
      setRunKey((k) => k + 1);
      setScreen('game');
    }
  }, []);

  const goDaily = useCallback(() => {
    const daily = gameStore.getDailyChallenge();
    if (!daily.played) {
      audio.init();
      audio.stopEndlessBackground();
      audio.startBackground();
      setIsDaily(true);
      setCurrentLevel(10);
      setRunKey((k) => k + 1);
      setScreen('game');
    }
  }, []);

  const goShop = useCallback(() => setScreen('shop'), []);
  const goLeaderboard = useCallback(() => setScreen('leaderboard'), []);
  const goSettings = useCallback(() => setScreen('settings'), []);
  const goAchievements = useCallback(() => setScreen('achievements'), []);
  const goSkillTree = useCallback(() => setScreen('skilltree'), []);
  const goHubUpgrades = useCallback(() => setScreen('hub_upgrades'), []);
  const goEndless = useCallback(() => {
    audio.init();
    audio.stopBackground();
    audio.startEndlessBackground(true);
    setScreen('endless');
  }, []);

  // ── Game over — update store ──
  const handleGameOver = useCallback(
    (data) => {
      if (isDaily) {
        const alreadyPlayed = gameStore.getDailyChallenge().played;
        if (!alreadyPlayed && data.tileSeeds > 0) {
          gameStore.addSeeds(data.tileSeeds);
        }
        gameStore.setDailyPlayed(data.seeds, { completed: false });
      } else {
        if (data.tileSeeds > 0) {
          gameStore.addSeeds(data.tileSeeds);
        }
        if (data.level > 1) {
          gameStore.updateBestLevel(data.level - 1);
        }
      }
      gameStore.addLeaderboardEntry({
        level: data.level,
        seeds: data.seeds,
        mode: isDaily ? 'daily' : 'classic',
      });
      const xpGained = data.level * 5;
      playerStore.addXP(xpGained);
      setSeedsVersion((v) => v + 1);
    },
    [isDaily]
  );

  // ── Level clear — update store ──
  const handleLevelComplete = useCallback(
    (data) => {
      const buildings = gameStore.getBuildings();
      const xpMult = getNestXpMult(buildings.nest || 0);

      if (isDaily) {
        const alreadyCompleted = gameStore.getDailyChallenge().completed;
        if (!alreadyCompleted) {
          gameStore.addSeeds(data.seeds);
          gameStore.setDailyPlayed(data.seeds, { completed: true });
          gameStore.addLeaderboardEntry({ level: data.level, seeds: data.seeds, mode: 'daily' });
          playerStore.addFeathers(1);
          audio.featherEarned();
          playerStore.addXP(Math.floor(Math.max(8, data.level) * 18 * xpMult));
        }
        setSeedsVersion((v) => v + 1);
        return;
      }

      if (data.isReplay) {
        setSeedsVersion((v) => v + 1);
        return;
      }

      gameStore.addSeeds(data.seeds);
      gameStore.updateBestLevel(data.level);

      const xpGained = Math.floor(data.level * 18 * xpMult);
      playerStore.addXP(xpGained);
      setSeedsVersion((v) => v + 1);
    },
    [isDaily]
  );

  // ── Voluntary exit mid-run — save collected tile seeds & record progress ──
  const handleVoluntaryExit = useCallback(
    (data) => {
      if (!isDaily) {
        if (data.tileSeeds > 0) {
          gameStore.addSeeds(data.tileSeeds);
        }
        const highestCleared = data.level > 1 ? data.level - 1 : 0;
        if (highestCleared > 0) {
          gameStore.updateBestLevel(highestCleared);
          gameStore.addLeaderboardEntry({
            level: highestCleared,
            seeds: data.runSeeds || data.tileSeeds || 0,
            mode: 'classic',
          });
          const buildings = gameStore.getBuildings();
          const xpMult = getNestXpMult(buildings.nest || 0);
          playerStore.addXP(Math.floor(highestCleared * 4 * xpMult));
        }
      } else {
        const daily = gameStore.getDailyChallenge();
        if (!daily.played) {
          if (data.tileSeeds > 0) gameStore.addSeeds(data.tileSeeds);
          gameStore.setDailyPlayed(data.runSeeds || data.tileSeeds || 0, { completed: false });
        }
      }
      goHome();
    },
    [goHome, isDaily]
  );

  const handleTutorialComplete = () => {
    setShowTutorial(false);
    audio.init();
    audio.stopEndlessBackground();
    audio.startBackground();
    setCurrentLevel(1);
    setIsDaily(false);
    setRunKey((k) => k + 1);
    setScreen('game');
  };

  return (
    <div className="app-root">
      <AnimatePresence mode="wait">
        {screen === 'home' && (
          <motion.div
            key="home"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <SanctuaryScreen
              seedsVersion={seedsVersion}
              onPlay={goPlay}
              onEndless={goEndless}
              onShop={goShop}
              onLeaderboard={goLeaderboard}
              onSettings={goSettings}
              onDaily={goDaily}
              onAchievements={goAchievements}
              onSkillTree={goSkillTree}
              onHubUpgrades={goHubUpgrades}
            />
          </motion.div>
        )}

        {screen === 'game' && (
          <motion.div
            key="game"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: 'easeInOut' }}
            style={{ position: 'relative', width: '100%', height: '100%' }}
          >
            <GameplayScreen
              key={`${isDaily ? 'daily' : 'normal'}-${runKey}`}
              startLevel={currentLevel}
              isDaily={isDaily}
              onGameOver={handleGameOver}
              onLevelComplete={handleLevelComplete}
              onVoluntaryExit={handleVoluntaryExit}
              onBack={goHome}
              frozen={false}
            />
          </motion.div>
        )}

        {screen === 'endless' && (
          <motion.div
            key="endless"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <EndlessTileScreen onBack={goHome} />
          </motion.div>
        )}

        {screen === 'shop' && (
          <motion.div
            key="shop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <ShopScreen onBack={goHome} />
          </motion.div>
        )}

        {screen === 'leaderboard' && (
          <motion.div
            key="leaderboard"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <LeaderboardScreen onBack={goHome} />
          </motion.div>
        )}

        {screen === 'settings' && (
          <motion.div
            key="settings"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <SettingsScreen onBack={goHome} />
          </motion.div>
        )}

        {screen === 'achievements' && (
          <motion.div
            key="achievements"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <AchievementsScreen onBack={goHome} />
          </motion.div>
        )}

        {screen === 'skilltree' && (
          <motion.div
            key="skilltree"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <SkillTreeScreen onBack={goHome} />
          </motion.div>
        )}

        {screen === 'hub_upgrades' && (
          <motion.div
            key="hub_upgrades"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.2, ease: 'easeInOut' }}
            style={{ width: '100%', height: '100%' }}
          >
            <HubUpgradesScreen onBack={goHome} />
          </motion.div>
        )}
      </AnimatePresence>

      {showTutorial && (
        <TutorialOverlay
          onComplete={handleTutorialComplete}
          onClose={() => setShowTutorial(false)}
        />
      )}

      <RewardModal
        isOpen={reward.open}
        title={reward.title}
        message={reward.message}
        rewardEmoji={reward.emoji}
        onConfirm={() => {
          setReward((r) => ({ ...r, open: false }));
          setSeedsVersion((v) => v + 1);
        }}
      />
    </div>
  );
}
