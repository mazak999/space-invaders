import { describe, expect, it } from 'vitest';
import { DIFFICULTIES } from '../src/config/difficultyConfig';
import { enemyTypeForPosition, getLevelConfig } from '../src/config/levelConfig';
import { ShieldState } from '../src/entities/ShieldState';
import { PlayerRunState } from '../src/entities/PlayerRunState';
import { enemyScore, levelClearBonus } from '../src/systems/Scoring';
import { nextLevel } from '../src/systems/LevelProgression';

describe('enemyScore', () => {
  it('applies difficulty multipliers and rounds enemy points', () => {
    expect(enemyScore('basic')).toBe(10);
    expect(enemyScore('advanced')).toBe(20);
    expect(enemyScore('armored')).toBe(40);
    expect(enemyScore('basic', DIFFICULTIES.medium.scoreMultiplier)).toBe(13);
    expect(enemyScore('armored', DIFFICULTIES.hard.scoreMultiplier)).toBe(60);
  });

  it('awards level-clear points based on the level and surviving shields', () => {
    expect(levelClearBonus(2, 3, 1.25)).toBe(344);
  });
});

describe('difficulty and level setup', () => {
  it('uses the PRD balancing values', () => {
    expect(DIFFICULTIES.easy.columns).toBe(6);
    expect(DIFFICULTIES.medium.speed).toBe(85);
    expect(DIFFICULTIES.hard.rows).toBe(3);
    expect(getLevelConfig(8).formation).toBe('topArmoredNextAdvanced');
    expect(getLevelConfig(9).fireIntervalMultiplier).toBe(0.55);
  });

  it('uses the enemy mix for advanced and hard-mode armored enemies', () => {
    expect(enemyTypeForPosition(4, 0, 0, 'medium')).toBe('advanced');
    expect(enemyTypeForPosition(4, 0, 0, 'hard')).toBe('armored');
    expect(enemyTypeForPosition(8, 1, 0, 'easy')).toBe('advanced');
  });

  it('advances from the nine waves to the final boss and stops after level ten', () => {
    expect(nextLevel(1)).toBe(2);
    expect(nextLevel(8)).toBe(9);
    expect(nextLevel(9)).toBe(10);
    expect(nextLevel(10)).toBeNull();
    expect(enemyScore('boss', 1.5)).toBe(750);
  });
});

describe('shield damage', () => {
  it('loses one damage stage per hit and is destroyed on hit four', () => {
    const shield = new ShieldState();
    expect(shield.damageStage).toBe(0);
    expect(shield.takeHit(25)).toBe(false);
    expect(shield.damageStage).toBe(1);
    shield.takeHit(25);
    expect(shield.damageStage).toBe(2);
    shield.takeHit(25);
    expect(shield.damageStage).toBe(3);
    expect(shield.takeHit(25)).toBe(true);
    expect(shield.hp).toBe(0);
  });
});

describe('player lives and invulnerability', () => {
  it('starts with three lives and blocks damage for 1.5 seconds after a hit', () => {
    const player = new PlayerRunState();
    expect(player.lives).toBe(3);
    expect(player.takeHit(100, 1500)).toBe(true);
    expect(player.lives).toBe(2);
    expect(player.takeHit(500, 1500)).toBe(false);
    expect(player.isInvulnerable(1599)).toBe(true);
    expect(player.isInvulnerable(1600)).toBe(false);
  });

  it('allows the final hit to reach game over without granting extra lives', () => {
    const player = new PlayerRunState();
    player.takeHit(0, 1500);
    player.takeHit(1500, 1500);
    player.takeHit(3000, 1500);
    expect(player.lives).toBe(0);
    expect(player.takeHit(5000, 1500)).toBe(false);
  });
});
