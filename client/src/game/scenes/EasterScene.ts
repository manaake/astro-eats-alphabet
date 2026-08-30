import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { getStore } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

interface EggObj {
  x: number; y: number; eaten: boolean;
  cTop: number; cBot: number;
}

const TIME_LIMIT = 60000;

const EGG_DATA: EggObj[] = [
  { x: 120, y: 185, eaten: false, cTop: 0xFF1744, cBot: 0xFFD700 },
  { x: 252, y: 435, eaten: false, cTop: 0x1E88E5, cBot: 0xFFFFFF },
  { x: 402, y: 168, eaten: false, cTop: 0x4CAF50, cBot: 0xFF69B4 },
  { x: 548, y: 405, eaten: false, cTop: 0xFF9800, cBot: 0x9C27B0 },
  { x: 696, y: 205, eaten: false, cTop: 0xE91E63, cBot: 0x00BCD4 },
  { x: 645, y: 478, eaten: false, cTop: 0x76FF03, cBot: 0xFF5722 },
  { x: 175, y: 355, eaten: false, cTop: 0xCDDC39, cBot: 0x3F51B5 },
  { x: 338, y: 280, eaten: false, cTop: 0xFF6D00, cBot: 0x1A237E },
  { x: 482, y: 510, eaten: false, cTop: 0xEA80FC, cBot: 0x006064 },
  { x: 590, y: 135, eaten: false, cTop: 0xFF4081, cBot: 0xF9A825 },
];

export class EasterScene extends Phaser.Scene {
  private player!:      Player;
  private bgG!:         Phaser.GameObjects.Graphics;
  private eggG!:        Phaser.GameObjects.Graphics;
  private eggs:         EggObj[] = [];
  private timeLeft:     number = TIME_LIMIT;
  private transitioning: boolean = false;
  private timerText!:   Phaser.GameObjects.Text;
  private promptText!:  Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'EasterScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;
    this.timeLeft      = TIME_LIMIT;

    // Deep copy egg data so state resets
    this.eggs = EGG_DATA.map(e => ({ ...e, eaten: false }));

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.bgG  = this.add.graphics().setDepth(0);
    this.eggG = this.add.graphics().setDepth(3);

    this.player = new Player(this, 400, 400);

