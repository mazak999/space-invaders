export type EnemyType = 'basic' | 'advanced' | 'armored';

export function enemyScore(type: EnemyType): number {
  const values: Record<EnemyType, number> = {
    basic: 10,
    advanced: 20,
    armored: 40,
  };
  return values[type];
}
