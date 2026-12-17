import heroSheet from './sheet_hero.webp';
import skinsSheet from './sheet_skins.webp';
import petsSheet from './sheet_pets.webp';
import eggsSheet from './sheet_eggs.webp';
import buildingsSheet from './sheet_buildings.webp';
import tilesSheet from './sheet_tiles.webp';
import itemsSheet from './sheet_items.webp';

export const SPRITE_SHEETS = {
  hero: {
    src: heroSheet,
    cols: 4,
    rows: 1,
    frames: {
      idle: [0, 0],
      hop: [1, 0],
      celebrate: [2, 0],
      dizzy: [3, 0],
    },
  },
  skins: {
    src: skinsSheet,
    cols: 4,
    rows: 1,
    frames: {
      space: [0, 0],
      ninja: [1, 0],
      royal: [2, 0],
      ghost: [3, 0],
    },
  },
  pets: {
    src: petsSheet,
    cols: 5,
    rows: 1,
    frames: {
      chick_yellow: [0, 0],
      chick_blue: [1, 0],
      chick_ninja: [2, 0],
      sparky: [3, 0],
      bunn_bunn: [4, 0],
    },
  },
  eggs: {
    src: eggsSheet,
    cols: 3,
    rows: 1,
    frames: {
      brown_egg: [0, 0],
      blue_egg: [1, 0],
      golden_egg: [2, 0],
    },
  },
  buildings: {
    src: buildingsSheet,
    cols: 3,
    rows: 1,
    frames: {
      silo: [0, 0],
      nest: [1, 0],
      playground: [2, 0],
    },
  },
  tiles: {
    src: tilesSheet,
    cols: 2,
    rows: 1,
    frames: {
      stone: [0, 0],
      meadow: [1, 0],
    },
  },
  items: {
    src: itemsSheet,
    cols: 4,
    rows: 3,
    frames: {
      tnt: [0, 0],
      bomb: [1, 0],
      seed: [2, 0],
      flag: [3, 0],
      golden_seed: [0, 1],
      shield: [1, 1],
      slowmo: [2, 1],
      reveal: [3, 1],
      magnet: [0, 2],
      doublescore: [1, 2],
      feather: [2, 2],
    },
  },
};
