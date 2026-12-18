export const BIOMES = [
  {
    id: 'classic',
    name: 'Green Meadows',
    color: '#1b5e20',
    hazard: 'none',
    tileStyle: 'classic',
    description: 'A peaceful place to start your journey.'
  },
  {
    id: 'tundra',
    name: 'Glacial Tundra',
    color: '#0D47A1',
    hazard: 'slip',
    tileStyle: 'ice',
    description: 'Slippery ice tiles might slide you further!'
  },
  {
    id: 'forge',
    name: 'Volcanic Forge',
    color: '#B71C1C',
    hazard: 'fire',
    tileStyle: 'lava',
    description: 'Watch out for periodic heat waves!'
  },
  {
    id: 'swamp',
    name: 'Midnight Swamp',
    color: '#4a148c',
    hazard: 'fog',
    tileStyle: 'jungle',
    description: 'Thick fog hides everything. Use light orbs!'
  },
  {
    id: 'plains',
    name: 'Windswept Plains',
    color: '#e65100',
    hazard: 'wind',
    tileStyle: 'classic',
    description: 'Strong gusts can push you and hide safe tiles.'
  }
];

export function getCampaignBiome(level) {
  const lvl = Math.max(1, Math.floor(Number(level) || 1));
  if (lvl <= 3) return BIOMES[0]; // Meadows warmup
  const rotation = [BIOMES[4], BIOMES[1], BIOMES[2], BIOMES[3], BIOMES[0]];
  const band = Math.floor((lvl - 4) / 3) % rotation.length;
  return rotation[band] || BIOMES[0];
}
