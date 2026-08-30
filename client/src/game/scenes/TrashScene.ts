import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { getStore } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

const COMPOST_X = 400;
const COMPOST_Y = 330;
const GULPS_NEEDED = 15;
const TIME_LIMIT = 45000;

const GULLS_INIT = [
  { x: -30, y: 115, speed: 62 },
  { x: -80, y: 175, speed: 82 },
  { x: -140, y: 88, speed: 54 },
];

export class TrashScene extends Phaser.Scene {
  private player!:       Player;
  private bgG!:          Phaser.GameObjects.Graphics;
  private compostG!:     Phaser.GameObjects.Graphics;
  private gulps:         number = 0;
  private timeLeft:      number = TIME_LIMIT;
  private transitioning: boolean = false;
  private timerText!:    Phaser.GameObjects.Text;
  private promptText!:   Phaser.GameObjects.Text;
  private gulls: { x: number; y: number; speed: number }[] = [];

  constructor() {
    super({ key: 'TrashScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;
    this.gulps = 0;
    this.timeLeft = TIME_LIMIT;
    this.gulls = GULLS_INIT.map(g => ({ ...g }));

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.bgG     = this.add.graphics().setDepth(0);
    this.compostG = this.add.graphics().setDepth(2);

    this.player = new Player(this, 400, 460);

    const fanfare = this.add.text(400, 196, 'SECRET TRASH LEVEL!', {
      fontSize: '26px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#9CCC65', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(20);
    const hint = this.add.text(400, 238, 'Eat the compost pile before the seagulls notice!', {
      fontSize: '11px', fontFamily: 'monospace',
      color: '#cccc88', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.time.delayedCall(2600, () => { fanfare.destroy(); hint.destroy(); });

    this.timerText = this.add.text(400, 28, '', {
      fontSize: '16px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#9CCC65', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    this.promptText = this.add.text(400, 568, 'Press E near the compost pile to eat it!', {
      fontSize: '12px', fontFamily: 'monospace', color: '#cccc88',
      backgroundColor: '#00000088', padding: { x: 10, y: 4 },
    }).setOrigin(0.5).setDepth(10);
  }

  update(_t: number, delta: number) {
    if (this.transitioning) return;

    for (const gull of this.gulls) {
      gull.x += gull.speed * delta / 1000;
      if (gull.x > WORLD_W + 50) gull.x = -50;
    }

    this.drawBackground();
    this.drawCompost(this.gulps / GULPS_NEEDED);
    this.player.update();

    this.timeLeft -= delta;

    const compostDist = Phaser.Math.Distance.Between(
      this.player.x, this.player.y, COMPOST_X, COMPOST_Y,
    );
    const nearCompost = compostDist < 72;

    if (nearCompost && this.gulps < GULPS_NEEDED) {
      this.promptText.setText(`Press E to eat compost! [${this.gulps}/${GULPS_NEEDED}]`);
      if (this.player.isEPressed()) {
        this.gulps++;
        const sounds = ['Munch!', 'Crunch!', 'GULP!', 'Slurp!', 'Nom!'];
        this.showEffect(COMPOST_X, COMPOST_Y - 30, sounds[Math.floor(Math.random() * sounds.length)]);
        if (this.gulps >= GULPS_NEEDED) { this.triggerWin(); return; }
      }
    } else if (!nearCompost) {
      this.promptText.setText(`Walk to the compost pile! ${GULPS_NEEDED - this.gulps} bites left`);
    }

    if (this.timeLeft <= 0) { this.triggerFail(); return; }

    const secs = Math.ceil(this.timeLeft / 1000);
    this.timerText.setText(`Time: ${secs}s  |  ${GULPS_NEEDED - this.gulps} bites left`);
    this.timerText.setColor(secs <= 10 && Math.sin(Date.now() / 200) > 0 ? '#ff0000' : '#9CCC65');
  }

  private drawBackground() {
    const g = this.bgG;
    g.clear();

    // Grungy overcast sky
    g.fillStyle(0x4A4438, 1);
    g.fillRect(0, 0, WORLD_W, 255);
    // Dark storm clouds
    for (const [cx, cy, s] of [[110, 75, 1.1], [340, 55, 1.3], [590, 85, 1.0], [740, 65, 0.9]] as [number,number,number][]) {
      g.fillStyle(0x3A362C, 0.75);
      g.fillEllipse(cx, cy, 104 * s, 44 * s);
      g.fillEllipse(cx - 30 * s, cy + 12 * s, 72 * s, 32 * s);
      g.fillEllipse(cx + 30 * s, cy + 8 * s, 60 * s, 28 * s);
    }

    // Corrugated metal fence
    g.fillStyle(0x546E7A, 0.85);
    g.fillRect(0, 226, WORLD_W, 16);
    for (let x = 0; x < WORLD_W; x += 18) {
      g.fillStyle(0x607D8B, 0.65);
      g.fillRect(x, 194, 7, 52);
      if (x % 54 === 0) {
        g.fillStyle(0xBF360C, 0.45);
        g.fillRect(x + 1, 208, 5, 10);
      }
    }
    // Fence top wire
    g.lineStyle(2, 0x78909C, 0.6);
    g.beginPath();
    g.moveTo(0, 196);
    g.lineTo(WORLD_W, 196);
    g.strokePath();

    // Muddy ground
    g.fillStyle(0x3E2723, 1);
    g.fillRect(0, 242, WORLD_W, WORLD_H - 242);
    g.fillStyle(0x4E342E, 0.5);
    for (let i = 0; i < 9; i++) {
      g.fillEllipse(55 + i * 88, 370 + Math.sin(i * 1.6) * 38, 76, 22);
    }

    // Trash bags
    for (const [bx, by] of [[72, 388], [178, 446], [554, 408], [648, 462], [718, 382]] as [number,number][]) {
      g.fillStyle(0x1A1A1A, 0.92);
      g.fillEllipse(bx, by, 44, 36);
      g.fillStyle(0x2A2A2A, 0.7);
      g.fillEllipse(bx, by - 14, 28, 18);
      g.fillStyle(0x333333, 1);
      g.fillRect(bx - 4, by - 22, 8, 5);
    }

    // Old tyres
    for (const [tx, ty] of [[138, 458], [628, 448]] as [number,number][]) {
      g.lineStyle(8, 0x1A1A1A, 0.92);
      g.strokeCircle(tx, ty, 18);
      g.lineStyle(4, 0x333333, 0.6);
      g.strokeCircle(tx, ty, 10);
    }

    // Crushed cans
    for (const [cx2, cy2, col] of [[292, 428, 0xB71C1C], [488, 468, 0x1565C0], [574, 392, 0xF9A825]] as [number,number,number][]) {
      g.fillStyle(col, 0.8);
      g.fillRoundedRect(cx2 - 8, cy2 - 4, 17, 10, 2);
      g.fillStyle(0xFFFFFF, 0.15);
      g.fillRect(cx2 - 6, cy2 - 3, 4, 7);
    }

    // Seagulls
    for (const gull of this.gulls) {
      g.fillStyle(0xDDDDDD, 0.88);
      g.beginPath();
      g.moveTo(gull.x - 11, gull.y);
      g.lineTo(gull.x - 4, gull.y - 6);
      g.lineTo(gull.x, gull.y - 1);
      g.lineTo(gull.x + 4, gull.y - 6);
      g.lineTo(gull.x + 11, gull.y);
      g.fillPath();
    }
  }

  private drawCompost(eaten: number) {
    const g = this.compostG;
    g.clear();
    const cx = COMPOST_X;
    const cy = COMPOST_Y;
    const shrink = 1 - eaten * 0.65;

    // Shadow
    g.fillStyle(0x000000, 0.2);
    g.fillEllipse(cx, cy + 52 * shrink, 136 * shrink, 20);

    // Mound layers (bottom to top)
    const layers = [
      { col: 0x33691E, h: 0,   w: 88 },
      { col: 0x4CAF50, h: -13, w: 76 },
      { col: 0x388E3C, h: -26, w: 62 },
      { col: 0x2E7D32, h: -38, w: 46 },
      { col: 0x558B2F, h: -50, w: 28 },
    ];
    for (const lyr of layers) {
      g.fillStyle(lyr.col, 0.96);
      g.fillEllipse(cx, cy + lyr.h * shrink, lyr.w * shrink, 28 * shrink);
    }

    // Organic surface bits
    if (shrink > 0.25) {
      const bits: [number, number, number][] = [
        [-20, -12, 0x8BC34A], [16, -9, 0x795548],
        [-7, -22, 0x4CAF50], [21, -20, 0x6D4C41], [-14, -32, 0x558B2F],
      ];
      for (const [bx, by, bc] of bits) {
        g.fillStyle(bc, 0.9);
        g.fillCircle(cx + bx * shrink, cy + by * shrink, 4 * shrink);
      }
    }

    // Steam wisps
    const t = Date.now();
    for (let i = 0; i < 4; i++) {
      const sx = cx + (i - 1.5) * 14;
      const phase = (t / 38 + i * 11) % 32;
      const sy = cy - 52 * shrink - phase;
      const sa = Math.max(0, 0.42 - phase / 32) * shrink;
      g.fillStyle(0xA5D6A7, sa);
      g.fillEllipse(sx, sy, 10, 15);
    }
  }

  private triggerWin() {
    this.transitioning = true;
    const store = getStore();
    store.hasMegaStench = true;
    store.streetEntryFrom = 'trash';

    const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.82).setDepth(50);
    this.add.text(400, 158, 'MEGA STENCH UNLOCKED!', {
      fontSize: '30px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#9CCC65', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 214, 'Astro now carries the mightiest fart in the land', {
      fontSize: '13px', fontFamily: 'monospace', color: '#ccddcc',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 260, 'Press Q in the street to unleash it!', {
      fontSize: '14px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#76FF03', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 296, 'ALL nearby kids will flee in absolute disgust!', {
      fontSize: '11px', fontFamily: 'monospace', color: '#aaccaa',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 326, '(50s cooldown between uses)', {
      fontSize: '10px', fontFamily: 'monospace', color: '#888866',
    }).setOrigin(0.5).setDepth(51);

    this.time.delayedCall(4200, () => {
      bg.destroy();
      this.cleanupScene();
      this.scene.start('StreetScene');
    });
  }

  private triggerFail() {
    this.transitioning = true;
    getStore().streetEntryFrom = 'trash';

    const flash = this.add.rectangle(400, 300, 800, 600, 0x33691E, 0.6).setDepth(50);
    this.add.text(400, 254, 'A seagull chased you off!', {
      fontSize: '26px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 300, 'Back to the street...', {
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
      fontSize: '14px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#9CCC65', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 28, alpha: 0, duration: 640,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.player.cleanup();
    this.timerText?.destroy();
    this.promptText?.destroy();
  }
}
