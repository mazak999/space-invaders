export type DifficultyName = 'easy' | 'medium' | 'hard';
export type EnemyType = 'basic' | 'advanced' | 'armored';
export type ThemeName = 'classic' | 'brick';

export interface TouchInput {
  left: boolean;
  right: boolean;
  fire: boolean;
}
