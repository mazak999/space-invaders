export const GAME_WIDTH = 960;
export const GAME_HEIGHT = 540;
export const HUD_HEIGHT = 48;
export const CONTROL_HEIGHT = 80;

export const PLAYER = {
  startX: 480,
  startY: 435,
  width: 42,
  height: 24,
  speed: 320,
  lives: 3,
  invulnerabilityMs: 1500,
} as const;

export const FORMATION = {
  columnSpacing: 48,
  rowSpacing: 30,
  startY: 85,
  speedIncrease: 0.75,
  descent: 16,
  dangerY: 410,
} as const;

export const SHIELD_LAYOUT = {
  count: 4,
  firstX: 192,
  spacing: 192,
  y: 365,
  width: 76,
  height: 36,
  hp: 100,
  damagePerHit: 25,
} as const;

export const PROJECTILE = {
  width: 4,
  height: 16,
  playerSpeed: 480,
  intervalMs: 250,
  maxPlayerShots: 20,
  maxEnemyShots: 20,
} as const;

export const FINAL_LEVEL = 10;
export const BOSS = {
  width: 160,
  height: 64,
  startY: 102,
  spreadAngle: Math.PI / 12,
  secondPhaseIntervalMultiplier: 0.75,
} as const;
export const LEVEL_CLEAR_DELAY_MS = 3000;
export const READY_DELAY_MS = 2000;
