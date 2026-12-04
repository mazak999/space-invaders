import type { LeaderboardEntry } from './LeaderboardStore';
import type { DifficultyName } from '../types/gameTypes';

export class SharedLeaderboard {
  constructor(private readonly endpoint: string) {}

  async list(difficulty: DifficultyName, signal: AbortSignal): Promise<LeaderboardEntry[]> {
    const response = await this.request(difficulty, { signal });
    return response.json();
  }

  async submit(
    difficulty: DifficultyName,
    entry: LeaderboardEntry & { id: string },
    signal: AbortSignal,
  ): Promise<boolean> {
    const response = await this.request(difficulty, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entry),
      signal,
    });
    const result: { saved: boolean } = await response.json();
    return result.saved;
  }

  private async request(difficulty: DifficultyName, options: RequestInit): Promise<Response> {
    const url = new URL(this.endpoint);
    url.searchParams.set('difficulty', difficulty);
    const signal = AbortSignal.any([options.signal!, AbortSignal.timeout(8000)]);
    const response = await fetch(url, { ...options, signal });
    if (!response.ok) {
      throw new Error(response.status === 429
        ? 'Too many submissions. Try again shortly.'
        : 'Shared scores are unavailable. Please try again.');
    }
    return response;
  }
}
