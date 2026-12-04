export class ShieldState {
  hp: number;

  constructor(readonly maxHp = 100) {
    this.hp = maxHp;
  }

  get damageStage(): number {
    return Math.min(4, Math.floor((this.maxHp - this.hp) / (this.maxHp / 4)));
  }

  takeHit(damage: number): boolean {
    this.hp = Math.max(0, this.hp - damage);
    return this.hp === 0;
  }
}
