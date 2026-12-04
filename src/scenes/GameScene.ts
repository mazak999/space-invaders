import Phaser from 'phaser';
import { TouchControls } from '../controls/TouchControls';
import { DIFFICULTIES, DEFAULT_DIFFICULTY } from '../config/difficultyConfig';
import {
  BOSS,
  FINAL_LEVEL,
  GAME_WIDTH,
  FORMATION,
  LEVEL_CLEAR_DELAY_MS,
  PLAYER,
  PROJECTILE,
  READY_DELAY_MS,
  SHIELD_LAYOUT,
} from '../config/gameConfig';
import { enemyTypeForPosition, getLevelConfig } from '../config/levelConfig';
import { PlayerRunState } from '../entities/PlayerRunState';
import { ShieldState } from '../entities/ShieldState';
import { nextLevel } from '../systems/LevelProgression';
import { enemyScore, levelClearBonus } from '../systems/Scoring';
import { THEME_ASSETS } from '../systems/ThemeAssets';
import { showLeaderboard } from '../ui/LeaderboardDialog';
import { HighScoreStore } from '../storage/HighScoreStore';
import type { DifficultyName, EnemyType, ThemeName } from '../types/gameTypes';

type GamePhase =
  | 'ready'
  | 'playing'
  | 'levelComplete'
  | 'paused'
  | 'gameOver'
  | 'campaignComplete';

interface GameSceneData {
  difficulty?: DifficultyName;
}

interface EnemyData {
  type: EnemyType;
  column: number;
  row: number;
  hitPoints: number;
}

interface OverlayButton {
  label: string;
  x: number;
  callback: () => void;
}

const ENEMY_SIZE = { width: 34, height: 22 } as const;
const ENEMY_SHOT_INTERVAL_MIN_SECONDS = 0.7;
const READY_TEXT_DEPTH = 20;

export class GameScene extends Phaser.Scene {
  private readonly themeName: ThemeName = 'classic';
  private readonly highScoreStore = new HighScoreStore();
  private runState = new PlayerRunState(PLAYER.lives);
  private readonly overlayObjects: Phaser.GameObjects.GameObject[] = [];

  private player!: Phaser.Physics.Arcade.Sprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private playerShots!: Phaser.Physics.Arcade.Group;
  private enemyShots!: Phaser.Physics.Arcade.Group;
  private shields!: Phaser.Physics.Arcade.StaticGroup;
  private touchControls!: TouchControls;
  private leftKey?: Phaser.Input.Keyboard.Key;
  private rightKey?: Phaser.Input.Keyboard.Key;
  private fireKey?: Phaser.Input.Keyboard.Key;
  private scoreText!: Phaser.GameObjects.Text;
  private highScoreText!: Phaser.GameObjects.Text;
  private levelText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private boss?: Phaser.GameObjects.Rectangle;
  private bossHealth?: Phaser.GameObjects.Graphics;
  private bossAimsNext = false;
  private readyText?: Phaser.GameObjects.Text;

  private difficultyName = DEFAULT_DIFFICULTY;
  private phase: GamePhase = 'ready';
  private phaseBeforePause: Exclude<GamePhase, 'paused'> = 'playing';
  private score = 0;
  private level = 1;
  private initialEnemyCount = 0;
  private enemyDirection = 1;
  private nextPlayerShotAt = 0;
  private nextEnemyShotAt = 0;
  private phaseCountdownMs = 0;
  private lastCountdownSecond = -1;
  private pendingLevelBonus = 0;
  private readonly onBackground = (): void => {
    if (document.visibilityState === 'hidden') this.pauseGame();
  };
  private readonly onOrientationChange = (): void => {
    if (window.matchMedia('(orientation: portrait)').matches) this.pauseGame();
  };

  constructor() {
    super('Game');
  }

  init(data: GameSceneData): void {
    this.difficultyName = this.isDifficulty(data?.difficulty)
      ? data.difficulty
      : DEFAULT_DIFFICULTY;
  }

