import type { DifficultyName } from '../types/gameTypes';

export interface DifficultyConfig {
  columns: number;
  rows: number;
  speed: number;
  fireInterval: number;
  projectileSpeed: number;
  scoreMultiplier: number;
  bossHp: number;
}

export const DIFFICULTIES: Record<DifficultyName, DifficultyConfig> = {
  easy: {
    columns: 6,
    rows: 2,
    speed: 60,
    fireInterval: 3.5,
    projectileSpeed: 150,
    scoreMultiplier: 1,
    bossHp: 30,
  },
  medium: {
    columns: 10,
    rows: 2,
    speed: 85,
    fireInterval: 2.5,
    projectileSpeed: 190,
    scoreMultiplier: 1.25,
    bossHp: 45,
  },
  hard: {
    columns: 10,
    rows: 3,
    speed: 115,
    fireInterval: 1.6,
    projectileSpeed: 240,
    scoreMultiplier: 1.5,
    bossHp: 60,
  },
};

export const DEFAULT_DIFFICULTY: DifficultyName = 'medium';
