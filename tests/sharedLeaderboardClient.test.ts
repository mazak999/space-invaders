import { afterEach, describe, expect, it, vi } from 'vitest';
import { SharedLeaderboard } from '../src/storage/SharedLeaderboard';

const leaderboard = new SharedLeaderboard('https://example.test/functions/v1/leaderboard');
const signal = new AbortController().signal;

afterEach(() => vi.unstubAllGlobals());

describe('shared leaderboard client', () => {
  it('reads the selected difficulty and sends one stable submission ID on retry', async () => {
    const fetch = vi.fn()
      .mockResolvedValueOnce(Response.json([{ name: 'Ada', score: 100 }]))
      .mockResolvedValueOnce(Response.json({}, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ saved: true }));
    vi.stubGlobal('fetch', fetch);
    expect(await leaderboard.list('easy', signal)).toEqual([{ name: 'Ada', score: 100 }]);
    const entry = { id: crypto.randomUUID(), name: 'Grace', score: 200 };
    await expect(leaderboard.submit('hard', entry, signal)).rejects.toThrow('Please try again');
    await expect(leaderboard.submit('hard', entry, signal)).resolves.toBe(true);
    expect(fetch.mock.calls.map(([url]) => url.searchParams.get('difficulty'))).toEqual(['easy', 'hard', 'hard']);
    expect(fetch.mock.calls[1][1].body).toBe(fetch.mock.calls[2][1].body);
  });
});
