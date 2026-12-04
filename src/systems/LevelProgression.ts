import { CORE_LEVEL_COUNT } from '../config/gameConfig';

export function nextCoreLevel(currentLevel: number): number | null {
  if (!Number.isInteger(currentLevel) || currentLevel < 1 || currentLevel > CORE_LEVEL_COUNT) {
    throw new RangeError(`Unsupported core level: ${currentLevel}`);
  }
  return currentLevel === CORE_LEVEL_COUNT ? null : currentLevel + 1;
}
