import type { DifficultyName } from '../types/gameTypes';

interface StoragePort {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

interface StoredScores {
  version: 1;
  highScores: Record<DifficultyName, number>;
}

const STORAGE_KEY = 'space-invaders-scores-v1';
function emptyScores(): StoredScores {
  return {
    version: 1,
    highScores: { easy: 0, medium: 0, hard: 0 },
  };
}

function browserStorage(): StoragePort | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

export class HighScoreStore {
  constructor(private readonly storage: StoragePort | null = browserStorage()) {}

  get(difficulty: DifficultyName): number {
    return this.read().highScores[difficulty];
  }

  saveIfHigher(difficulty: DifficultyName, score: number): number {
    const scores = this.read();
    const previous = scores.highScores[difficulty];
    if (!Number.isFinite(score) || score <= previous) return previous;

    scores.highScores[difficulty] = Math.floor(score);
    try {
      this.storage?.setItem(STORAGE_KEY, JSON.stringify(scores));
    } catch {
      return previous;
    }
    return scores.highScores[difficulty];
  }

  private read(): StoredScores {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (!raw) return emptyScores();
      const value: unknown = JSON.parse(raw);
      if (!this.isStoredScores(value)) return emptyScores();
      return value;
    } catch {
      return emptyScores();
    }
  }

  private isStoredScores(value: unknown): value is StoredScores {
    if (typeof value !== 'object' || value === null) return false;
    const candidate = value as Partial<StoredScores>;
    if (candidate.version !== 1 || typeof candidate.highScores !== 'object' || candidate.highScores === null) {
      return false;
    }
    const scores = candidate.highScores as Record<string, unknown>;
    return ['easy', 'medium', 'hard'].every(
      (key) => typeof scores[key] === 'number' && Number.isFinite(scores[key]) && scores[key] >= 0,
    );
  }
}
