import { FINAL_LEVEL } from '../config/gameConfig';

export function nextLevel(currentLevel: number): number | null {
  if (!Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel > FINAL_LEVEL) {
    throw new RangeError(`Unsupported level: ${currentLevel}`);
  }
  return currentLevel === FINAL_LEVEL ? null : currentLevel + 1;
}
