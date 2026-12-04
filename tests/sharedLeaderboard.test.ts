import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import migration from '../supabase/migrations/20261204000100_create_leaderboard.sql?raw';

describe('shared leaderboard PostgreSQL migration', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = new PGlite();
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create table auth.users (id uuid primary key);
    `);
    await db.exec(migration);
  });

  afterAll(async () => { await db?.close(); });

  async function submit(
    score: number, name: string, difficulty: string, id = crypto.randomUUID(), submitter = 'a'.repeat(64),
  ): Promise<string> {
    const result = await db.query<{ outcome: string }>(
      'select public.submit_leaderboard_score($1, $2, $3, $4, $5) as outcome',
      [id, difficulty, name, score, submitter],
    );
    return result.rows[0].outcome;
  }

  it('keeps difficulty rankings separate, preserves ties, and rejects a score at the cutoff', async () => {
    for (let score = 1; score <= 10; score++) {
      expect(await submit(score, 'Player ' + score, 'easy')).toBe('saved');
    }
    expect(await submit(1, 'Late tie', 'easy')).toBe('below_cutoff');
    expect(await submit(10, 'Top tie', 'easy')).toBe('saved');
    expect(await submit(5, 'Medium player', 'medium', undefined, 'b'.repeat(64))).toBe('saved');

    const ranks = await db.query<{ name: string; score: number }>(
      "select name, score from public.leaderboard_scores where difficulty = 'easy' order by score desc, sequence asc limit 10",
    );
    expect(ranks.rows).toHaveLength(10);
    expect(ranks.rows.slice(0, 2).map(({ name }) => name)).toEqual(['Player 10', 'Top tie']);
    expect(ranks.rows[9].score).toBe(2);
  });

  it('saves retries once, rejects changed submissions, and rate-limits repeated writes', async () => {
    const id = crypto.randomUUID();
    const submitter = 'c'.repeat(64);
    expect(await submit(45, 'Player', 'hard', id, submitter)).toBe('saved');
    expect(await submit(45, 'Player', 'hard', id, submitter)).toBe('saved');
    expect(await submit(46, 'Player', 'hard', id, submitter)).toBe('conflict');
    for (let index = 0; index < 9; index++) {
      expect(await submit(45, 'Player', 'hard', id, submitter)).toBe('saved');
    }
    expect(await submit(45, 'Player', 'hard', id, submitter)).toBe('rate_limited');
    const result = await db.query('select sequence from public.leaderboard_scores where submission_id = $1', [id]);
    expect(result.rows).toHaveLength(1);
  });

  it('denies direct browser access and rejects invalid SQL submissions', async () => {
    const result = await db.query<{ read: boolean; write: boolean; submit: boolean }>(`
      select has_table_privilege('anon', 'public.leaderboard_scores', 'select') as read,
        has_table_privilege('authenticated', 'public.leaderboard_scores', 'insert') as write,
        has_function_privilege('anon', 'public.submit_leaderboard_score(uuid,text,text,integer,text)', 'execute') as submit
    `);
    expect(result.rows).toEqual([{ read: false, write: false, submit: false }]);
    await expect(submit(0, 'Player', 'easy')).rejects.toThrow('Invalid score submission');
  });
});