  create(): void {
    this.boss = undefined;
    this.bossHealth = undefined;
    this.score = 0;
    this.level = 1;
    this.runState = new PlayerRunState(PLAYER.lives);
    this.phase = 'ready';
    this.enemyDirection = 1;
    this.nextPlayerShotAt = 0;
    this.nextEnemyShotAt = 0;
    this.cameras.main.setBackgroundColor(this.theme.background);
    this.drawStarfield();

    this.add
      .rectangle(480, 500, 960, 80, this.theme.panel)
      .setDepth(5);

    this.createPlayerTexture();
    this.player = this.physics.add
      .sprite(PLAYER.startX, PLAYER.startY, `player-${this.themeName}`)
      .setSize(PLAYER.width, PLAYER.height)
      .setDepth(10);
    this.player.setCollideWorldBounds(false);

    this.enemies = this.physics.add.group({ allowGravity: false });
    this.playerShots = this.physics.add.group({
      allowGravity: false,
      maxSize: PROJECTILE.maxPlayerShots,
    });
    this.enemyShots = this.physics.add.group({
      allowGravity: false,
      maxSize: PROJECTILE.maxEnemyShots,
    });
    this.shields = this.physics.add.staticGroup();

    this.createHud();
    this.registerCollisions();
    this.touchControls = new TouchControls(this);
    this.leftKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.rightKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.fireKey = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.addButton(900, 24, 92, 40, 'PAUSE', () => this.pauseGame());
    this.startLevel(1);

    window.addEventListener('blur', this.onBackground);
    document.addEventListener('visibilitychange', this.onBackground);
    window.addEventListener('orientationchange', this.onOrientationChange);
    this.scale.on(Phaser.Scale.Events.ORIENTATION_CHANGE, this.onOrientationChange);
    if (window.matchMedia('(orientation: portrait)').matches) this.pauseGame();
  }

  update(time: number, delta: number): void {
    if (this.phase === 'paused' || this.phase === 'gameOver' || this.phase === 'campaignComplete') {
      return;
    }

    if (this.phase === 'ready') {
      this.updateReadyCountdown(delta);
      return;
    }
    if (this.phase === 'levelComplete') {
      this.updateLevelCountdown(delta);
      return;
    }

    // Arcade Physics runs all overlaps before the scene update. Resolve a
    // clear here so an incoming hit can still cost the last life in that step.
    if (this.enemies.countActive(true) === 0) {
      this.finishLevel();
      return;
    }

    this.updatePlayer(delta);
    this.updatePlayerFiring(time);
    this.updateEnemyFiring(time);
    if (this.boss) this.updateBoss(delta);
    else this.updateFormation(delta);
    this.updateInvulnerability(time);
    this.removeOffscreenProjectiles();
  }

  shutdown(): void {
    window.removeEventListener('blur', this.onBackground);
    document.removeEventListener('visibilitychange', this.onBackground);
    window.removeEventListener('orientationchange', this.onOrientationChange);
    this.scale.off(Phaser.Scale.Events.ORIENTATION_CHANGE, this.onOrientationChange);
    this.touchControls?.destroy();
    this.clearOverlay();
  }

  private get theme() {
    return THEME_ASSETS[this.themeName];
  }

  private get difficulty() {
    return DIFFICULTIES[this.difficultyName];
  }

  private isDifficulty(value: unknown): value is DifficultyName {
    return value === 'easy' || value === 'medium' || value === 'hard';
  }

  private drawStarfield(): void {
    const stars = this.add.graphics();
    stars.fillStyle(this.theme.star);
    for (let index = 0; index < 90; index += 1) {
      const x = Phaser.Math.Between(2, 958);
      const y = Phaser.Math.Between(50, 458);
      const size = index % 12 === 0 ? 2 : 1;
      stars.fillRect(x, y, size, size);
    }
  }

  private createPlayerTexture(): void {
    const key = `player-${this.themeName}`;
    if (this.textures.exists(key)) return;
    const graphics = this.make.graphics({ x: 0, y: 0 });
    graphics.fillStyle(this.theme.player);
    graphics.fillTriangle(21, 1, 0, 23, 42, 23);
    graphics.fillStyle(0xd8fff8);
    graphics.fillRect(19, 0, 4, 8);
    graphics.generateTexture(key, PLAYER.width, PLAYER.height);
    graphics.destroy();
  }

