import { describe, expect, it } from 'vitest';
import { HighScoreStore } from '../src/storage/HighScoreStore';

class MemoryStorage {
  private readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  corrupt(value: string): void {
    this.values.set('space-invaders-scores-v1', value);
  }
}

describe('HighScoreStore', () => {
  it('stores separate high scores for each difficulty', () => {
    const storage = new MemoryStorage();
    const scores = new HighScoreStore(storage);
    expect(scores.saveIfHigher('easy', 100)).toBe(100);
    expect(scores.saveIfHigher('hard', 250)).toBe(250);

    const reloaded = new HighScoreStore(storage);
    expect(reloaded.get('easy')).toBe(100);
    expect(reloaded.get('medium')).toBe(0);
    expect(reloaded.get('hard')).toBe(250);
    expect(reloaded.saveIfHigher('hard', 200)).toBe(250);
  });

  it('uses safe defaults when stored data is corrupt or storage is unavailable', () => {
    const storage = new MemoryStorage();
    storage.corrupt('{not json');
    expect(new HighScoreStore(storage).get('medium')).toBe(0);

    const unavailableStorage = {
      getItem: (): string | null => {
        throw new Error('Storage disabled');
      },
      setItem: (): void => {
        throw new Error('Storage disabled');
      },
    };
    const fallback = new HighScoreStore(unavailableStorage);
    expect(fallback.get('easy')).toBe(0);
    expect(fallback.saveIfHigher('easy', 100)).toBe(0);
  });
});
