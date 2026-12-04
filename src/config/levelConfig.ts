import type { DifficultyName, EnemyType } from '../types/gameTypes';

export type EnemyFormationType =
  | 'basic'
  | 'topAdvanced'
  | 'staggeredTopAdvanced'
  | 'topTwoAdvanced'
  | 'topArmoredNextAdvanced'
  | 'topTwoArmored'
  | 'boss';

export interface LevelConfig {
  extraRows: number;
  speedMultiplier: number;
  fireIntervalMultiplier: number;
  formation: EnemyFormationType;
}

const LEVELS: Record<number, LevelConfig> = {
  1: { extraRows: 0, speedMultiplier: 1, fireIntervalMultiplier: 1, formation: 'basic' },
  2: { extraRows: 1, speedMultiplier: 1.05, fireIntervalMultiplier: 0.95, formation: 'basic' },
  3: { extraRows: 1, speedMultiplier: 1.15, fireIntervalMultiplier: 0.9, formation: 'basic' },
  4: { extraRows: 1, speedMultiplier: 1.2, fireIntervalMultiplier: 0.8, formation: 'topAdvanced' },
  5: { extraRows: 1, speedMultiplier: 1.25, fireIntervalMultiplier: 0.75, formation: 'staggeredTopAdvanced' },
  6: { extraRows: 2, speedMultiplier: 1.3, fireIntervalMultiplier: 0.7, formation: 'topAdvanced' },
  7: { extraRows: 2, speedMultiplier: 1.4, fireIntervalMultiplier: 0.65, formation: 'topTwoAdvanced' },
  8: { extraRows: 2, speedMultiplier: 1.45, fireIntervalMultiplier: 0.6, formation: 'topArmoredNextAdvanced' },
  9: { extraRows: 2, speedMultiplier: 1.55, fireIntervalMultiplier: 0.55, formation: 'topTwoArmored' },
  10: { extraRows: 0, speedMultiplier: 1, fireIntervalMultiplier: 1, formation: 'boss' },
};

export function getLevelConfig(level: number): LevelConfig {
  const config = LEVELS[level];
  if (!config) {
    throw new RangeError(`Unsupported level: ${level}`);
  }
  return config;
}

export function enemyTypeForPosition(
  level: number,
  row: number,
  column: number,
  difficulty: DifficultyName,
): EnemyType {
  if (difficulty === 'hard' && level >= 4 && row === 0 && column % 2 === 0) {
    return 'armored';
  }

  switch (getLevelConfig(level).formation) {
    case 'topAdvanced':
    case 'staggeredTopAdvanced':
      return row === 0 ? 'advanced' : 'basic';
    case 'topTwoAdvanced':
      return row < 2 ? 'advanced' : 'basic';
    case 'topArmoredNextAdvanced':
      return row === 0 ? 'armored' : row === 1 ? 'advanced' : 'basic';
    case 'topTwoArmored':
      return row < 2 ? 'armored' : 'basic';
    case 'basic':
    case 'boss':
      return 'basic';
  }
}