  private createHud(): void {
    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'Arial',
      fontSize: '18px',
      color: '#ffffff',
    };
    this.scoreText = this.add.text(16, 15, '', textStyle).setDepth(10);
    this.highScoreText = this.add.text(240, 15, '', textStyle).setDepth(10);
    this.levelText = this.add.text(520, 15, '', textStyle).setDepth(10);
    this.livesText = this.add.text(690, 15, '', textStyle).setDepth(10);
    this.refreshHud();
  }

  private refreshHud(): void {
    this.scoreText.setText(`SCORE ${this.score}`);
    this.highScoreText.setText(`HIGH ${this.highScoreStore.get(this.difficultyName)}`);
    this.levelText.setText(this.level === FINAL_LEVEL ? 'LEVEL 10 · BOSS' : `LEVEL ${this.level}`);
    this.livesText.setText(`LIVES ${'♥ '.repeat(this.runState.lives).trim()}`);
  }

  private registerCollisions(): void {
    this.physics.add.overlap(
      this.playerShots,
      this.shields,
      (shotObject, shieldObject) => this.handleShieldHit(shotObject, shieldObject),
    );
    this.physics.add.overlap(
      this.playerShots,
      this.enemies,
      (shotObject, enemyObject) => this.handlePlayerShotHit(shotObject, enemyObject),
    );
    this.physics.add.overlap(
      this.enemyShots,
      this.shields,
      (shotObject, shieldObject) => this.handleShieldHit(shotObject, shieldObject),
    );
    this.physics.add.overlap(
      this.player,
      this.enemyShots,
      (_player, shotObject) => this.handlePlayerHit(shotObject),
    );
  }

  private startLevel(level: number): void {
    this.clearGroup(this.enemies);
    this.clearGroup(this.playerShots);
    this.clearGroup(this.enemyShots);
    this.clearGroup(this.shields);

    this.level = level;
    this.enemyDirection = 1;
    this.player.setPosition(PLAYER.startX, PLAYER.startY).setAlpha(1).setVisible(true);
    this.createShields();
    if (level === FINAL_LEVEL) this.createBoss();
    else this.createFormation();
    this.touchControls?.clear();
    this.nextPlayerShotAt = this.time.now + PROJECTILE.intervalMs;
    this.nextEnemyShotAt = this.time.now + this.enemyFireIntervalMs;
    this.phase = 'ready';
    this.phaseCountdownMs = READY_DELAY_MS;
    this.lastCountdownSecond = -1;
    this.physics.world.pause();
    this.refreshHud();
    this.showReadyMessage();
  }

  private createShields(): void {
    for (let index = 0; index < SHIELD_LAYOUT.count; index += 1) {
      const x = SHIELD_LAYOUT.firstX + index * SHIELD_LAYOUT.spacing;
      const shield = this.add
        .rectangle(
          x,
          SHIELD_LAYOUT.y,
          SHIELD_LAYOUT.width,
          SHIELD_LAYOUT.height,
          this.theme.shieldStages[0],
        )
        .setStrokeStyle(2, 0xe7fff9)
        .setDepth(4);
      shield.setData('shieldState', new ShieldState(SHIELD_LAYOUT.hp));
      this.shields.add(shield);
    }
  }

  private createFormation(): void {
    const config = getLevelConfig(this.level);
    const columns = this.difficulty.columns;
    const rows = this.difficulty.rows + config.extraRows;
    const formationWidth = (columns - 1) * FORMATION.columnSpacing;
    const startX = (960 - formationWidth) / 2;

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const type = enemyTypeForPosition(this.level, row, column, this.difficultyName);
        const staggerOffset =
          config.formation === 'staggeredTopAdvanced' && row % 2 === 1
            ? FORMATION.columnSpacing / 2
            : 0;
        const enemy = this.add
          .rectangle(
            startX + column * FORMATION.columnSpacing + staggerOffset,
            FORMATION.startY + row * FORMATION.rowSpacing,
            ENEMY_SIZE.width,
            ENEMY_SIZE.height,
            this.enemyColor(type),
          )
          .setStrokeStyle(2, 0xffffff)
          .setDepth(3);
        this.physics.add.existing(enemy);
        const body = enemy.body as Phaser.Physics.Arcade.Body;
        body.setAllowGravity(false);
        body.setImmovable(true);
        enemy.setData('enemy', {
          type,
          column,
          row,
          hitPoints: type === 'armored' ? 2 : 1,
        } satisfies EnemyData);
        this.enemies.add(enemy);
      }
    }
    this.initialEnemyCount = this.enemies.countActive(true);
  }

  private createBoss(): void {
    const boss = this.add
      .rectangle(GAME_WIDTH / 2, BOSS.startY, BOSS.width, BOSS.height, this.theme.boss)
      .setStrokeStyle(3, 0xffd6e0)
      .setDepth(3);
    boss.setData('enemy', {
      type: 'boss',
      column: 0,
      row: 0,
      hitPoints: this.difficulty.bossHp,
    } satisfies EnemyData);
    this.enemies.add(boss);
    this.boss = boss;
    this.bossAimsNext = true;
    this.bossHealth = this.add.graphics().setDepth(10);
    this.drawBossHealth(this.difficulty.bossHp);
  }

  private drawBossHealth(hp: number): void {
    this.bossHealth?.clear()
      .fillStyle(0x412437)
      .fillRect(315, 48, 330, 8)
      .fillStyle(this.theme.boss)
      .fillRect(315, 48, 330 * hp / this.difficulty.bossHp, 8);
  }

  private updateBoss(delta: number): void {
    const boss = this.boss;
    if (!boss) return;
    const margin = 22 + BOSS.width / 2;
    const nextX = boss.x + this.enemyDirection * this.difficulty.bossSpeed * delta / 1000;
    boss.x = Phaser.Math.Clamp(nextX, margin, GAME_WIDTH - margin);
    if (nextX <= margin || nextX >= GAME_WIDTH - margin) this.enemyDirection *= -1;
  }

  private get bossInSecondPhase(): boolean {
    const data = this.boss?.getData('enemy') as EnemyData | undefined;
    return data !== undefined && data.hitPoints <= this.difficulty.bossHp / 2;
  }

  private fireBossAttack(boss: Phaser.GameObjects.Rectangle): void {
    const y = boss.y + BOSS.height / 2 + PROJECTILE.height / 2;
    const speed = this.difficulty.projectileSpeed;
    const secondPhase = this.bossInSecondPhase;
    const aimed = secondPhase && this.bossAimsNext;
    const angles = aimed
      ? [Math.atan2(this.player.x - boss.x, this.player.y - y)]
      : [-BOSS.spreadAngle, 0, BOSS.spreadAngle];

    for (const angle of angles) {
      this.createProjectile(this.enemyShots, boss.x, y, Math.cos(angle) * speed,
        this.theme.enemyProjectile, Math.sin(angle) * speed);
    }
    if (secondPhase) this.bossAimsNext = !this.bossAimsNext;
  }

  private enemyColor(type: EnemyType): number {
    if (type === 'advanced') return this.theme.advancedEnemy;
    if (type === 'armored') return this.theme.armoredEnemy;
    return this.theme.basicEnemy;
  }

  private createProjectile(
    group: Phaser.Physics.Arcade.Group,
    x: number,
    y: number,
    velocityY: number,
    color: number,
    velocityX = 0,
  ): void {
    const maxCount =
      group === this.playerShots
        ? PROJECTILE.maxPlayerShots
        : PROJECTILE.maxEnemyShots;
    if (group.countActive(true) >= maxCount) return;

    const projectile = this.add
      .rectangle(x, y, PROJECTILE.width, PROJECTILE.height, color)
      .setDepth(8);
    this.physics.add.existing(projectile);
    // PhysicsGroup applies defaults on add, including zero velocity.
    group.add(projectile);
    const body = projectile.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(velocityX, velocityY);
  }

  private updatePlayer(delta: number): void {
    const left = this.touchControls.input.left || this.leftKey?.isDown === true;
    const right = this.touchControls.input.right || this.rightKey?.isDown === true;
    const direction = left === right ? 0 : right ? 1 : -1;
    const nextX = Phaser.Math.Clamp(
      this.player.x + direction * PLAYER.speed * (delta / 1000),
      PLAYER.width / 2,
      960 - PLAYER.width / 2,
    );
    this.player.setX(nextX);
  }

  private updatePlayerFiring(time: number): void {
    const fire = this.touchControls.input.fire || this.fireKey?.isDown === true;
    if (!fire || time < this.nextPlayerShotAt) return;
    this.createProjectile(
      this.playerShots,
      this.player.x,
      this.player.y - PLAYER.height / 2 - PROJECTILE.height / 2,
      -PROJECTILE.playerSpeed,
      this.theme.playerProjectile,
    );
    this.nextPlayerShotAt = time + PROJECTILE.intervalMs;
  }

  private get enemyFireIntervalMs(): number {
    if (this.boss) {
      return this.difficulty.bossFireIntervalMs *
        (this.bossInSecondPhase ? BOSS.secondPhaseIntervalMultiplier : 1);
    }
    const levelConfig = getLevelConfig(this.level);
    return Math.max(
      ENEMY_SHOT_INTERVAL_MIN_SECONDS,
      this.difficulty.fireInterval * levelConfig.fireIntervalMultiplier,
    ) * 1000;
  }

  private updateEnemyFiring(time: number): void {
    if (time < this.nextEnemyShotAt) return;
    if (this.boss) {
      this.fireBossAttack(this.boss);
      this.nextEnemyShotAt = time + this.enemyFireIntervalMs;
      return;
    }
    const bottommostByColumn = new Map<number, Phaser.GameObjects.Rectangle>();
    for (const object of this.enemies.getChildren()) {
      const enemy = object as Phaser.GameObjects.Rectangle;
      if (!enemy.active) continue;
      const data = enemy.getData('enemy') as EnemyData;
      const current = bottommostByColumn.get(data.column);
      if (!current || enemy.y > current.y) {
        bottommostByColumn.set(data.column, enemy);
      }
    }
    const candidates = Array.from(bottommostByColumn.values());
    if (candidates.length > 0) {
      const shooter = Phaser.Math.RND.pick(candidates);
      this.createProjectile(
        this.enemyShots,
        shooter.x,
        shooter.y + ENEMY_SIZE.height / 2 + PROJECTILE.height / 2,
        this.difficulty.projectileSpeed,
        this.theme.enemyProjectile,
      );
    }
    this.nextEnemyShotAt = time + this.enemyFireIntervalMs;
  }

  private updateFormation(delta: number): void {
    const living = this.enemies.getChildren() as Phaser.GameObjects.Rectangle[];
    if (living.length === 0) return;

    let left = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    for (const enemy of living) {
      if (!enemy.active) continue;
      left = Math.min(left, enemy.x - ENEMY_SIZE.width / 2);
      right = Math.max(right, enemy.x + ENEMY_SIZE.width / 2);
    }

    const destroyedFraction =
      1 - this.enemies.countActive(true) / this.initialEnemyCount;
    const speed =
      this.difficulty.speed *
      getLevelConfig(this.level).speedMultiplier *
      (1 + FORMATION.speedIncrease * destroyedFraction);
    const distance = speed * this.enemyDirection * (delta / 1000);
    const shouldDescend =
      (this.enemyDirection > 0 && right + distance >= 938) ||
      (this.enemyDirection < 0 && left + distance <= 22);

    if (shouldDescend) {
      this.enemyDirection *= -1;
      for (const enemy of living) {
        if (enemy.active) enemy.y += FORMATION.descent;
      }
    } else {
      for (const enemy of living) {
        if (enemy.active) enemy.x += distance;
      }
    }

    for (const enemy of living) {
      if (enemy.active && enemy.y + ENEMY_SIZE.height / 2 >= FORMATION.dangerY) {
        this.finishGame();
        return;
      }
    }
  }

  private handlePlayerShotHit(
    shotObject: unknown,
    enemyObject: unknown,
  ): void {
    if (this.phase !== 'playing') return;
    const shot = this.asRectangle(shotObject);
    const enemy = this.asRectangle(enemyObject);
    if (!shot || !enemy) return;
    if (!shot.active || !enemy.active) return;
    shot.destroy();

    const data = enemy.getData('enemy') as EnemyData;
    data.hitPoints -= 1;
    if (data.hitPoints > 0) {
      if (data.type === 'boss') {
        this.drawBossHealth(data.hitPoints);
      } else {
        enemy.setFillStyle(0xf8fafc);
      }
      enemy.setData('enemy', data);
      return;
    }

    enemy.destroy();
    this.addScore(enemyScore(data.type, this.difficulty.scoreMultiplier));
    if (data.type === 'boss') {
      this.boss = undefined;
      this.bossHealth?.destroy();
      this.bossHealth = undefined;
    }
  }

  private handleShieldHit(
    shotObject: unknown,
    shieldObject: unknown,
  ): void {
    const shot = this.asRectangle(shotObject);
    if (this.phase !== 'playing') return;
    const shield = this.asRectangle(shieldObject);
    if (!shot || !shield) return;
    if (!shot.active || !shield.active) return;
    shot.destroy();

    const state = shield.getData('shieldState') as ShieldState;
    const destroyed = state.takeHit(SHIELD_LAYOUT.damagePerHit);
    if (destroyed) {
      shield.destroy();
      return;
    }
    shield.setFillStyle(this.theme.shieldStages[state.damageStage]);
    shield.setAlpha(1 - state.damageStage * 0.08);
    shield.setData('shieldState', state);
  }

  private handlePlayerHit(shotObject: unknown): void {
    if (this.phase !== 'playing') return;
    const shot = this.asRectangle(shotObject);
    if (!shot) return;
    if (!shot.active) return;
    shot.destroy();
    if (!this.runState.takeHit(this.time.now, PLAYER.invulnerabilityMs)) return;

    this.refreshHud();
    if (this.runState.lives === 0) {
      this.finishGame();
    }
  }

  private asRectangle(target: unknown): Phaser.GameObjects.Rectangle | null {
    if (target instanceof Phaser.GameObjects.Rectangle) return target;
    if (typeof target !== 'object' || target === null || !('gameObject' in target)) {
      return null;
    }
    return target.gameObject instanceof Phaser.GameObjects.Rectangle
      ? target.gameObject
      : null;
  }

  private updateInvulnerability(time: number): void {
    if (!this.runState.isInvulnerable(time)) {
      this.player.setAlpha(1);
      return;
    }
    this.player.setAlpha(Math.floor(time / 100) % 2 === 0 ? 0.35 : 1);
  }

  private addScore(points: number): void {
    this.score += points;
    const highScore = this.highScoreStore.saveIfHigher(
      this.difficultyName,
      this.score,
    );
    this.scoreText.setText(`SCORE ${this.score}`);
    this.highScoreText.setText(`HIGH ${highScore}`);
  }

  private finishLevel(): void {
    if (this.phase !== 'playing') return;
    this.phase = 'levelComplete';
    this.physics.world.pause();
    this.touchControls.clear();
    this.clearGroup(this.playerShots);
    this.clearGroup(this.enemyShots);

    const survivingShields = this.shields.countActive(true);
    const bonus = levelClearBonus(
      this.level,
      survivingShields,
      this.difficulty.scoreMultiplier,
    );
    this.pendingLevelBonus = bonus;
    this.addScore(bonus);
    if (this.level === FINAL_LEVEL) {
      this.finishCampaign();
      return;
    }
    this.phaseCountdownMs = LEVEL_CLEAR_DELAY_MS;
    this.lastCountdownSecond = -1;
    this.showLevelComplete(bonus);
  }

  private showLevelComplete(bonus: number): void {
    this.clearOverlay();
    this.readyText = this.add
      .text(480, 232, '', {
        fontFamily: 'Arial',
        fontSize: '32px',
        fontStyle: 'bold',
        align: 'center',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(READY_TEXT_DEPTH + 2);
    this.overlayObjects.push(this.readyText);
    this.addOverlayPanel();
    this.readyText.setText(
      `LEVEL ${this.level} CLEAR!\n+${bonus} BONUS\nNext level in ${Math.ceil(this.phaseCountdownMs / 1000)}...`,
    );
    this.addButton(480, 350, 190, 56, 'CONTINUE', () => this.continueAfterClear());
  }

  private updateReadyCountdown(delta: number): void {
    this.phaseCountdownMs = Math.max(0, this.phaseCountdownMs - delta);
    const seconds = Math.ceil(this.phaseCountdownMs / 1000);
    if (seconds !== this.lastCountdownSecond) {
      this.lastCountdownSecond = seconds;
      this.readyText?.setText(`LEVEL ${this.level}\nREADY ${seconds}`);
    }
    if (this.phaseCountdownMs === 0) {
      this.clearOverlay();
      this.phase = 'playing';
      this.nextPlayerShotAt = this.time.now + PROJECTILE.intervalMs;
      this.nextEnemyShotAt = this.time.now + this.enemyFireIntervalMs;
      this.physics.world.resume();
    }
  }

  private updateLevelCountdown(delta: number): void {
    this.phaseCountdownMs = Math.max(0, this.phaseCountdownMs - delta);
    const seconds = Math.ceil(this.phaseCountdownMs / 1000);
    if (seconds !== this.lastCountdownSecond) {
      this.lastCountdownSecond = seconds;
      this.readyText?.setText(
        `LEVEL ${this.level} CLEAR!\nNext level in ${seconds}...`,
      );
    }
    if (this.phaseCountdownMs === 0) this.continueAfterClear();
  }

  private continueAfterClear(): void {
    if (this.phase !== 'levelComplete') return;
    const followingLevel = nextLevel(this.level);
    if (followingLevel !== null) this.startLevel(followingLevel);
  }

  private finishCampaign(): void {
    this.phase = 'campaignComplete';
    this.clearOverlay();
    this.showOverlay(
      `VICTORY! BOSS DEFEATED\nFINAL SCORE ${this.score}`,
      [
        { label: 'PLAY AGAIN', x: 385, callback: () => this.restartRun() },
        { label: 'MENU', x: 575, callback: () => this.scene.start('Menu') },
      ],
    );
    this.showRunLeaderboard();
  }

  private finishGame(): void {
    if (this.phase === 'gameOver' || this.phase === 'campaignComplete') return;
    this.phase = 'gameOver';
    this.physics.world.pause();
    this.touchControls.clear();
    this.clearGroup(this.playerShots);
    this.clearGroup(this.enemyShots);
    this.player.setAlpha(1);
    this.showOverlay(
      `GAME OVER\nSCORE ${this.score}\nLEVELS CLEARED ${Math.max(0, this.level - 1)}`,
      [
        { label: 'PLAY AGAIN', x: 385, callback: () => this.restartRun() },
        { label: 'MENU', x: 575, callback: () => this.scene.start('Menu') },
      ],
    );
    this.showRunLeaderboard();
  }

  private showRunLeaderboard(): void {
    const close = showLeaderboard(this.difficultyName, this.score);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, close);
  }

  private pauseGame(): void {
    if (
      this.phase === 'paused' ||
      this.phase === 'gameOver' ||
      this.phase === 'campaignComplete'
    ) {
      return;
    }
    this.phaseBeforePause = this.phase;
    this.phase = 'paused';
    this.physics.world.pause();
    this.touchControls?.clear();
    this.showOverlay('PAUSED', [
      { label: 'RESUME', x: 385, callback: () => this.resumeGame() },
      { label: 'QUIT TO MENU', x: 575, callback: () => this.scene.start('Menu') },
    ]);
  }

  private resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.clearOverlay();
    this.phase = this.phaseBeforePause;
    this.nextPlayerShotAt = this.time.now + PROJECTILE.intervalMs;
    this.nextEnemyShotAt = this.time.now + this.enemyFireIntervalMs;
    if (this.phase === 'playing') this.physics.world.resume();
    if (this.phase === 'ready') this.showReadyMessage();
    if (this.phase === 'levelComplete') this.showLevelComplete(this.pendingLevelBonus);
    this.touchControls.clear();
  }

  private restartRun(): void {
    this.scene.restart({ difficulty: this.difficultyName } satisfies GameSceneData);
  }

  private showReadyMessage(): void {
    this.clearOverlay();
    this.addOverlayPanel();
    this.readyText = this.add
      .text(480, 258, `LEVEL ${this.level}\nREADY ${Math.ceil(this.phaseCountdownMs / 1000)}`, {
        fontFamily: 'Arial',
        fontSize: '34px',
        fontStyle: 'bold',
        align: 'center',
        color: '#ffffff',
      })
      .setOrigin(0.5)
      .setDepth(READY_TEXT_DEPTH + 2);
    this.overlayObjects.push(this.readyText);
  }

  private showOverlay(message: string, buttons: OverlayButton[]): void {
    this.clearOverlay();
    this.addOverlayPanel();
    const text = this.add
      .text(480, 228, message, {
        fontFamily: 'Arial',
        fontSize: '28px',
        fontStyle: 'bold',
        align: 'center',
        color: '#ffffff',
        lineSpacing: 8,
      })
      .setOrigin(0.5)
      .setDepth(READY_TEXT_DEPTH + 2);
    this.overlayObjects.push(text);
    for (const button of buttons) {
      this.addButton(button.x, 352, 170, 56, button.label, button.callback);
    }
  }

  private addOverlayPanel(): void {
    const panel = this.add
      .rectangle(480, 286, 600, 250, this.theme.background, 0.96)
      .setStrokeStyle(2, 0x8ba7ff)
      .setDepth(READY_TEXT_DEPTH);
    this.overlayObjects.push(panel);
  }

  private addButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    callback: () => void,
  ): void {
    const background = this.add
      .rectangle(x, y, width, height, 0x17213f)
      .setStrokeStyle(2, 0x55d6be)
      .setDepth(READY_TEXT_DEPTH + 4);
    const text = this.add
      .text(x, y, label, {
        fontFamily: 'Arial',
        fontSize: '18px',
        fontStyle: 'bold',
        align: 'center',
        color: '#eaf1ff',
      })
      .setOrigin(0.5)
      .setDepth(READY_TEXT_DEPTH + 5);
    const zone = this.add
      .zone(x, y, width, height)
      .setDepth(READY_TEXT_DEPTH + 6)
      .setInteractive()
      .on('pointerdown', callback);
    if (this.phase === 'paused' || this.phase === 'levelComplete' || this.phase === 'gameOver' || this.phase === 'campaignComplete') {
      this.overlayObjects.push(background, text, zone);
    }
  }

  private clearOverlay(): void {
    for (const object of this.overlayObjects) object.destroy();
    this.overlayObjects.length = 0;
    this.readyText = undefined;
  }

  private removeOffscreenProjectiles(): void {
    this.removeOffscreen(this.playerShots, true);
    this.removeOffscreen(this.enemyShots, false);
  }

  private removeOffscreen(
    group: Phaser.Physics.Arcade.Group,
    playerProjectile: boolean,
  ): void {
    for (const object of group.getChildren()) {
      const projectile = object as Phaser.GameObjects.Rectangle;
      if (!projectile.active) continue;
      if (playerProjectile ? projectile.y < 0 : projectile.y > 540) {
        projectile.destroy();
      }
    }
  }

  private clearGroup(group: Phaser.Physics.Arcade.Group | Phaser.Physics.Arcade.StaticGroup): void {
    for (const object of [...group.getChildren()]) object.destroy();
  }
}
