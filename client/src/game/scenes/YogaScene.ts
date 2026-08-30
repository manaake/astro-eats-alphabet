import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { getStore } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

const CHAI_X = 400;
const CHAI_Y = 350;
const CHAI_DRINKS_NEEDED = 20;
const EYES_OPEN_MS = 30000;

// Positions and colours for 6 meditating people
const PEOPLE = [
  { x: 155, y: 372 }, { x: 255, y: 362 }, { x: 355, y: 352 },
  { x: 455, y: 362 }, { x: 555, y: 372 }, { x: 455, y: 432 },
];
const SHIRT_COLS  = [0xFF5722, 0x9C27B0, 0x2196F3, 0x4CAF50, 0xFF9800, 0xE91E63];
const SKIN_TONES  = [0xFFDAB9, 0xD2956A, 0xFFDAB9, 0xC68642, 0xFFDAB9, 0xD2956A];
const MAT_COLS    = [0xFF5722, 0x9C27B0, 0x2196F3, 0x4CAF50, 0xFF9800, 0xF44336];

export class YogaScene extends Phaser.Scene {
  private player!:      Player;
  private bgG!:         Phaser.GameObjects.Graphics;
  private peopleG!:     Phaser.GameObjects.Graphics;
  private chaiG!:       Phaser.GameObjects.Graphics;
  private drinks:       number = 0;
  private timeLeft:     number = EYES_OPEN_MS;
  private transitioning: boolean = false;
  private bgSteamOff:   number = 0;
  private timerText!:   Phaser.GameObjects.Text;
  private promptText!:  Phaser.GameObjects.Text;
  private chaiLabel!:   Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'YogaScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;
    this.drinks        = 0;
    this.timeLeft      = EYES_OPEN_MS;
    this.bgSteamOff    = 0;

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.bgG     = this.add.graphics().setDepth(0);
    this.peopleG = this.add.graphics().setDepth(2);
    this.chaiG   = this.add.graphics().setDepth(3);

    this.player = new Player(this, 400, 450);

