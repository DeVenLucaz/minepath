// Game Store Facade - Delegating to modular stores with safe v2 economy migration

import { playerStore } from './playerStore';
import { inventoryStore } from './inventoryStore';
import { settingsStore } from './settingsStore';
import { hubStore } from './hubStore';
import { DEFAULT_ACHIEVEMENTS, FEATS, getFeatUnlockedTier } from '../data/achievements';
import { ECONOMY_VERSION } from '../data/economy';

const ECONOMY_VERSION_KEY = 'minepath_economy_version';

function cloneDefaultAchievements() {
  return {
    ...DEFAULT_ACHIEVEMENTS,
    _claimed: {},
    _tierClaimed: {},
  };
}

function normalizeAchievements(saved) {
  const base = cloneDefaultAchievements();
  const src = saved && typeof saved === 'object' ? saved : {};
  const legacyClaimed = src._claimed && typeof src._claimed === 'object' ? src._claimed : {};
  const savedTierClaimed = src._tierClaimed && typeof src._tierClaimed === 'object' ? src._tierClaimed : {};

  const out = {
    ...base,
    _claimed: { ...legacyClaimed },
    _tierClaimed: { ...savedTierClaimed },
  };

  FEATS.forEach((feat) => {
    const rawVal = src[feat.key];
    if (typeof rawVal === 'boolean') {
      out[feat.key] = rawVal ? (feat.legacyTrueValue || feat.tiers[0].target) : 0;
    } else if (typeof rawVal === 'number' && Number.isFinite(rawVal)) {
      out[feat.key] = Math.max(0, Math.floor(rawVal));
    } else {
      out[feat.key] = 0;
    }

    // Legacy roadRunner targeted 20 levels before switching to tiles hopped (Tier 1 = 50)
    if (feat.key === 'roadRunner' && typeof rawVal === 'number' && rawVal >= 20 && src._tierClaimed === undefined) {
      out[feat.key] = Math.max(out[feat.key], feat.legacyTrueValue);
    }

    if (typeof out._tierClaimed[feat.key] !== 'number') {
      out._tierClaimed[feat.key] = legacyClaimed[feat.key] ? 1 : 0;
    } else {
      out._tierClaimed[feat.key] = Math.min(
        feat.tiers.length,
        Math.max(0, Math.floor(out._tierClaimed[feat.key]))
      );
    }
    out._claimed[feat.key] = out._tierClaimed[feat.key] >= 1;
  });

  // Sync collection / record-based feats dynamically with authoritative store state
  const bestLvl = playerStore.getBestLevel();
  const bestEndless = playerStore.getBestEndless();
  const ownedPets = inventoryStore.getUnlockedPets().length;
  const paidSkins = Math.max(0, inventoryStore.getUnlockedSkins().filter((s) => s !== 'classic').length);
  const paidTiles = Math.max(0, inventoryStore.getUnlockedTiles().filter((t) => t !== 'classic').length);
  const paidTrails = Math.max(0, inventoryStore.getUnlockedTrails().filter((t) => t !== 'none').length);
  const buildings = hubStore.getBuildings();
  const totalHubLvls = (buildings.silo || 0) + (buildings.nest || 0) + (buildings.playground || 0);
  const collectorTotal = ownedPets + paidSkins + paidTiles + paidTrails + totalHubLvls;

  out.firstSteps = Math.max(out.firstSteps, bestLvl);
  out.earlyBird = Math.max(out.earlyBird, bestLvl);
  out.deepDigger = Math.max(out.deepDigger, bestEndless);
  out.petLover = Math.max(out.petLover, ownedPets);
  out.fashionista = Math.max(out.fashionista, paidSkins + paidTiles);
  out.trailBlazer = Math.max(out.trailBlazer, paidTrails);
  out.shopOpener = Math.max(out.shopOpener, collectorTotal);

  // Backfill lifetime seeds gently for existing saves with seeds already on hand
  out.bigHarvest = Math.max(out.bigHarvest, playerStore.getSeeds());

  return out;
}

