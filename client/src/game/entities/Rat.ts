import Phaser from 'phaser';
import { Item } from './Item';

type RatState = 'seekItem' | 'returnToPlayer' | 'idle';

export class Rat extends Phaser.Physics.Arcade.Sprite {
  private graphics!: Phaser.GameObjects.Graphics;
  private ratState: RatState = 'idle';
  private targetItem: Item | null = null;
  private playerRef: Phaser.Physics.Arcade.Sprite | null = null;
  private speed: number = 100;
  private carriedItem: Item | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, '');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setVisible(false);
    this.setSize(12, 12);
    this.setCollideWorldBounds(true);

    this.graphics = scene.add.graphics().setDepth(8);
  }

  assignTarget(item: Item, player: Phaser.Physics.Arcade.Sprite): void {
    this.targetItem = item;
    this.playerRef = player;
    this.ratState = 'seekItem';
  }

  private safeSetVelocity(vx: number, vy: number) {
    if (this.body) {
      this.setVelocity(vx, vy);
    }
  }

  update() {
    this.graphics.clear();

    if (this.ratState === 'seekItem' && this.targetItem) {
      if (this.targetItem.collected) {
        this.ratState = 'idle';
        this.safeSetVelocity(0, 0);
        return;
      }

      const dist = Phaser.Math.Distance.Between(this.x, this.y, this.targetItem.x, this.targetItem.y);
      if (dist < 15) {
        this.carriedItem = this.targetItem;
        this.ratState = 'returnToPlayer';
      } else {
        const angle = Phaser.Math.Angle.Between(this.x, this.y, this.targetItem.x, this.targetItem.y);
        this.safeSetVelocity(Math.cos(angle) * this.speed, Math.sin(angle) * this.speed);
      }
    } else if (this.ratState === 'returnToPlayer' && this.playerRef && this.carriedItem) {
      const dist = Phaser.Math.Distance.Between(this.x, this.y, this.playerRef.x, this.playerRef.y);
      if (dist < 25) {
        this.carriedItem.setItemPosition(this.playerRef.x + Phaser.Math.Between(-20, 20), this.playerRef.y + Phaser.Math.Between(10, 30));
        this.carriedItem.delivered = true;
        this.ratState = 'idle';
        this.safeSetVelocity(0, 0);
        this.carriedItem = null;
      } else {
        const angle = Phaser.Math.Angle.Between(this.x, this.y, this.playerRef.x, this.playerRef.y);
        this.safeSetVelocity(Math.cos(angle) * this.speed, Math.sin(angle) * this.speed);
      }
    } else {
      this.safeSetVelocity(0, 0);
    }

    this.graphics.fillStyle(0x8B8B83, 1);
    this.graphics.fillCircle(this.x, this.y, 5);
    this.graphics.fillStyle(0x696969, 1);
    this.graphics.fillCircle(this.x + 4, this.y - 2, 3);

    this.graphics.lineStyle(1, 0x8B8B83, 0.8);
    this.graphics.beginPath();
    this.graphics.moveTo(this.x - 5, this.y);
    this.graphics.lineTo(this.x - 12, this.y + Math.sin(Date.now() / 100) * 3);
    this.graphics.strokePath();

    if (this.carriedItem) {
      this.graphics.fillStyle(this.carriedItem.color, 0.7);
      this.graphics.fillCircle(this.x, this.y - 8, 4);
    }
  }

  cleanup(): void {
    this.graphics.destroy();
  }
}
