// ─── CENTRAL ECONOMY CONFIG & FORMULAS ──────────────────────
// Shared across GameplayScreen, HubUpgradesScreen, ShopScreen, EndlessTileScreen,
// Stores, and economy simulation scripts so rewards and costs never drift.

export const ECONOMY_VERSION = 2;
export const PET_LEVEL_CAP = 10;
export const HATCHERY_CAP = 6;
export const SILO_OFFLINE_CAP_HOURS = 12;

// Exponential Hub upgrade costs per next level (curLvl 0..9 -> Lv.1..10)
// Lv.1 (150) + Lv.2 (400) = 550 fits Hour 1; Lv.5 = 6,450 cum; Lv.10 = 89,450 cum.
export const HUB_UPGRADE_COSTS = [150, 400, 900, 1800, 3200, 5500, 9000, 14500, 22000, 32000];

export function getHubUpgradeCost(currentLevel) {
  const lvl = Math.max(0, Math.floor(Number(currentLevel) || 0));
  if (lvl < HUB_UPGRADE_COSTS.length) return HUB_UPGRADE_COSTS[lvl];
  return Math.round((HUB_UPGRADE_COSTS[HUB_UPGRADE_COSTS.length - 1] * Math.pow(1.45, lvl - HUB_UPGRADE_COSTS.length + 1)) / 100) * 100;
}

export function getSiloHourlyRate(siloLevel) {
  const lvl = Math.max(0, Math.floor(Number(siloLevel) || 0));
  if (lvl <= 0) return 0;
  return lvl * 15 + lvl * lvl * 2;
}

export function getSiloLootBonusPct(siloLevel) {
  const lvl = Math.max(0, Math.floor(Number(siloLevel) || 0));
  return lvl * 0.08;
}

export function getNestXpMult(nestLevel) {
  const lvl = Math.max(0, Math.floor(Number(nestLevel) || 0));
  return 1 + lvl * 0.15;
}

export function getPetAbilityPower(playgroundLevel, petLevel) {
  const pg = Math.max(0, Math.floor(Number(playgroundLevel) || 0));
  const pl = Math.min(PET_LEVEL_CAP, Math.max(1, Math.floor(Number(petLevel) || 1)));
  return 1 + pg * 0.08 + (pl - 1) * 0.08;
}

export function getPlaygroundStartPowerupChance(playgroundLevel) {
  const pg = Math.max(0, Math.floor(Number(playgroundLevel) || 0));
  return Math.min(0.3, pg * 0.03);
}

export function getTileSeedValue(level) {
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  return 1 + Math.floor((lvl - 1) / 10);
}

export function computeLevelClearReward({
  level,
  timeLeft = 0,
  siloLevel = 0,
  comboMult = 1,
  doubleScore = false,
  pet = null,
  abilityPower = 1,
  hasSeedFinder = false,
  hasRoyalDecree = false,
  hasRoyalTax = false,
  hasGoldenSeed = false,
  isPerfect = false,
  hasBiomeHazard = false,
  tileSeedsCollected = 0,
}) {
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  const cleanTime = Math.max(0, Math.floor(Number(timeLeft) || 0));

  // Risk-first base scaling: modest Lv.1 clear, strong superlinear growth with level
  const baseLevelSeeds = Math.round(14 + lvl * 4 + Math.pow(lvl, 1.24) * 1.7);
  // Capped speed bonus so leftover early-game seconds don't dominate
  const timeBonus = Math.floor(Math.min(cleanTime, 18) * 0.3);
  const baseRaw = baseLevelSeeds + timeBonus;

  // Additive multiplier pool prevents 20x-30x multiplicative cascades
  const siloBonusPct = getSiloLootBonusPct(siloLevel);
  const cappedComboPct = Math.min(0.8, Math.max(0, comboMult - 1));
  const doublePct = doubleScore ? 1.0 : 0;
  const multTotalPct = siloBonusPct + cappedComboPct + doublePct;

  const finalBase = Math.floor(baseRaw * (1 + multTotalPct));
  const multiplierBonusSeeds = Math.max(0, finalBase - baseRaw);

  let petBonusSeeds = 0;
  if (pet?.bonus === 'seed_bonus') {
    petBonusSeeds = Math.floor(baseRaw * (pet.bonusVal * abilityPower));
  }

  let skillBonusSeeds = 0;
  if (hasSeedFinder) {
    skillBonusSeeds += Math.floor(baseRaw * 0.08);
  }
  if (hasRoyalDecree) {
    skillBonusSeeds += Math.floor(baseRaw * 0.15);
  }
  if (hasRoyalTax && lvl % 5 === 0) {
    skillBonusSeeds += 25 + lvl * 10;
  }
  if (hasGoldenSeed) {
    skillBonusSeeds += Math.floor(baseRaw * 1.0);
  }
  if (hasBiomeHazard) {
    skillBonusSeeds += Math.floor(baseRaw * 0.15);
  }
  if (isPerfect) {
    skillBonusSeeds += Math.floor(baseRaw * 0.25);
  }

  const totalEarned = finalBase + petBonusSeeds + skillBonusSeeds + tileSeedsCollected;

  return {
    baseRaw,
    baseLevelSeeds,
    timeBonus,
    multiplierBonusSeeds,
    petBonusSeeds,
    skillBonusSeeds,
    totalEarned,
  };
}

export function getEndlessTileSeedAmount(floor) {
  const f = Math.max(1, Math.floor(Number(floor) || 1));
  return 1 + Math.floor((f - 1) / 8);
}

export function getEndlessFloorBonus(floor, { siloLevel = 0, hasSeedFinder = false, pet = null, abilityPower = 1 } = {}) {
  const f = Math.max(1, Math.floor(Number(floor) || 1));
  const raw = 10 + Math.round(f * 3 + Math.pow(f, 1.28) * 1.6);
  let bonusPct = getSiloLootBonusPct(siloLevel);
  if (hasSeedFinder) bonusPct += 0.08;
  if (pet?.bonus === 'seed_bonus') bonusPct += pet.bonusVal * abilityPower;
  const milestoneMult = f % 5 === 0 ? 1.5 : 1;
  const seeds = Math.floor(raw * milestoneMult * (1 + bonusPct));
  const feathers = f % 10 === 0 ? 1 : 0;
  return { seeds, feathers };
}
