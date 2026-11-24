import { describe, expect, it } from 'vitest';
import { enemyScore } from '../src/systems/Scoring';

describe('enemyScore', () => {
  it('returns the basic enemy prototype points', () => {
    expect(enemyScore('basic')).toBe(10);
  });

  it('defines the future enemy score values', () => {
    expect(enemyScore('advanced')).toBe(20);
    expect(enemyScore('armored')).toBe(40);
  });
});
