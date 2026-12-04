import type { ThemeName } from '../types/gameTypes';

export interface ThemeAssets {
  background: number;
  panel: number;
  player: number;
  basicEnemy: number;
  advancedEnemy: number;
  armoredEnemy: number;
  shieldStages: readonly [number, number, number, number];
  playerProjectile: number;
  enemyProjectile: number;
  boss: number;
  explosion: number;
  star: number;
}

export const THEME_ASSETS: Record<ThemeName, ThemeAssets> = {
  classic: {
    background: 0x050816,
    panel: 0x090d20,
    player: 0x55d6be,
    basicEnemy: 0xffd166,
    advancedEnemy: 0xff6b9d,
    armoredEnemy: 0xc084fc,
    shieldStages: [0x55d6be, 0xa3e635, 0xffd166, 0xff6b6b],
    playerProjectile: 0x73fbd3,
    enemyProjectile: 0xff7b72,
    boss: 0xef476f,
    explosion: 0xffd166,
    star: 0xdde8ff,
  },
  brick: {
    background: 0x111827,
    panel: 0x1f2937,
    player: 0x38bdf8,
    basicEnemy: 0xf97316,
    advancedEnemy: 0xef4444,
    armoredEnemy: 0xa855f7,
    shieldStages: [0x22c55e, 0x84cc16, 0xf59e0b, 0xef4444],
    playerProjectile: 0xfde047,
    enemyProjectile: 0xfb7185,
    boss: 0xdc2626,
    explosion: 0xfbbf24,
    star: 0xe2e8f0,
  },
};
