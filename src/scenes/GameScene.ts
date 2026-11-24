import Phaser from 'phaser';
import { TouchControls } from '../controls/TouchControls';
import {
  FORMATION,
  HUD_HEIGHT,
  PLAYER,
  PROJECTILE,
} from '../config/gameConfig';
import { enemyScore } from '../systems/Scoring';

export class GameScene extends Phaser.Scene {
  private player!: Phaser.Physics.Arcade.Sprite;
  private enemies!: Phaser.Physics.Arcade.Group;
  private shots!: Phaser.Physics.Arcade.Group;
  private touchControls!: TouchControls;
  private scoreText!: Phaser.GameObjects.Text;
  private statusText!: Phaser.GameObjects.Text;
  private leftKey!: Phaser.Input.Keyboard.Key;
  private rightKey!: Phaser.Input.Keyboard.Key;
  private fireKey!: Phaser.Input.Keyboard.Key;
  private score = 0;
  private enemyDirection = 1;
  private nextShotAt = 0;
  private finished = false;

  constructor() {
    super('Game');
  }

  create(): void {
    this.score = 0;
    this.enemyDirection = 1;
    this.nextShotAt = 0;
    this.finished = false;

    this.cameras.main.setBackgroundColor('#050816');
    this.createStarfield();

    this.add
      .rectangle(480, 500, 960, 80, 0x090d20)
      .setDepth(5);

    this.createPlayerTexture();
    this.player = this.physics.add
      .sprite(PLAYER.startX, PLAYER.startY, 'player');
    this.player.setSize(PLAYER.width, PLAYER.height);
    this.player.setCollideWorldBounds(false);
    this.player.setDepth(10);

    this.shots = this.physics.add.group({
      allowGravity: false,
      maxSize: 20,
    });

    this.enemies = this.physics.add.group({
      allowGravity: false,
    });
    this.createFormation();

    this.physics.add.overlap(
      this.shots,
      this.enemies,
      (shotObject, enemyObject) => {
        const shot = shotObject as Phaser.Physics.Arcade.Sprite;
        const enemy = enemyObject as Phaser.Physics.Arcade.Sprite;
        shot.destroy();
        enemy.destroy();
        this.score += enemyScore('basic');
        this.scoreText.setText(`SCORE ${this.score}`);

        if (this.enemies.countActive(true) === 0) {
          this.finishWave();
        }
      },
    );

    this.scoreText = this.add
      .text(20, 14, 'SCORE 0', {
        fontFamily: 'Arial',
        fontSize: '24px',
        color: '#ffffff',
      })
      .setDepth(10);

    this.statusText = this.add
      .text(480, 270, '', {
        fontFamily: 'Arial',
        fontSize: '38px',
        fontStyle: 'bold',
        align: 'center',
        color: '#ffffff',
        backgroundColor: '#050816',
        padding: { x: 16, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(20)
      .setVisible(false);
    this.statusText.setInteractive();
    this.statusText.on('pointerdown', () => {
      if (this.finished) this.scene.restart();
    });

    this.touchControls = new TouchControls(this);

    this.leftKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.A);
    this.rightKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.D);
    this.fireKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.clearInputs);
  }

  update(time: number, delta: number): void {
    if (this.finished) {
      if (this.touchControls.input.fire || this.fireKey.isDown) {
        this.scene.restart();
      }
      return;
    }

    this.updatePlayer(delta);
    this.updateFiring(time);
    this.updateFormation(delta);
    this.removeOffscreenShots();
  }

