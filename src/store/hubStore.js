// Hub Store - Handles Sanctuary buildings and Hatchery
import { HATCHERY_CAP, SILO_OFFLINE_CAP_HOURS, getSiloHourlyRate } from '../data/economy';

const STORAGE_KEYS = {
  BUILDINGS: 'minepath_hub_buildings',
  HATCHERY_EGGS: 'minepath_hatchery_eggs',
  LAST_COLLECT: 'minepath_hub_last_collect',
};

export const BUILDING_CAPS = {
  silo: 10,
  nest: 6, // Max -90% hatch time (-15% per lvl) & safe timer reduction
  playground: 10,
};

function safeGet(key, defaultVal) {
  try {
    const val = localStorage.getItem(key);
    if (val === null || val === 'undefined' || val === 'null') return defaultVal;
    const parsed = JSON.parse(val);
    return parsed !== null && parsed !== undefined ? parsed : defaultVal;
  } catch {
    return defaultVal;
  }
}

function safeSet(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Ignore storage quota errors
  }
}

export const hubStore = {
  // Buildings: { silo, nest, playground }
  getBuildings() {
    const saved = safeGet(STORAGE_KEYS.BUILDINGS, {});
    const obj = saved && typeof saved === 'object' ? saved : {};
    return {
      silo: Math.min(BUILDING_CAPS.silo, Math.max(0, Number(obj.silo) || 0)),
      nest: Math.min(BUILDING_CAPS.nest, Math.max(0, Number(obj.nest) || 0)),
      playground: Math.min(BUILDING_CAPS.playground, Math.max(0, Number(obj.playground) || 0)),
    };
  },
  upgradeBuilding(id) {
    const buildings = this.getBuildings();
    const cap = BUILDING_CAPS[id] || 10;
    if ((buildings[id] || 0) >= cap) return buildings[id];
    buildings[id] = (buildings[id] || 0) + 1;
    safeSet(STORAGE_KEYS.BUILDINGS, buildings);
    return buildings[id];
  },

  // Passive Income (Silo)
  getLastCollect() {
    const last = Number(safeGet(STORAGE_KEYS.LAST_COLLECT, Date.now()));
    return Number.isFinite(last) ? last : Date.now();
  },
  collectPassiveIncome() {
    const now = Date.now();
    const last = this.getLastCollect();
    const buildings = this.getBuildings();
    const siloLvl = buildings.silo || 0;

    if (siloLvl === 0 || now <= last) {
      safeSet(STORAGE_KEYS.LAST_COLLECT, now);
      return 0;
    }

    const hours = Math.min(SILO_OFFLINE_CAP_HOURS, (now - last) / (1000 * 60 * 60));
    const amount = Math.floor(hours * getSiloHourlyRate(siloLvl));

    if (amount > 0) {
      safeSet(STORAGE_KEYS.LAST_COLLECT, now);
    }
    return amount;
  },

  // Hatchery: [{ eggType, hatchTime, status: 'incubating' | 'ready' }]
  getEggs() {
    const list = safeGet(STORAGE_KEYS.HATCHERY_EGGS, []);
    return Array.isArray(list) ? list : [];
  },
  isHatcheryFull() {
    return this.getEggs().length >= HATCHERY_CAP;
  },
  addEgg(eggType) {
    const eggs = this.getEggs();
    if (eggs.length >= HATCHERY_CAP) {
      return { added: false, full: true, eggType };
    }
    const buildings = this.getBuildings();
    const nestLvl = buildings.nest || 0;

    // Tiered base times: Brown (2h), Blue (4h), Golden (6h)
    let baseHours = 2;
    if (eggType === 'blue_egg') baseHours = 4;
    else if (eggType === 'golden_egg') baseHours = 6;

    const baseTimeMs = 3600 * 1000 * baseHours;
    const reduction = Math.max(0.1, 1 - nestLvl * 0.15);
    const hatchTime = Date.now() + baseTimeMs * reduction;

    eggs.push({ eggType, hatchTime, status: 'incubating' });
    safeSet(STORAGE_KEYS.HATCHERY_EGGS, eggs);
    return { added: true, full: false, eggType };
  },
  updateEggStatus(index, status) {
    const eggs = this.getEggs();
    if (eggs[index]) {
      eggs[index].status = status;
      safeSet(STORAGE_KEYS.HATCHERY_EGGS, eggs);
    }
  },
  removeEgg(index) {
    const eggs = this.getEggs();
    if (index >= 0 && index < eggs.length) {
      eggs.splice(index, 1);
      safeSet(STORAGE_KEYS.HATCHERY_EGGS, eggs);
    }
  },
  setEggs(eggs) {
    safeSet(STORAGE_KEYS.HATCHERY_EGGS, Array.isArray(eggs) ? eggs : []);
  },
};
