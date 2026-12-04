export type DifficultyName = 'easy' | 'medium' | 'hard';
export type EnemyType = 'basic' | 'advanced' | 'armored' | 'boss';
export type ThemeName = 'classic' | 'brick';

export interface TouchInput {
  left: boolean;
  right: boolean;
  fire: boolean;
}
