import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { getStore } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

interface CageBar {
  x: number;
  y: number;
  bites: number;
  eaten: boolean;
}

const TOP_Y   = 388;
const BOT_Y   = 490;
const BITES_NEEDED = 3;

export class PoundScene extends Phaser.Scene {
  private player!: Player;
  private cageBars: CageBar[] = [];
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private barGraphics!: Phaser.GameObjects.Graphics;
  private transitioning: boolean = false;
  private promptText!: Phaser.GameObjects.Text;
  private titleText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'PoundScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.barGraphics = this.add.graphics().setDepth(3);

    this.drawEnvironment();

    this.player = new Player(this, 400, 430);

    // 5 vertical bars across the bottom of the cage
    this.cageBars = [
      { x: 265, y: 440, bites: 0, eaten: false },
      { x: 315, y: 440, bites: 0, eaten: false },
      { x: 365, y: 440, bites: 0, eaten: false },
      { x: 415, y: 440, bites: 0, eaten: false },
      { x: 465, y: 440, bites: 0, eaten: false },
    ];

    this.titleText = this.add.text(400, 30, '🐾 CITY POUND — Eat through the bars! 🐾', {
      fontSize: '13px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ff4444', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(10);

    this.promptText = this.add.text(400, 565, 'Walk to a bar and press E to bite it', {
      fontSize: '13px', fontFamily: 'monospace', color: '#ffffff',
      backgroundColor: '#000000cc', padding: { x: 12, y: 6 },
    }).setOrigin(0.5).setDepth(10);
  }

  private drawEnvironment() {
    const g = this.sceneGraphics;
    g.clear();

    // Dark cell background
    g.fillStyle(0x18181e, 1);
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Concrete floor
    g.fillStyle(0x3e3e4e, 1);
    g.fillRect(0, 390, WORLD_W, 210);
    // Floor cracks
    g.lineStyle(1, 0x2a2a3a, 1);
    for (let fx = 60; fx < 800; fx += 120) {
      g.lineBetween(fx, 400, fx + 50, 440);
    }

    // Cell ceiling bar
    g.fillStyle(0x8a8a8a, 1);
    g.fillRect(230, 115, 340, 14);

    // Side wall bars (left)
    g.fillStyle(0x7a7a7a, 1);
    g.fillRect(230, 115, 10, 280);
    for (let by = 130; by < 390; by += 30) {
      g.fillRect(230, by, 10, 16);
    }

    // Side wall bars (right)
    g.fillRect(560, 115, 10, 280);
    for (let by = 130; by < 390; by += 30) {
      g.fillRect(560, by, 10, 16);
    }

    // Drains on floor
    g.fillStyle(0x2a2a3a, 1);
    g.fillCircle(320, 460, 8);
    g.fillCircle(480, 470, 8);

    // Water bowl
    g.fillStyle(0x2a5a8a, 0.8);
    g.fillEllipse(320, 360, 58, 20);
    g.fillStyle(0x3a7ab8, 0.5);
    g.fillEllipse(320, 358, 42, 14);

    // Dog bone (sad) on floor
    g.fillStyle(0xEEDDCC, 1);
    g.fillCircle(480, 355, 7);
    g.fillCircle(500, 355, 7);
    g.fillRect(483, 351, 14, 8);
    g.fillCircle(480, 365, 5);
    g.fillCircle(500, 365, 5);

    // Wall notice
    g.fillStyle(0x2a2a3a, 1);
    g.fillRect(300, 72, 200, 36);
    g.lineStyle(1, 0xff4444, 0.6);
    g.strokeRect(300, 72, 200, 36);
    this.add.text(400, 90, '⚠ CITY POUND ⚠', {
      fontSize: '13px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ff4444',
    }).setOrigin(0.5).setDepth(2);

    // Graffiti
    this.add.text(245, 340, 'BARK!', {
      fontSize: '9px', fontFamily: 'monospace', color: '#555555',
    }).setDepth(1);
    this.add.text(543, 360, 'free\ndogs', {
      fontSize: '8px', fontFamily: 'monospace', color: '#555555', align: 'center',
    }).setDepth(1);
  }

  update(_time: number, _delta: number) {
    if (this.transitioning) return;

    this.player.update();
    this.drawBars();

    // Find nearest bar
    let nearestBar: CageBar | null = null;
    let nearestDist = Infinity;
    for (const bar of this.cageBars) {
      if (bar.eaten) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, bar.x, bar.y);
      if (dist < 55 && dist < nearestDist) {
        nearestDist = dist;
        nearestBar = bar;
      }
    }

    const remaining = this.cageBars.filter(b => !b.eaten).length;

    if (nearestBar) {
      this.promptText.setText(
        `Press E to bite! [${nearestBar.bites}/${BITES_NEEDED} bites] — ${remaining} bars left`
      );
      if (this.player.isEPressed()) {
        nearestBar.bites++;
        this.showEffect(nearestBar.x, nearestBar.y - 20, 'CRUNCH!');
        if (nearestBar.bites >= BITES_NEEDED) {
          nearestBar.eaten = true;
          this.showEffect(nearestBar.x, nearestBar.y - 30, 'BAR DOWN!');
        }
      }
    } else {
      this.promptText.setText(remaining > 0
        ? `Walk to the bottom bars and press E to bite! (${remaining} left)`
        : 'Squeeze through...'
      );
    }

    // Escape check
    if (remaining === 0 && !this.transitioning) {
      this.triggerEscape();
    }
  }

  private drawBars() {
    const g = this.barGraphics;
    g.clear();

    for (const bar of this.cageBars) {
      if (bar.eaten) {
        // Show gap
        g.fillStyle(0x111111, 0.3);
        g.fillRect(bar.x - 6, TOP_Y, 12, BOT_Y - TOP_Y);
        continue;
      }
      const progress = bar.bites / BITES_NEEDED;
      const barAlpha = 1 - progress * 0.5;
      const barW = Math.max(3, 9 - bar.bites * 2);

      g.fillStyle(0x8a8a8a, barAlpha);
      g.fillRect(bar.x - barW / 2, TOP_Y, barW, BOT_Y - TOP_Y);

      // Bite marks
      for (let i = 0; i < bar.bites; i++) {
        g.fillStyle(0x444444, 0.9);
        g.fillRect(bar.x - 7, TOP_Y + 24 + i * 26, 14, 12);
        // Jagged edges
        g.fillStyle(0x666666, 0.6);
        g.fillTriangle(
          bar.x - 7, TOP_Y + 24 + i * 26,
          bar.x - 1, TOP_Y + 30 + i * 26,
          bar.x - 7, TOP_Y + 36 + i * 26,
        );
      }
    }
  }

  private triggerEscape() {
    this.transitioning = true;
    this.promptText.setText('');

    const flash = this.add.rectangle(400, 300, 800, 600, 0x00ff88, 0.4).setDepth(50);
    const txt = this.add.text(400, 300, 'ESCAPED!', {
      fontSize: '48px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#00ff88', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(51);

    this.tweens.add({
      targets: [flash, txt], alpha: 0, duration: 1800,
      onComplete: () => {
        flash.destroy(); txt.destroy();
        getStore().streetEntryFrom = 'pound';
        this.cleanupScene();
        this.scene.start('StreetScene');
      },
    });
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, {
      fontSize: '12px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ff8800', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 30, alpha: 0, duration: 700,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.player.cleanup();
    if (this.promptText) this.promptText.destroy();
    if (this.titleText) this.titleText.destroy();
  }
}
