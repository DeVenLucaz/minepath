// ─── CHICKEN FEATS — 16 Feats × 5 Star Tiers (80 Stars Total) ─────
// Each feat preserves its stable `key`, icon, and color while scaling smoothly
// across 5 progressive star tiers from Hour-1 unlocks to dedicated long-term play.

export const FEATS = [
  {
    key: 'firstSteps',
    name: 'First Steps',
    descTemplate: 'Clear Campaign Level {target}',
    icon: '🐣',
    color: '#FFD740',
    legacyTrueValue: 1,
    tiers: [
      { target: 1, reward: 50, featherReward: 0 },
      { target: 2, reward: 90, featherReward: 0 },
      { target: 4, reward: 160, featherReward: 1 },
      { target: 7, reward: 260, featherReward: 0 },
      { target: 10, reward: 420, featherReward: 1 },
    ],
  },
  {
    key: 'seedSnatcher',
    name: 'Seed Snatcher',
    descTemplate: 'Collect {target} seeds in one run',
    icon: '🌾',
    color: '#FFA000',
    legacyTrueValue: 100,
    tiers: [
      { target: 80, reward: 60, featherReward: 0 },
      { target: 200, reward: 120, featherReward: 0 },
      { target: 450, reward: 220, featherReward: 0 },
      { target: 850, reward: 380, featherReward: 1 },
      { target: 1400, reward: 650, featherReward: 1 },
    ],
  },
  {
    key: 'bigHarvest',
    name: 'Big Harvest',
    descTemplate: 'Earn {target} lifetime seeds',
    icon: '🧺',
    color: '#F57F17',
    legacyTrueValue: 500,
    tiers: [
      { target: 500, reward: 80, featherReward: 0 },
      { target: 2500, reward: 180, featherReward: 1 },
      { target: 8000, reward: 350, featherReward: 0 },
      { target: 20000, reward: 650, featherReward: 1 },
      { target: 50000, reward: 1200, featherReward: 2 },
    ],
  },
  {
    key: 'earlyBird',
    name: 'Summit Climber',
    descTemplate: 'Reach Campaign Level {target}',
    icon: '🌅',
    color: '#4FC3F7',
    legacyTrueValue: 5,
    tiers: [
      { target: 4, reward: 60, featherReward: 0 },
      { target: 8, reward: 140, featherReward: 0 },
      { target: 14, reward: 260, featherReward: 1 },
      { target: 20, reward: 420, featherReward: 0 },
      { target: 25, reward: 650, featherReward: 1 },
    ],
  },
  {
    key: 'mineMaster',
    name: 'Mine Master',
    descTemplate: 'Complete {target} levels with 0 mines hit',
    icon: '⛏️',
    color: '#78909C',
    legacyTrueValue: 3,
    tiers: [
      { target: 3, reward: 80, featherReward: 0 },
      { target: 10, reward: 160, featherReward: 1 },
      { target: 25, reward: 320, featherReward: 0 },
      { target: 50, reward: 550, featherReward: 1 },
      { target: 100, reward: 950, featherReward: 2 },
    ],
  },
  {
    key: 'deepDigger',
    name: 'Deep Digger',
    descTemplate: 'Reach Endless Floor {target}',
    icon: '🪨',
    color: '#546E7A',
    legacyTrueValue: 10,
    tiers: [
      { target: 3, reward: 60, featherReward: 0 },
      { target: 7, reward: 140, featherReward: 0 },
      { target: 12, reward: 280, featherReward: 1 },
      { target: 20, reward: 480, featherReward: 1 },
      { target: 30, reward: 850, featherReward: 2 },
    ],
  },
  {
    key: 'speedyClucker',
    name: 'Speedy Clucker',
    descTemplate: 'Clear {target} levels in under 15s',
    icon: '⚡',
    color: '#FFEB3B',
    legacyTrueValue: 1,
    tiers: [
      { target: 1, reward: 60, featherReward: 0 },
      { target: 5, reward: 130, featherReward: 0 },
      { target: 15, reward: 240, featherReward: 0 },
      { target: 35, reward: 420, featherReward: 1 },
      { target: 75, reward: 700, featherReward: 1 },
    ],
  },
  {
    key: 'survivor',
    name: 'Survivor',
    descTemplate: 'Complete {target} Campaign levels total',
    icon: '🛡️',
    color: '#42A5F5',
    legacyTrueValue: 10,
    tiers: [
      { target: 5, reward: 60, featherReward: 0 },
      { target: 15, reward: 140, featherReward: 1 },
      { target: 40, reward: 280, featherReward: 0 },
      { target: 80, reward: 500, featherReward: 1 },
      { target: 150, reward: 850, featherReward: 1 },
    ],
  },
  {
    key: 'roadRunner',
    name: 'Road Runner',
    descTemplate: 'Hop across {target} safe tiles total',
    icon: '🏃',
    color: '#1E88E5',
    legacyTrueValue: 50,
    tiers: [
      { target: 50, reward: 50, featherReward: 0 },
      { target: 200, reward: 120, featherReward: 0 },
      { target: 600, reward: 240, featherReward: 1 },
      { target: 1500, reward: 420, featherReward: 0 },
      { target: 3500, reward: 750, featherReward: 1 },
    ],
  },
  {
    key: 'dailyDevotee',
    name: 'Daily Devotee',
    descTemplate: 'Win {target} Daily Challenges',
    icon: '📅',
    color: '#26C6DA',
    legacyTrueValue: 1,
    tiers: [
      { target: 1, reward: 75, featherReward: 0 },
      { target: 3, reward: 160, featherReward: 1 },
      { target: 6, reward: 320, featherReward: 1 },
      { target: 12, reward: 550, featherReward: 1 },
      { target: 20, reward: 950, featherReward: 2 },
    ],
  },
  {
    key: 'shopOpener',
    name: 'Master Collector',
    descTemplate: 'Own {target} Shop items or Hub upgrades',
    icon: '🛒',
    color: '#66BB6A',
    legacyTrueValue: 1,
    tiers: [
      { target: 1, reward: 50, featherReward: 0 },
      { target: 4, reward: 120, featherReward: 0 },
      { target: 10, reward: 250, featherReward: 0 },
      { target: 18, reward: 450, featherReward: 1 },
      { target: 30, reward: 800, featherReward: 1 },
    ],
  },
  {
    key: 'petLover',
    name: 'Pet Lover',
    descTemplate: 'Collect {target} unique pets',
    icon: '🐾',
    color: '#EF9A9A',
    legacyTrueValue: 2,
    tiers: [
      { target: 1, reward: 75, featherReward: 0 },
      { target: 2, reward: 160, featherReward: 0 },
      { target: 3, reward: 300, featherReward: 1 },
      { target: 4, reward: 520, featherReward: 1 },
      { target: 5, reward: 900, featherReward: 2 },
    ],
  },
  {
    key: 'fashionista',
    name: 'Fashionista',
    descTemplate: 'Own {target} Shop Skins or Tile styles',
    icon: '👗',
    color: '#CE93D8',
    legacyTrueValue: 2,
    tiers: [
      { target: 1, reward: 70, featherReward: 0 },
      { target: 2, reward: 150, featherReward: 0 },
      { target: 4, reward: 280, featherReward: 1 },
      { target: 6, reward: 480, featherReward: 0 },
      { target: 7, reward: 800, featherReward: 1 },
    ],
  },
  {
    key: 'trailBlazer',
    name: 'Trail Blazer',
    descTemplate: 'Own {target} Trail effects',
    icon: '✨',
    color: '#FFF176',
    legacyTrueValue: 2,
    tiers: [
      { target: 1, reward: 60, featherReward: 0 },
      { target: 2, reward: 140, featherReward: 0 },
      { target: 3, reward: 260, featherReward: 0 },
      { target: 4, reward: 440, featherReward: 1 },
      { target: 5, reward: 750, featherReward: 1 },
    ],
  },
  {
    key: 'comboKing',
    name: 'Combo King',
    descTemplate: 'Hit a 6+ speed combo {target} times',
    icon: '🔥',
    color: '#FF7043',
    legacyTrueValue: 10,
    tiers: [
      { target: 1, reward: 60, featherReward: 0 },
      { target: 4, reward: 130, featherReward: 0 },
      { target: 10, reward: 250, featherReward: 1 },
      { target: 20, reward: 420, featherReward: 0 },
      { target: 35, reward: 700, featherReward: 1 },
    ],
  },
  {
    key: 'fearless',
    name: 'Fearless',
    descTemplate: 'Activate Shield powerups {target} times',
    icon: '🦸',
    color: '#7E57C2',
    legacyTrueValue: 5,
    tiers: [
      { target: 1, reward: 60, featherReward: 0 },
      { target: 5, reward: 130, featherReward: 0 },
      { target: 12, reward: 240, featherReward: 0 },
      { target: 25, reward: 400, featherReward: 1 },
      { target: 45, reward: 680, featherReward: 1 },
    ],
  },
];

export function formatFeatDesc(feat, target) {
  return feat.descTemplate.replace('{target}', Number(target).toLocaleString());
}

export function getFeatUnlockedTier(feat, progress) {
  const val = Number(progress) || 0;
  let unlocked = 0;
  for (let i = 0; i < feat.tiers.length; i += 1) {
    if (val >= feat.tiers[i].target) unlocked += 1;
    else break;
  }
  return unlocked;
}

// Default achievements state for gameStore (all progress tracked numerically)
export const DEFAULT_ACHIEVEMENTS = {
  firstSteps:    0,
  earlyBird:     0,
  seedSnatcher:  0,
  bigHarvest:    0,
  mineMaster:    0,
  deepDigger:    0,
  speedyClucker: 0,
  survivor:      0,
  roadRunner:    0,
  dailyDevotee:  0,
  shopOpener:    0,
  petLover:      0,
  fashionista:   0,
  trailBlazer:   0,
  comboKing:     0,
  fearless:      0,
  _claimed:      {},
  _tierClaimed:  {},
};
