// Player Store - Handles progression, currency, and XP

const STORAGE_KEYS = {
  SEEDS: 'minepath_seeds',
  BEST_LEVEL: 'minepath_best_level',
  BEST_ENDLESS: 'minepath_best_endless',
  LEADERBOARD: 'minepath_leaderboard',
  TUTORIAL_COMPLETE: 'minepath_tutorial_complete',
  ACHIEVEMENTS: 'minepath_achievements',
  DAILY_CHALLENGE: 'minepath_daily_challenge',
  XP: 'minepath_xp',
  LEVEL: 'minepath_level',
  FEATHERS: 'minepath_feathers',
  SKILLS: 'minepath_skills',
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

export const playerStore = {
  // --- Basic Progression ---
  getSeeds() {
    const val = Number(safeGet(STORAGE_KEYS.SEEDS, 0));
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  },
  setSeeds(val) {
    const clean = Number.isFinite(Number(val)) ? Math.max(0, Math.floor(Number(val))) : 0;
    safeSet(STORAGE_KEYS.SEEDS, clean);
  },
  addSeeds(amt) {
    const add = Number.isFinite(Number(amt)) ? Math.max(0, Math.floor(Number(amt))) : 0;
    const cur = this.getSeeds();
    const next = cur + add;
    this.setSeeds(next);
    return next;
  },
  spendSeeds(amt) {
    const cost = Number.isFinite(Number(amt)) ? Math.max(0, Math.floor(Number(amt))) : 0;
    const cur = this.getSeeds();
    if (cur < cost) return false;
    this.setSeeds(cur - cost);
    return true;
  },

  getBestLevel() {
    const val = Number(safeGet(STORAGE_KEYS.BEST_LEVEL, 0));
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  },
  updateBestLevel(lvl) {
    const clean = Number.isFinite(Number(lvl)) ? Math.floor(Number(lvl)) : 0;
    if (clean > this.getBestLevel()) safeSet(STORAGE_KEYS.BEST_LEVEL, clean);
  },

  getBestEndless() {
    const val = Number(safeGet(STORAGE_KEYS.BEST_ENDLESS, 0));
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  },
  updateBestEndless(floor) {
    const clean = Number.isFinite(Number(floor)) ? Math.floor(Number(floor)) : 0;
    if (clean > this.getBestEndless()) safeSet(STORAGE_KEYS.BEST_ENDLESS, clean);
  },

  // --- RPG Elements ---
  getXP() {
    const val = Number(safeGet(STORAGE_KEYS.XP, 0));
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  },
  addXP(amt) {
    const gain = Number.isFinite(Number(amt)) ? Math.max(0, Math.floor(Number(amt))) : 0;
    let xp = this.getXP() + gain;
    let level = this.getPlayerLevel();
    let feathersEarned = 0;

    while (xp >= this.getXPToNextLevel(level)) {
      xp -= this.getXPToNextLevel(level);
      level += 1;
      feathersEarned += level % 5 === 0 ? 2 : 1;
    }

    if (feathersEarned > 0) {
      this.addFeathers(feathersEarned);
      safeSet(STORAGE_KEYS.LEVEL, level);
    }
    safeSet(STORAGE_KEYS.XP, xp);
    return { xp, level, feathersEarned };
  },
  getPlayerLevel() {
    const val = Number(safeGet(STORAGE_KEYS.LEVEL, 1));
    return Number.isFinite(val) && val >= 1 ? Math.floor(val) : 1;
  },
  getXPToNextLevel(lvl) {
    return Math.max(1, Number(lvl) || 1) * 100;
  },

  getFeathers() {
    const val = Number(safeGet(STORAGE_KEYS.FEATHERS, 0));
    return Number.isFinite(val) && val >= 0 ? Math.floor(val) : 0;
  },
  addFeathers(amt) {
    const add = Number.isFinite(Number(amt)) ? Math.max(0, Math.floor(Number(amt))) : 0;
    safeSet(STORAGE_KEYS.FEATHERS, this.getFeathers() + add);
  },
  spendFeathers(amt) {
    const cost = Number.isFinite(Number(amt)) ? Math.max(0, Math.floor(Number(amt))) : 0;
    const cur = this.getFeathers();
    if (cur < cost) return false;
    safeSet(STORAGE_KEYS.FEATHERS, cur - cost);
    return true;
  },

  getSkills() {
    const skills = safeGet(STORAGE_KEYS.SKILLS, []);
    return Array.isArray(skills) ? skills : [];
  },
  unlockSkill(skillId) {
    const skills = this.getSkills();
    if (!skills.includes(skillId)) {
      skills.push(skillId);
      safeSet(STORAGE_KEYS.SKILLS, skills);
    }
  },

  // --- Leaderboard ---
  getLeaderboard() {
    const board = safeGet(STORAGE_KEYS.LEADERBOARD, []);
    return Array.isArray(board) ? board : [];
  },
  addLeaderboardEntry(entry) {
    const board = this.getLeaderboard();
    const cleanLevel = Number.isFinite(Number(entry.level)) ? Math.max(1, Math.floor(Number(entry.level))) : 1;
    const cleanSeeds = Number.isFinite(Number(entry.seeds)) ? Math.max(0, Math.floor(Number(entry.seeds))) : 0;
    board.push({
      level: cleanLevel,
      seeds: cleanSeeds,
      mode: entry.mode || 'classic',
      date: entry.date || new Date().toLocaleDateString(),
    });
    board.sort((a, b) => (b.level - a.level) || (b.seeds - a.seeds));
    const top10 = board.slice(0, 10);
    safeSet(STORAGE_KEYS.LEADERBOARD, top10);
    return top10;
  },

  getAchievements() {
    const ach = safeGet(STORAGE_KEYS.ACHIEVEMENTS, {});
    return ach && typeof ach === 'object' ? ach : {};
  },
  setAchievements(ach) {
    safeSet(STORAGE_KEYS.ACHIEVEMENTS, ach);
  },

  isTutorialComplete() {
    return Boolean(safeGet(STORAGE_KEYS.TUTORIAL_COMPLETE, false));
  },
  setTutorialComplete(val) {
    safeSet(STORAGE_KEYS.TUTORIAL_COMPLETE, Boolean(val));
  },

  getDailyChallenge() {
    const today = new Date().toDateString();
    const data = safeGet(STORAGE_KEYS.DAILY_CHALLENGE, {
      date: '',
      played: false,
      completed: false,
      score: 0,
    });
    return data && data.date === today
      ? { played: Boolean(data.played), completed: Boolean(data.completed), score: Number(data.score) || 0, date: today }
      : { date: today, played: false, completed: false, score: 0 };
  },
  setDailyPlayed(score, { completed = false } = {}) {
    const prev = this.getDailyChallenge();
    const cleanScore = Number.isFinite(Number(score)) ? Math.max(0, Math.floor(Number(score))) : 0;
    safeSet(STORAGE_KEYS.DAILY_CHALLENGE, {
      date: new Date().toDateString(),
      played: true,
      completed: prev.completed || Boolean(completed),
      score: Math.max(prev.score || 0, cleanScore),
    });
  },
};
