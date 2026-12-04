import Phaser from 'phaser';
import { DEFAULT_DIFFICULTY, DIFFICULTIES } from '../config/difficultyConfig';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/gameConfig';
import { HighScoreStore } from '../storage/HighScoreStore';
import type { DifficultyName } from '../types/gameTypes';
import { showLeaderboard } from '../ui/LeaderboardDialog';
import { THEME_ASSETS } from '../systems/ThemeAssets';

export class MenuScene extends Phaser.Scene {
  private readonly highScoreStore = new HighScoreStore();
  private difficulty: DifficultyName = DEFAULT_DIFFICULTY;
  private closeLeaderboard?: () => void;
  private highScoreText!: Phaser.GameObjects.Text;
  private difficultyButtons: Array<{
    difficulty: DifficultyName;
    background: Phaser.GameObjects.Rectangle;
  }> = [];

  constructor() {
    super('Menu');
  }

  create(): void {
    const theme = THEME_ASSETS.classic;
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.closeLeaderboard?.();
      this.closeLeaderboard = undefined;
    });
    this.difficulty = DEFAULT_DIFFICULTY;
    this.difficultyButtons = [];
    this.cameras.main.setBackgroundColor(theme.background);
    this.drawStars(theme.star);

    this.add
      .text(GAME_WIDTH / 2, 112, 'SPACE INVADERS', {
        fontFamily: 'Arial',
        fontSize: '50px',
        fontStyle: 'bold',
        color: '#ffffff',
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 166, 'Choose a difficulty', {
        fontFamily: 'Arial',
        fontSize: '22px',
        color: '#b8c2df',
      })
      .setOrigin(0.5);

    const choices: Array<{ name: DifficultyName; x: number }> = [
      { name: 'easy', x: 290 },
      { name: 'medium', x: 480 },
      { name: 'hard', x: 670 },
    ];

    for (const { name, x } of choices) {
      const background = this.add
        .rectangle(x, 260, 160, 62, theme.panel)
        .setStrokeStyle(2, 0x8ba7ff);
      this.add
        .text(x, 260, `${name.toUpperCase()}\n${DIFFICULTIES[name].columns} × ${DIFFICULTIES[name].rows}`, {
          fontFamily: 'Arial',
          fontSize: '18px',
          align: 'center',
          color: '#eaf1ff',
        })
        .setOrigin(0.5);
      const hitArea = this.add
        .zone(x, 260, 160, 62)
        .setDepth(8)
        .setInteractive();
      hitArea.on('pointerdown', () => {
        this.difficulty = name;
        this.refreshDifficultyButtons();
      });
      this.difficultyButtons.push({ difficulty: name, background });
    }
    this.refreshDifficultyButtons();

    this.highScoreText = this.add
      .text(GAME_WIDTH / 2, 326, '', {
        fontFamily: 'Arial',
        fontSize: '18px',
        color: '#55d6be',
      })
      .setOrigin(0.5);
    this.refreshDifficultyButtons();
    this.addButton(
      351, 420, 230, 64, 'START GAME',
      () => this.scene.start('Game', { difficulty: this.difficulty }),
    );
    this.addButton(
      609, 420, 230, 64, 'TOP SCORES',
      () => {
        this.closeLeaderboard = showLeaderboard(this.difficulty);
      },
    );
  }

  private refreshDifficultyButtons(): void {
    for (const { difficulty, background } of this.difficultyButtons) {
      background.setStrokeStyle(
        difficulty === this.difficulty ? 4 : 2,
        difficulty === this.difficulty ? 0x55d6be : 0x8ba7ff,
      );
    }
    this.highScoreText?.setText(
      `${this.difficulty.toUpperCase()} HIGH SCORE ${this.highScoreStore.get(this.difficulty)}`,
    );
  }

  private drawStars(color: number): void {
    const stars = this.add.graphics();
    stars.fillStyle(color);
    for (let index = 0; index < 70; index += 1) {
      stars.fillRect(
        Phaser.Math.Between(2, GAME_WIDTH - 2),
        Phaser.Math.Between(20, GAME_HEIGHT - 20),
        index % 10 === 0 ? 2 : 1,
        index % 10 === 0 ? 2 : 1,
      );
    }
  }

  private addButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
    callback: () => void,
  ): void {
    this.add
      .rectangle(x, y, width, height, 0x17213f)
      .setStrokeStyle(2, 0x55d6be)
      .setDepth(6);
    this.add
      .text(x, y, label, {
        fontFamily: 'Arial',
        fontSize: '24px',
        fontStyle: 'bold',
        color: '#eaf1ff',
      })
      .setOrigin(0.5)
      .setDepth(7);
    this.add
      .zone(x, y, width, height)
      .setDepth(8)
      .setInteractive()
      .on('pointerdown', callback);
  }
}