  shutdown(): void {
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.clearInputs);
    this.touchControls?.destroy();
  }

  private readonly clearInputs = (): void => {
    this.touchControls?.clear();
  };

  private createStarfield(): void {
    const stars = this.add.graphics();
    stars.fillStyle(0xdde8ff);
    for (let index = 0; index < 90; index += 1) {
      const x = Phaser.Math.Between(2, 958);
      const y = Phaser.Math.Between(HUD_HEIGHT + 2, 458);
      const size = index % 12 === 0 ? 2 : 1;
      stars.fillRect(x, y, size, size);
    }
  }

  private createPlayerTexture(): void {
    if (this.textures.exists('player')) return;
    const graphics = this.make.graphics({ x: 0, y: 0 });
    graphics.fillStyle(0x55d6be);
    graphics.fillTriangle(21, 1, 0, 23, 42, 23);
    graphics.fillStyle(0xd8fff8);
    graphics.fillRect(19, 0, 4, 8);
    graphics.generateTexture('player', PLAYER.width, PLAYER.height);
    graphics.destroy();
  }

  private createFormation(): void {
    const formationWidth =
      (FORMATION.columns - 1) * FORMATION.columnSpacing;
    const startX = 480 - formationWidth / 2;

    for (let row = 0; row < FORMATION.rows; row += 1) {
      for (let column = 0; column < FORMATION.columns; column += 1) {
        const x = startX + column * FORMATION.columnSpacing;
        const y = FORMATION.startY + row * FORMATION.rowSpacing;
        const enemy = this.add
          .rectangle(x, y, 34, 22, row === 0 ? 0xffd166 : 0xff6b9d)
          .setStrokeStyle(2, 0xffffff);
        this.physics.add.existing(enemy);
        const body = enemy.body as Phaser.Physics.Arcade.Body;
        body.setAllowGravity(false);
        body.setImmovable(true);
        this.enemies.add(enemy as unknown as Phaser.GameObjects.GameObject);
      }
    }
  }

  private updatePlayer(delta: number): void {
    const left =
      this.touchControls.input.left ||
      this.leftKey.isDown;
    const right =
      this.touchControls.input.right ||
      this.rightKey.isDown;

    let direction = 0;
    if (left !== right) direction = right ? 1 : -1;

    const distance = direction * PLAYER.speed * (delta / 1000);
    const nextX = Phaser.Math.Clamp(
      this.player.x + distance,
      PLAYER.width / 2,
      960 - PLAYER.width / 2,
    );
    this.player.setX(nextX);
  }

  private updateFiring(time: number): void {
    const fire =
      this.touchControls.input.fire ||
      this.fireKey.isDown;

    if (fire && time >= this.nextShotAt) {
      this.fireShot();
      this.nextShotAt = time + PROJECTILE.intervalMs;
    }
  }

  private fireShot(): void {
    const shot = this.add
      .rectangle(
        this.player.x,
        this.player.y - 20,
        PROJECTILE.width,
        PROJECTILE.height,
        0x73fbd3,
      )
      .setDepth(8);
    this.physics.add.existing(shot);
    this.shots.add(shot as unknown as Phaser.GameObjects.GameObject);
    const body = shot.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocityY(-PROJECTILE.speed);
  }

  private removeOffscreenShots(): void {
    for (const shot of this.shots.getChildren() as Phaser.GameObjects.Rectangle[]) {
      if (shot.active && shot.y + PROJECTILE.height / 2 < 0) {
        shot.destroy();
      }
    }
  }

  private updateFormation(delta: number): void {
    const living = this.enemies.getChildren() as Phaser.GameObjects.Rectangle[];
    if (living.length === 0) return;

    let left = Number.POSITIVE_INFINITY;
    let right = Number.NEGATIVE_INFINITY;
    let lowest = 0;

    for (const enemy of living) {
      if (!enemy.active) continue;
      left = Math.min(left, enemy.x - enemy.width / 2);
      right = Math.max(right, enemy.x + enemy.width / 2);
      lowest = Math.max(lowest, enemy.y + enemy.height / 2);
    }

    const destroyed = 1 - living.length / (FORMATION.columns * FORMATION.rows);
    const speed =
      FORMATION.baseSpeed *
      (1 + FORMATION.speedIncrease * destroyed);
    const distance = speed * this.enemyDirection * (delta / 1000);

    let shouldDescend =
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

    const currentLowest = Math.max(
      ...living
        .filter((enemy) => enemy.active)
        .map((enemy) => enemy.y + enemy.height / 2),
    );
    if (lowest > 0 && currentLowest >= FORMATION.dangerY) {
      this.finishGame();
    }
  }

  private finishWave(): void {
    if (this.finished) return;
    this.finished = true;
    this.physics.pause();
    this.statusText
      .setText(`WAVE CLEAR!\nSCORE ${this.score}\nPress FIRE to replay`)
      .setVisible(true);
  }

  private finishGame(): void {
    if (this.finished) return;
    this.finished = true;
    this.physics.pause();
    this.statusText
      .setText(`GAME OVER\nSCORE ${this.score}\nPress FIRE to replay`)
      .setVisible(true);
  }

  init(): void {
    this.scale.on(Phaser.Scale.Events.ORIENTATION_CHANGE, this.clearInputs);
  }
}
