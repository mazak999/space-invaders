import type { EnemyType } from '../types/gameTypes';

export function enemyScore(type: EnemyType, multiplier = 1): number {
  const values: Record<EnemyType, number> = {
    basic: 10,
    advanced: 20,
    armored: 40,
    boss: 500,
  };
  return Math.round(values[type] * multiplier);
}

export function levelClearBonus(
  level: number,
  survivingShields: number,
  multiplier = 1,
): number {
  return Math.round((100 * level + 25 * survivingShields) * multiplier);
}
