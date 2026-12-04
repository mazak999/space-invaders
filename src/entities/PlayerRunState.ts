export class PlayerRunState {
  lives: number;
  private invulnerableUntil = 0;

  constructor(readonly startingLives = 3) {
    this.lives = startingLives;
  }

  isInvulnerable(now: number): boolean {
    return now < this.invulnerableUntil;
  }

  takeHit(now: number, invulnerabilityMs: number): boolean {
    if (this.lives === 0 || this.isInvulnerable(now)) return false;
    this.lives -= 1;
    this.invulnerableUntil = now + invulnerabilityMs;
    return true;
  }
}
