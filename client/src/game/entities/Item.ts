import Phaser from 'phaser';
import { getStore } from '../store';

export interface ItemConfig {
  letter: string;
  name: string;
  color: number;
  x: number;
  y: number;
  shape: 'circle' | 'rect' | 'triangle';
  isTool?: boolean;
}

export class Item extends Phaser.Physics.Arcade.Sprite {
  letter: string;
  itemName: string;
  color: number;
  shape: 'circle' | 'rect' | 'triangle';
  isTool: boolean;
  private graphics!: Phaser.GameObjects.Graphics;
  private letterText!: Phaser.GameObjects.Text;
  private nameText!: Phaser.GameObjects.Text;
  collected: boolean = false;
  delivered: boolean = false;

  constructor(scene: Phaser.Scene, config: ItemConfig) {
    super(scene, config.x, config.y, '');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.letter = config.letter;
    this.itemName = config.name;
    this.color = config.color;
    this.shape = config.shape;
    this.isTool = config.isTool || false;

    this.setVisible(false);
    this.setSize(28, 28);
    this.setImmovable(true);

    const store = getStore();
    if (store.collectedLetters.has(this.letter) && !this.isTool) {
      this.collected = true;
    }

    this.graphics = scene.add.graphics().setDepth(3);
    this.letterText = scene.add.text(config.x, config.y, config.letter, {
      fontSize: '14px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5).setDepth(4);

    this.nameText = scene.add.text(config.x, config.y + 22, config.name, {
      fontSize: '8px',
      fontFamily: 'monospace',
      color: '#cccccc',
      stroke: '#000000',
      strokeThickness: 1,
    }).setOrigin(0.5).setDepth(4);
  }

  setItemPosition(x: number, y: number): void {
    this.setPosition(x, y);
    this.letterText.setPosition(x, y);
    this.nameText.setPosition(x, y + 22);
  }

  update() {
    if (this.collected) {
      this.graphics.clear();
      this.letterText.setVisible(false);
      this.nameText.setVisible(false);
      return;
    }

    const bob = Math.sin(Date.now() / 600 + this.x) * 2;

    this.graphics.clear();
    this.graphics.fillStyle(this.color, 0.9);

    if (this.shape === 'circle') {
      this.graphics.fillCircle(this.x, this.y + bob, 14);
    } else if (this.shape === 'rect') {
      this.graphics.fillRoundedRect(this.x - 14, this.y - 14 + bob, 28, 28, 4);
    } else {
      this.graphics.fillTriangle(
        this.x, this.y - 14 + bob,
        this.x - 14, this.y + 14 + bob,
        this.x + 14, this.y + 14 + bob
      );
    }

    this.graphics.lineStyle(2, 0xffffff, 0.3);
    if (this.shape === 'circle') {
      this.graphics.strokeCircle(this.x, this.y + bob, 14);
    } else if (this.shape === 'rect') {
      this.graphics.strokeRoundedRect(this.x - 14, this.y - 14 + bob, 28, 28, 4);
    }

    this.letterText.setPosition(this.x, this.y + bob);
    this.nameText.setPosition(this.x, this.y + 22 + bob);
    this.letterText.setVisible(true);
    this.nameText.setVisible(true);
  }

  collect(): void {
    this.collected = true;
    const store = getStore();
    if (!this.isTool) {
      store.collectedLetters.add(this.letter);
    }
  }

  uncollect(): void {
    this.collected = false;
    this.delivered = false;
  }

  cleanup(): void {
    this.graphics.destroy();
    this.letterText.destroy();
    this.nameText.destroy();
  }
}