    this.chaiLabel = this.add.text(CHAI_X, CHAI_Y + 58, 'CHAI', {
      fontSize: '12px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(4);

    // Fanfare
    const fanfare = this.add.text(400, 190, 'SECRET YOGA LEVEL!', {
      fontSize: '26px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF6B35', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(20);
    const hint = this.add.text(400, 230, 'Drink all the chai before they open their eyes!', {
      fontSize: '12px', fontFamily: 'monospace',
      color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.time.delayedCall(2600, () => { fanfare.destroy(); hint.destroy(); });

    this.timerText = this.add.text(400, 28, '', {
      fontSize: '16px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF6B35', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    this.promptText = this.add.text(400, 568, 'Press E near the chai pot to drink!', {
      fontSize: '12px', fontFamily: 'monospace', color: '#ffffff',
      backgroundColor: '#00000088', padding: { x: 10, y: 4 },
    }).setOrigin(0.5).setDepth(10);
  }

  update(_t: number, delta: number) {
    if (this.transitioning) return;

    this.bgSteamOff = (this.bgSteamOff + delta * 0.08) % 30;

    this.drawBackground();
    this.drawPeople(false);
    this.drawChai(1 - this.drinks / CHAI_DRINKS_NEEDED);
    this.player.update();

    this.timeLeft -= delta;

    const chaiDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, CHAI_X, CHAI_Y);
    const nearChai = chaiDist < 65;

    if (nearChai && this.drinks < CHAI_DRINKS_NEEDED) {
      this.promptText.setText(`Press E to gulp chai! [${this.drinks}/${CHAI_DRINKS_NEEDED}]`);
      if (this.player.isEPressed()) {
        this.drinks++;
        this.showEffect(CHAI_X, CHAI_Y - 40, 'Gulp!');
        if (this.drinks >= CHAI_DRINKS_NEEDED) { this.triggerSuccess(); return; }
      }
    } else if (!nearChai) {
      this.promptText.setText('Walk to the big chai pot and press E to drink!');
    }

    if (this.timeLeft <= 0) { this.triggerFail(); return; }

    const secs = Math.ceil(this.timeLeft / 1000);
    this.timerText.setText(`Eyes open in: ${secs}s  |  ${this.drinks}/${CHAI_DRINKS_NEEDED} gulps`);
    if (secs <= 8) this.timerText.setColor('#ff0000');
    else this.timerText.setColor('#FF6B35');
  }

  private drawBackground() {
    const g = this.bgG;
    g.clear();

    // Sky
    g.fillStyle(0x87CEEB, 1);
    g.fillRect(0, 0, WORLD_W, 280);

    // Distant hills
    g.fillStyle(0x66BB6A, 0.5);
    g.fillEllipse(150, 280, 300, 100);
    g.fillEllipse(500, 270, 280, 90);
    g.fillEllipse(720, 275, 240, 80);

    // Ground
    g.fillStyle(0x4CAF50, 1);
    g.fillRect(0, 270, WORLD_W, WORLD_H - 270);
    g.fillStyle(0x388E3C, 0.4);
    for (let i = 0; i < 9; i++) {
      g.fillEllipse(50 + i * 88, 390 + Math.sin(i * 1.9) * 35, 70, 22);
    }

    // Trees flanking scene
    const trees = [{ x: 60, y: 248 }, { x: 160, y: 238 }, { x: 610, y: 242 }, { x: 720, y: 250 }];
    for (const tr of trees) {
      g.fillStyle(0x795548, 1);
      g.fillRect(tr.x - 5, tr.y, 10, 55);
      g.fillStyle(0x2E7D32, 1);
      g.fillCircle(tr.x, tr.y, 30);
      g.fillStyle(0x388E3C, 0.6);
      g.fillCircle(tr.x - 12, tr.y + 8, 18);
    }

    // Flower border
    const fCols = [0xFF69B4, 0xFFD700, 0xFF4500, 0xFFFFFF, 0xFF69B4, 0xFFD700];
    for (let i = 0; i < 18; i++) {
      const fc = fCols[i % fCols.length];
      g.fillStyle(fc, 0.9);
      g.fillCircle(24 + i * 44, 280 + Math.sin(i * 0.7) * 5, 5);
      g.fillStyle(0xFFFF00, 1);
      g.fillCircle(24 + i * 44, 280 + Math.sin(i * 0.7) * 5, 2);
    }

    // Yoga mats
    for (let i = 0; i < 6; i++) {
      const { x, y } = PEOPLE[i];
      g.fillStyle(MAT_COLS[i], 0.8);
      g.fillRoundedRect(x - 24, y + 2, 48, 16, 4);
    }

    // Steam from chai pot
    for (let j = 0; j < 5; j++) {
      const steamX = CHAI_X + (j - 2) * 10;
      const steamY = CHAI_Y - 40 - ((this.bgSteamOff + j * 7) % 30);
      const fullness = 1 - this.drinks / CHAI_DRINKS_NEEDED;
      const sa = Math.max(0, 0.55 - (this.bgSteamOff + j * 7) % 30 / 30) * fullness;
      g.fillStyle(0xFFFFFF, sa);
      g.fillEllipse(steamX, steamY, 9, 13);
    }
  }

  private drawPeople(eyesOpen: boolean) {
    const g = this.peopleG;
    g.clear();

    for (let i = 0; i < 6; i++) {
      const { x, y } = PEOPLE[i];
      const skin  = SKIN_TONES[i];
      const shirt = SHIRT_COLS[i];

      // Shirt/torso
      g.fillStyle(shirt, 1);
      g.fillRoundedRect(x - 12, y - 10, 24, 18, 3);

      // Head
      g.fillStyle(skin, 1);
      g.fillCircle(x, y - 18, 9);

      // Hair
      g.fillStyle(0x333333, 1);
      g.fillEllipse(x, y - 25, 16, 10);

      // Eyes
      g.fillStyle(0x333333, 1);
      if (eyesOpen) {
        g.fillCircle(x - 3, y - 18, 2);
        g.fillCircle(x + 3, y - 18, 2);
      } else {
        g.fillRect(x - 5, y - 19, 4, 2);
        g.fillRect(x + 1, y - 19, 4, 2);
      }

      // Crossed legs (lotus)
      g.fillStyle(shirt, 0.75);
      g.fillEllipse(x - 15, y + 10, 18, 10);
      g.fillEllipse(x + 15, y + 10, 18, 10);

      // Hands on knees
      g.fillStyle(skin, 1);
      g.fillCircle(x - 17, y + 6, 3);
      g.fillCircle(x + 17, y + 6, 3);

      // Subtle "om" aura
      if (!eyesOpen) {
        const aura = Math.sin(Date.now() / 900 + i) * 0.1 + 0.12;
        g.fillStyle(0xFFD700, aura);
        g.fillCircle(x, y - 32, 5);
      }
    }
  }

  private drawChai(fullness: number) {
    const g = this.chaiG;
    g.clear();
    const cx = CHAI_X;
    const cy = CHAI_Y;

    // Pot base shadow
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(cx, cy + 46, 72, 14);

    // Pot body
    g.fillStyle(0x8B5E2A, 1);
    g.fillEllipse(cx, cy + 12, 72, 82);

    // Pot neck
    g.fillStyle(0x7A4F1A, 1);
    g.fillEllipse(cx, cy - 26, 54, 20);

    // Chai liquid
    if (fullness > 0.02) {
      const liqH = Math.max(6, fullness * 50);
      g.fillStyle(0xC07830, 0.9);
      g.fillEllipse(cx, cy - 4 + (50 - liqH) / 2, 50, liqH);
      g.fillStyle(0xDDAA55, 0.7);
      g.fillEllipse(cx, cy - 4 + (50 - liqH) / 2, 46, 6);
    }

    // Gold rim
    g.lineStyle(3, 0xFFD700, 0.9);
    g.strokeEllipse(cx, cy - 26, 56, 22);

    // Handle
    g.lineStyle(5, 0x7A4F1A, 1);
    g.beginPath();
    g.moveTo(cx + 36, cy - 8);
    g.lineTo(cx + 50, cy - 8);
    g.lineTo(cx + 50, cy + 12);
    g.lineTo(cx + 36, cy + 12);
    g.strokePath();

    // Gold ornament dots around body
    g.fillStyle(0xFFD700, 1);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.fillCircle(cx + Math.cos(a) * 32, cy + 12 + Math.sin(a) * 36, 3.5);
    }

    // Percentage drink indicator strip
    if (this.drinks > 0) {
      const pct = this.drinks / CHAI_DRINKS_NEEDED;
      g.fillStyle(0x00ff88, 0.4);
      g.fillRect(cx + 38, cy + 12, 14, -(pct * 40));
      g.lineStyle(1, 0x00ff88, 0.7);
      g.strokeRect(cx + 38, cy - 28, 14, 40);
    }
  }

  private triggerSuccess() {
    this.transitioning = true;
    const store = getStore();
    store.hasDownwardDogPower = true;
    store.streetEntryFrom = 'yoga';

    this.drawPeople(false);

    const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.75).setDepth(50);
    this.add.text(400, 190, 'NAMASTE!', {
      fontSize: '44px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF6B35', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 256, 'DOWNWARD DOG unlocked!', {
      fontSize: '20px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 296, 'Press Q near Animal Control to make them', {
      fontSize: '12px', fontFamily: 'monospace', color: '#aaffaa',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 316, 'meditate instead of chasing you!', {
      fontSize: '12px', fontFamily: 'monospace', color: '#aaffaa',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(51);

    this.time.delayedCall(3600, () => {
      bg.destroy();
      this.cleanupScene();
      this.scene.start('StreetScene');
    });
  }

  private triggerFail() {
    this.transitioning = true;
    getStore().streetEntryFrom = 'yoga';

    this.drawPeople(true);

    const flash = this.add.rectangle(400, 300, 800, 600, 0xFF4444, 0.6).setDepth(50);
    this.add.text(400, 260, 'They opened their eyes!', {
      fontSize: '30px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 315, 'RUN! Back to the street...', {
      fontSize: '16px', fontFamily: 'monospace', color: '#ffcccc',
      stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(51);

    this.tweens.add({
      targets: flash, alpha: 0, duration: 1200,
      onComplete: () => { flash.destroy(); this.cleanupScene(); this.scene.start('StreetScene'); },
    });
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, {
      fontSize: '15px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FF6B35', stroke: '#000000', strokeThickness: 2,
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
    this.chaiLabel?.destroy();
  }
}
