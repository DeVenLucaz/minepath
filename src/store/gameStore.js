// Game Store Facade - Delegating to modular stores

import { playerStore } from './playerStore';
import { inventoryStore } from './inventoryStore';
import { settingsStore } from './settingsStore';
import { hubStore } from './hubStore';
import { DEFAULT_ACHIEVEMENTS, FEATS } from '../data/achievements';

function cloneDefaultAchievements() {
  return {
    ...DEFAULT_ACHIEVEMENTS,
    _claimed: {},
  };
}

export const gameStore = {
  // Settings
  getSettings() { return settingsStore.getSettings(); },
  setSettings(s) { settingsStore.setSettings(s); },

  // Tutorial
  isTutorialComplete() { return playerStore.isTutorialComplete(); },
  setTutorialComplete(c) { playerStore.setTutorialComplete(c); },

  // Achievements (always deep-cloned and schema-migrated)
  getAchievements() {
    const saved = playerStore.getAchievements();
    const base = cloneDefaultAchievements();
    if (!saved || typeof saved !== 'object' || Object.keys(saved).length === 0) {
      return base;
    }
    return {
      ...base,
      ...saved,
      _claimed: { ...(saved._claimed && typeof saved._claimed === 'object' ? saved._claimed : {}) },
    };
  },
  setAchievement(key) {
    const ach = this.getAchievements();
    if (!ach[key]) {
      ach[key] = true;
      playerStore.setAchievements(ach);
    }
  },
  incrementAchievement(key, amount = 1) {
    const ach = this.getAchievements();
    if (typeof ach[key] === 'number') {
      ach[key] = (ach[key] || 0) + amount;
      playerStore.setAchievements(ach);
    }
  },
  updateAchievement(key, val) {
    if (typeof val === 'boolean') this.setAchievement(key);
    else this.incrementAchievement(key, val);
  },
  claimFeat(key, reward) {
    const ach = this.getAchievements();
    if (!ach._claimed) ach._claimed = {};
    if (!ach._claimed[key]) {
      ach._claimed[key] = true;
      playerStore.setAchievements(ach);
      playerStore.addSeeds(reward);

      const featData = FEATS.find((f) => f.key === key);
      if (featData && featData.featherReward) {
        playerStore.addFeathers(featData.featherReward);
      }
      return true;
    }
    return false;
  },
  isFeatClaimed(key) {
    const ach = this.getAchievements();
    return !!(ach._claimed && ach._claimed[key]);
  },

  // Daily Challenge
  getDailyChallenge() { return playerStore.getDailyChallenge(); },
  setDailyPlayed(score, { completed = false } = {}) {
    const prev = playerStore.getDailyChallenge();
    playerStore.setDailyPlayed(score, { completed });
    if (completed && !prev.completed) {
      this.incrementAchievement('dailyDevotee', 1);
    }
  },

  // Pets
  getUnlockedPets() { return inventoryStore.getUnlockedPets(); },
  getPetLevels() { return inventoryStore.getPetLevels(); },
  upgradePet(id) { return inventoryStore.upgradePet(id); },
  unlockPet(id, { fromShop = false } = {}) {
    inventoryStore.unlockPet(id);
    if (fromShop) this.updateAchievement('shopOpener', true);
    if (this.getUnlockedPets().length >= 2) this.updateAchievement('petLover', true);
  },
  getEquippedPet() { return inventoryStore.getEquippedPet(); },
  setEquippedPet(id) { inventoryStore.setEquippedPet(id); },

  // Seeds
  getSeeds() { return playerStore.getSeeds(); },
  setSeeds(val) { playerStore.setSeeds(val); },
  addSeeds(amt) {
    return playerStore.addSeeds(amt);
  },
  spendSeeds(amt) { return playerStore.spendSeeds(amt); },

  // Skins
  getUnlockedSkins() { return inventoryStore.getUnlockedSkins(); },
  unlockSkin(id) {
    inventoryStore.unlockSkin(id);
    this.updateAchievement('shopOpener', true);
    if (this.getUnlockedSkins().length >= 3) this.updateAchievement('fashionista', true);
  },
  getEquippedSkin() { return inventoryStore.getEquippedSkin(); },
  setEquippedSkin(id) { inventoryStore.setEquippedSkin(id); },

  // Tiles
  getUnlockedTiles() { return inventoryStore.getUnlockedTiles(); },
  unlockTile(id) {
    inventoryStore.unlockTile(id);
    this.updateAchievement('shopOpener', true);
  },
  getEquippedTile() { return inventoryStore.getEquippedTile(); },
  setEquippedTile(id) { inventoryStore.setEquippedTile(id); },

  // Trails
  getUnlockedTrails() { return inventoryStore.getUnlockedTrails(); },
  unlockTrail(id) {
    inventoryStore.unlockTrail(id);
    this.updateAchievement('shopOpener', true);
    const ownedTrails = this.getUnlockedTrails().filter((t) => t !== 'none');
    if (ownedTrails.length >= 2) this.updateAchievement('trailBlazer', true);
  },
  getEquippedTrail() { return inventoryStore.getEquippedTrail(); },
  setEquippedTrail(id) { inventoryStore.setEquippedTrail(id); },

  // Best Level / Endless
  getBestLevel() { return playerStore.getBestLevel(); },
  updateBestLevel(lvl) {
    playerStore.updateBestLevel(lvl);
    if (lvl >= 5) this.updateAchievement('earlyBird', true);
  },
  getBestEndless() { return playerStore.getBestEndless(); },
  updateBestEndless(floor) { playerStore.updateBestEndless(floor); },

  // Leaderboard
  getLeaderboard() { return playerStore.getLeaderboard(); },
  addLeaderboardEntry(entry) { return playerStore.addLeaderboardEntry(entry); },

  // Special
  hasGoldenHomeMascot() { return inventoryStore.hasGoldenMascot(); },
  unlockGoldenMascot() { inventoryStore.unlockGoldenMascot(); },

  // Hub
  getBuildings() { return hubStore.getBuildings(); },
  upgradeBuilding(id) { return hubStore.upgradeBuilding(id); },
  collectPassiveIncome() {
    const amt = hubStore.collectPassiveIncome();
    if (amt > 0) playerStore.addSeeds(amt);
    return amt;
  },
  getEggs() { return hubStore.getEggs(); },
  addEgg(id) { hubStore.addEgg(id); },
  removeEgg(index) { hubStore.removeEgg(index); },
  updateEggs(eggs) { hubStore.setEggs(eggs); },
};
