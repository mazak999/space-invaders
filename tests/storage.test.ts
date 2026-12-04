import { LeaderboardStore } from '../src/storage/LeaderboardStore';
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

describe('LeaderboardStore', () => {
  it('ranks a maximum of ten entries with stable ties and separate difficulty lists', () => {
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => { data.set(key, value); },
    };
    const store = new LeaderboardStore(storage);
    for (let score = 1; score <= 10; score++) {
      expect(store.submit('easy', 'Player ' + score, score)).toBe(true);
    }
    expect(store.submit('easy', 'Too late', 1)).toBe(false);
    expect(store.qualifies('easy', 1)).toBe(false);
    expect(store.submit('easy', '  Challenger  ', 10)).toBe(true);
    const reloaded = new LeaderboardStore(storage);
    expect(reloaded.list('easy')).toHaveLength(10);
    expect(reloaded.list('easy').slice(0, 2)).toEqual([
      { name: 'Player 10', score: 10 },
      { name: 'Challenger', score: 10 },
    ]);
    expect(reloaded.list('easy').at(-1)?.score).toBe(2);
    expect(reloaded.list('medium')).toEqual([]);
  });

  it('rejects invalid entries and preserves scores in memory when a write fails', () => {
    const store = new LeaderboardStore({
      getItem: () => '[{"name":"Existing","score":25},{"name":"","score":-1}]',
      setItem: () => { throw new Error('Unavailable'); },
    });
    expect(store.submit('hard', '  ', 100)).toBe(false);
    expect(store.submit('hard', 'A'.repeat(25), 100)).toBe(false);
    expect(store.submit('hard', 'Player', Infinity)).toBe(false);
    expect(store.submit('hard', 'Player', 0)).toBe(false);
    expect(store.submit('hard', 'New', 50)).toBe(true);
    expect(store.list('hard')).toEqual([
      { name: 'New', score: 50 },
      { name: 'Existing', score: 25 },
    ]);
  });
});