export function runEconomyMigration() {
  try {
    const rawVer = localStorage.getItem(ECONOMY_VERSION_KEY);
    const ver = rawVer ? Number(JSON.parse(rawVer)) : 0;
    if (Number.isFinite(ver) && ver >= ECONOMY_VERSION) return;

    // 1. Clamp pet levels safely to PET_LEVEL_CAP (10)
    inventoryStore.clampAllPetLevels();

    // 2. Re-clamp hub buildings safely via getter/setter
    hubStore.getBuildings();

    // 3. Migrate achievements into 5-tier numeric structure without wiping claimed progress
    const rawAch = playerStore.getAchievements();
    const migratedAch = normalizeAchievements(rawAch);
    playerStore.setAchievements(migratedAch);

    localStorage.setItem(ECONOMY_VERSION_KEY, JSON.stringify(ECONOMY_VERSION));
  } catch {
    // Ignore storage access/parse errors
  }
}

runEconomyMigration();

export const gameStore = {
  // Settings
  getSettings() { return settingsStore.getSettings(); },
  setSettings(s) { settingsStore.setSettings(s); },

  // Tutorial
  isTutorialComplete() { return playerStore.isTutorialComplete(); },
  setTutorialComplete(c) { playerStore.setTutorialComplete(c); },

  // Achievements (always normalized & synced with 5-star schema)
  getAchievements() {
    const saved = playerStore.getAchievements();
    return normalizeAchievements(saved);
  },
  setAchievement(key) {
    const ach = this.getAchievements();
    const feat = FEATS.find((f) => f.key === key);
    const minTarget = feat ? feat.tiers[0].target : 1;
    if ((ach[key] || 0) < minTarget) {
      ach[key] = minTarget;
      playerStore.setAchievements(ach);
    }
  },
  recordAchievementMax(key, val) {
    const clean = Math.max(0, Math.floor(Number(val) || 0));
    const ach = this.getAchievements();
    if (clean > (ach[key] || 0)) {
      ach[key] = clean;
      playerStore.setAchievements(ach);
    }
  },
  incrementAchievement(key, amount = 1) {
    const add = Math.max(0, Math.floor(Number(amount) || 0));
    if (add <= 0) return;
    const ach = this.getAchievements();
    ach[key] = (ach[key] || 0) + add;
    playerStore.setAchievements(ach);
  },
  updateAchievement(key, val) {
    if (typeof val === 'boolean') {
      if (val) this.setAchievement(key);
    } else {
      this.incrementAchievement(key, val);
    }
  },
  claimFeatTier(key) {
    const feat = FEATS.find((f) => f.key === key);
    if (!feat) return null;

    const ach = this.getAchievements();
    const progress = ach[key] || 0;
    const unlockedTier = getFeatUnlockedTier(feat, progress);
    const claimedTier = (ach._tierClaimed && ach._tierClaimed[key]) || 0;

    if (claimedTier >= unlockedTier || claimedTier >= feat.tiers.length) {
      return null;
    }

    const tierObj = feat.tiers[claimedTier];
    const nextClaimed = claimedTier + 1;
    ach._tierClaimed[key] = nextClaimed;
    ach._claimed[key] = nextClaimed >= 1;
    playerStore.setAchievements(ach);

    if (tierObj.reward > 0) {
      playerStore.addSeeds(tierObj.reward);
    }
    if (tierObj.featherReward > 0) {
      playerStore.addFeathers(tierObj.featherReward);
    }

    return {
      tier: nextClaimed,
      seeds: tierObj.reward,
      feathers: tierObj.featherReward || 0,
    };
  },
  claimFeat(key) {
    return Boolean(this.claimFeatTier(key));
  },
  isFeatClaimed(key) {
    const ach = this.getAchievements();
    return Boolean(ach._claimed && ach._claimed[key]);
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
  getPetLevel(id) { return inventoryStore.getPetLevel(id); },
  upgradePet(id, steps = 1) { return inventoryStore.upgradePet(id, steps); },
  unlockPet(id, { fromShop = false } = {}) {
    inventoryStore.unlockPet(id);
    if (fromShop || this.getUnlockedPets().length > 0) {
      this.recordAchievementMax('shopOpener', 1);
    }
    this.recordAchievementMax('petLover', this.getUnlockedPets().length);
  },
  getEquippedPet() { return inventoryStore.getEquippedPet(); },
  setEquippedPet(id) { inventoryStore.setEquippedPet(id); },

  // Seeds
  getSeeds() { return playerStore.getSeeds(); },
  setSeeds(val) { playerStore.setSeeds(val); },
  addSeeds(amt, { trackLifetime = true } = {}) {
    const clean = Math.max(0, Math.floor(Number(amt) || 0));
    const next = playerStore.addSeeds(clean);
    if (trackLifetime && clean > 0) {
      this.incrementAchievement('bigHarvest', clean);
    }
    return next;
  },
  spendSeeds(amt) { return playerStore.spendSeeds(amt); },

  // Skins
  getUnlockedSkins() { return inventoryStore.getUnlockedSkins(); },
  unlockSkin(id) {
    inventoryStore.unlockSkin(id);
    this.getAchievements();
  },
  getEquippedSkin() { return inventoryStore.getEquippedSkin(); },
  setEquippedSkin(id) { inventoryStore.setEquippedSkin(id); },

  // Tiles
  getUnlockedTiles() { return inventoryStore.getUnlockedTiles(); },
  unlockTile(id) {
    inventoryStore.unlockTile(id);
    this.getAchievements();
  },
  getEquippedTile() { return inventoryStore.getEquippedTile(); },
  setEquippedTile(id) { inventoryStore.setEquippedTile(id); },

  // Trails
  getUnlockedTrails() { return inventoryStore.getUnlockedTrails(); },
  unlockTrail(id) {
    inventoryStore.unlockTrail(id);
    this.getAchievements();
  },
  getEquippedTrail() { return inventoryStore.getEquippedTrail(); },
  setEquippedTrail(id) { inventoryStore.setEquippedTrail(id); },

  // Best Level / Endless
  getBestLevel() { return playerStore.getBestLevel(); },
  updateBestLevel(lvl) {
    playerStore.updateBestLevel(lvl);
    this.recordAchievementMax('firstSteps', lvl);
    this.recordAchievementMax('earlyBird', lvl);
  },
  getBestEndless() { return playerStore.getBestEndless(); },
  updateBestEndless(floor) {
    playerStore.updateBestEndless(floor);
    this.recordAchievementMax('deepDigger', floor);
  },

  // Leaderboard
  getLeaderboard() { return playerStore.getLeaderboard(); },
  addLeaderboardEntry(entry) { return playerStore.addLeaderboardEntry(entry); },

  // Special
  hasGoldenHomeMascot() { return inventoryStore.hasGoldenMascot(); },
  unlockGoldenMascot() { inventoryStore.unlockGoldenMascot(); },

  // Hub
  getBuildings() { return hubStore.getBuildings(); },
  upgradeBuilding(id) {
    const lvl = hubStore.upgradeBuilding(id);
    this.getAchievements();
    return lvl;
  },
  collectPassiveIncome() {
    const amt = hubStore.collectPassiveIncome();
    if (amt > 0) this.addSeeds(amt, { trackLifetime: true });
    return amt;
  },
  getEggs() { return hubStore.getEggs(); },
  isHatcheryFull() { return hubStore.isHatcheryFull(); },
  addEgg(id) { return hubStore.addEgg(id); },
  removeEgg(index) { hubStore.removeEgg(index); },
  updateEggs(eggs) { hubStore.setEggs(eggs); },
};
