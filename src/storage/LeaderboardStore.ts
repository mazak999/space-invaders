import type { DifficultyName } from '../types/gameTypes';

export const LEADERBOARD_SIZE = 10;
export const MAX_NAME_LENGTH = 24;
const STORAGE_KEY = 'space-invaders-leaderboard-v1';

interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LeaderboardEntry {
  name: string;
  score: number;
}

function browserStorage(): StoragePort | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function validScore(score: unknown): score is number {
  return typeof score === 'number' && Number.isSafeInteger(score) && score > 0;
}

function validEntry(entry: unknown): entry is LeaderboardEntry {
  if (typeof entry !== 'object' || entry === null) return false;
  const { name, score } = entry as Partial<LeaderboardEntry>;
  return typeof name === 'string' && name.trim().length > 0 &&
    name.length <= MAX_NAME_LENGTH && validScore(score);
}

export class LeaderboardStore {
  private readonly fallback = new Map<DifficultyName, LeaderboardEntry[]>();

  constructor(private readonly storage: StoragePort | null = browserStorage()) {}

  list(difficulty: DifficultyName): LeaderboardEntry[] {
    const fallback = this.fallback.get(difficulty) ?? [];
    const key = STORAGE_KEY + ':' + difficulty;
    try {
      const raw = this.storage?.getItem(key);
      if (raw === null || raw === undefined || this.fallback.has(difficulty)) return fallback.slice();
      const entries: unknown = JSON.parse(raw);
      if (!Array.isArray(entries)) return fallback.slice();
      return entries.filter(validEntry).sort((a, b) => b.score - a.score)
        .slice(0, LEADERBOARD_SIZE);
    } catch {
      return fallback.slice();
    }
  }

  qualifies(difficulty: DifficultyName, score: number): boolean {
    return validScore(score) && this.rank(this.list(difficulty), score) < LEADERBOARD_SIZE;
  }

  submit(difficulty: DifficultyName, name: string, score: number): boolean {
    const entry = { name: name.trim(), score };
    if (!validEntry(entry)) return false;

    const entries = this.list(difficulty);
    const index = this.rank(entries, score);
    if (index >= LEADERBOARD_SIZE) return false;

    entries.splice(index, 0, entry);
    const top = entries.slice(0, LEADERBOARD_SIZE);
    try {
      if (!this.storage) {
        this.fallback.set(difficulty, top);
      } else {
        this.storage.setItem(STORAGE_KEY + ':' + difficulty, JSON.stringify(top));
        this.fallback.delete(difficulty);
      }
    } catch {
      this.fallback.set(difficulty, top);
    }
    return true;
  }

  private rank(entries: LeaderboardEntry[], score: number): number {
    const index = entries.findIndex((entry) => entry.score < score);
    return index === -1 ? entries.length : index;
  }
}
