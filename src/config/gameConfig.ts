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
} as const;

export const FORMATION = {
  columns: 6,
  rows: 2,
  columnSpacing: 48,
  rowSpacing: 30,
  startY: 85,
  baseSpeed: 60,
  speedIncrease: 0.75,
  descent: 16,
  dangerY: 410,
} as const;

export const PROJECTILE = {
  width: 4,
  height: 16,
  speed: 480,
  intervalMs: 250,
} as const;
