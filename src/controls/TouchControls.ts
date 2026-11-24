import Phaser from 'phaser';
import type { TouchInput } from '../types/gameTypes';

export class TouchControls {
  readonly input: TouchInput = {
    left: false,
    right: false,
    fire: false,
  };

  private readonly leftZone: Phaser.GameObjects.Zone;
  private readonly rightZone: Phaser.GameObjects.Zone;
  private readonly fireZone: Phaser.GameObjects.Zone;

  constructor(private readonly scene: Phaser.Scene) {
    this.leftZone = this.createButton(84, 500, 168, 64, 'LEFT');
    this.rightZone = this.createButton(252, 500, 168, 64, 'RIGHT');
    this.fireZone = this.createButton(876, 500, 168, 64, 'FIRE');

    this.bindHold(this.leftZone, 'left');
    this.bindHold(this.rightZone, 'right');
    this.bindHold(this.fireZone, 'fire');
  }

  clear(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.fire = false;
  }

  destroy(): void {
    this.leftZone.destroy();
    this.rightZone.destroy();
    this.fireZone.destroy();
  }

  private createButton(
    x: number,
    y: number,
    width: number,
    height: number,
    label: string,
  ): Phaser.GameObjects.Zone {
    this.scene.add
      .rectangle(x, y, width, height, 0x17213f, 0.92)
      .setStrokeStyle(2, 0x8ba7ff)
      .setDepth(6);
    this.scene.add
      .text(x, y, label, {
        fontFamily: 'Arial',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#eaf1ff',
      })
      .setOrigin(0.5)
      .setDepth(7);

    const zone = this.scene.add
      .zone(x, y, width, height)
      .setDepth(8)
      .setInteractive();
    return zone;
  }

  private bindHold(zone: Phaser.GameObjects.Zone, key: keyof TouchInput): void {
    zone.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      zone.setData('pointerId', pointer.id);
      this.input[key] = true;
    });

    const release = (pointer: Phaser.Input.Pointer) => {
      if (zone.getData('pointerId') === pointer.id) {
        this.input[key] = false;
        zone.setData('pointerId', undefined);
      }
    };

    zone.on('pointerup', release);
    zone.on('pointerupoutside', release);
    zone.on('pointercancel', release);
  }
}