    const fanfare = this.add.text(400, 240, 'EASTER EGG HUNT!', {
      fontSize: '28px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF69B4', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(20);
    const hint = this.add.text(400, 284, 'Eat ALL the eggs before time runs out!', {
      fontSize: '12px', fontFamily: 'monospace',
      color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.time.delayedCall(2600, () => { fanfare.destroy(); hint.destroy(); });

    this.timerText = this.add.text(400, 28, '', {
      fontSize: '16px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF1744', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    this.promptText = this.add.text(400, 568, 'Find the Easter eggs and press E to eat them!', {
      fontSize: '12px', fontFamily: 'monospace', color: '#ffffff',
      backgroundColor: '#00000088', padding: { x: 10, y: 4 },
    }).setOrigin(0.5).setDepth(10);

    this.drawBackground();
  }

  update(_t: number, delta: number) {
    if (this.transitioning) return;

    this.drawBackground();
    this.drawEggs();
    this.player.update();

    this.timeLeft -= delta;
    const remaining = this.eggs.filter(e => !e.eaten).length;
    const secs = Math.ceil(this.timeLeft / 1000);

    let nearestEgg: EggObj | null = null;
    let nearestDist = Infinity;
    for (const egg of this.eggs) {
      if (egg.eaten) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, egg.x, egg.y);
      if (d < 48 && d < nearestDist) { nearestDist = d; nearestEgg = egg; }
    }

    if (nearestEgg) {
      this.promptText.setText(`Press E to eat the egg! (${remaining} remain)`);
      if (this.player.isEPressed()) {
        nearestEgg.eaten = true;
        this.showEffect(nearestEgg.x, nearestEgg.y - 20, 'CRUNCH!');
        if (this.eggs.every(e => e.eaten)) { this.triggerWin(); return; }
      }
    } else {
      this.promptText.setText(`Find eggs! ${remaining} left  |  ${secs}s remaining`);
    }

    if (this.timeLeft <= 0) { this.triggerFail(); return; }

    this.timerText.setText(`Time: ${secs}s  |  Eggs: ${remaining} left`);
    this.timerText.setColor(secs <= 10 && Math.sin(Date.now() / 200) > 0 ? '#ff0000' : '#FF1744');
  }

  private drawBackground() {
    const g = this.bgG;
    g.clear();

    // Spring sky
    g.fillStyle(0xB3E5FC, 1);
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Fluffy clouds
    for (const [cx, cy, s] of [[150, 76, 1], [400, 58, 1.2], [640, 88, 0.9], [290, 118, 0.8]] as [number,number,number][]) {
      g.fillStyle(0xFFFFFF, 0.88);
      g.fillEllipse(cx, cy, 88 * s, 36 * s);
      g.fillEllipse(cx - 26 * s, cy + 8 * s, 58 * s, 28 * s);
      g.fillEllipse(cx + 26 * s, cy + 8 * s, 58 * s, 28 * s);
    }

    // Spring grass
    g.fillStyle(0x8BC34A, 1);
    g.fillRect(0, 230, WORLD_W, WORLD_H - 230);
    g.fillStyle(0x689F38, 0.45);
    for (let i = 0; i < 11; i++) {
      g.fillEllipse(36 + i * 72, 370 + Math.sin(i * 2.0) * 42, 68, 20);
    }

    // Spring blossom trees
    for (const [tx, ty] of [[60, 196], [700, 198]] as [number, number][]) {
      g.fillStyle(0x8D6E63, 1);
      g.fillRect(tx - 5, ty, 10, 54);
      g.fillStyle(0x8BC34A, 1);
      g.fillCircle(tx, ty, 32);
      g.fillStyle(0xFFCDD2, 0.65);
      g.fillCircle(tx - 10, ty - 10, 17);
      g.fillCircle(tx + 12, ty + 9, 14);
      g.fillCircle(tx - 4, ty + 12, 12);
    }

    // Flowers
    const fPairs: [number, number, number][] = [
      [80, 240, 0xFF69B4], [155, 252, 0xFFFF00], [224, 244, 0xFF4500],
      [340, 256, 0xFFFF00], [455, 248, 0xFF69B4], [554, 258, 0xFF4500],
      [640, 246, 0xFFFF00], [715, 254, 0xFF69B4], [760, 244, 0xFF4500],
    ];
    for (const [fx, fy, fc] of fPairs) {
      g.fillStyle(fc, 1); g.fillCircle(fx, fy, 6);
      g.fillStyle(0xFFFF00, 1); g.fillCircle(fx, fy, 2.5);
    }

    // Abandoned baskets (some eggs already in them)
    const baskets: [number, number][] = [[100, 462], [620, 432], [348, 505]];
    for (const [bx, by] of baskets) {
      g.fillStyle(0xA0522D, 1);
      g.fillEllipse(bx, by, 42, 24);
      g.lineStyle(3, 0xA0522D, 1);
      g.beginPath();
      g.moveTo(bx - 11, by - 11);
      g.lineTo(bx, by - 28);
      g.lineTo(bx + 11, by - 11);
      g.strokePath();
      g.fillStyle(0x8BC34A, 0.9);
      g.fillEllipse(bx, by - 6, 32, 10);
    }
  }

  private drawEggs() {
    const g = this.eggG;
    g.clear();

    for (const egg of this.eggs) {
      if (egg.eaten) continue;
      const { x, y, cTop, cBot } = egg;
      const bob = Math.sin(Date.now() / 680 + x * 0.012) * 2.5;
      const ey  = y + bob;

      // White base shape
      g.fillStyle(0xFFFDE7, 1);
      g.fillEllipse(x, ey, 22, 30);
      // Top colour
      g.fillStyle(cTop, 0.88);
      g.fillEllipse(x, ey - 5, 22, 20);
      // Bottom colour
      g.fillStyle(cBot, 0.88);
      g.fillEllipse(x, ey + 5, 22, 20);
      // White middle stripe
      g.fillStyle(0xFFFFFF, 0.75);
      g.fillRect(x - 11, ey - 2, 22, 4);
      // Shimmer
      const sh = Math.sin(Date.now() / 380 + x) * 0.22 + 0.3;
      g.fillStyle(0xFFFFFF, sh);
      g.fillEllipse(x - 4, ey - 8, 6, 11);
      // Small dots
      g.fillStyle(cBot, 1);
      g.fillCircle(x, ey - 5, 2);
      g.fillCircle(x + 5, ey + 4, 1.5);
      g.fillCircle(x - 5, ey + 4, 1.5);
    }
  }

  private triggerWin() {
    this.transitioning = true;
    const store = getStore();
    store.sparklyPoo = true;
    store.streetEntryFrom = 'easter';

    const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.75).setDepth(50);
    this.add.text(400, 175, 'EASTER RUINED!', {
      fontSize: '36px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF69B4', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 232, 'All eggs DEVOURED!', {
      fontSize: '20px', fontFamily: 'monospace',
      color: '#FFD700', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 278, 'SPARKLY POO unlocked!', {
      fontSize: '22px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF1744', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 322, 'Your poo is now red + silver + sparkly forever!', {
      fontSize: '11px', fontFamily: 'monospace', color: '#ffcccc',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(51);

    this.time.delayedCall(3800, () => {
      bg.destroy();
      this.cleanupScene();
      this.scene.start('StreetScene');
    });
  }

  private triggerFail() {
    this.transitioning = true;
    getStore().streetEntryFrom = 'easter';

    const flash = this.add.rectangle(400, 300, 800, 600, 0x4CAF50, 0.55).setDepth(50);
    this.add.text(400, 268, 'The kids found their eggs first!', {
      fontSize: '24px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 316, 'Back to the street...', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ccffcc',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(51);

    this.tweens.add({
      targets: flash, alpha: 0, duration: 1000,
      onComplete: () => { flash.destroy(); this.cleanupScene(); this.scene.start('StreetScene'); },
    });
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, {
      fontSize: '15px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF69B4', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 28, alpha: 0, duration: 650,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.player.cleanup();
    this.timerText?.destroy();
    this.promptText?.destroy();
  }
}
