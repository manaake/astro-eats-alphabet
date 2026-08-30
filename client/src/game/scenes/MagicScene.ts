import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { getStore } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

interface TrashObj {
  x: number;
  y: number;
  w: number;
  h: number;
  color: number;
  speed: number;
}

interface MagicCat {
  x: number;
  y: number;
  vx: number;
  vy: number;
  caught: boolean;
  angle: number;
}

const SURVIVE_MS = 30000;
const MAGIC_SPEED = 220;

export class MagicScene extends Phaser.Scene {
  private player!: Player;
  private bgG!:    Phaser.GameObjects.Graphics;
  private trashG!: Phaser.GameObjects.Graphics;
  private catG!:   Phaser.GameObjects.Graphics;
  private trash: TrashObj[] = [];
  private cats:  MagicCat[] = [];
  private timeLeft: number = SURVIVE_MS;
  private trashTimer: number = 0;
  private catTimer:   number = 3000;
  private transitioning: boolean = false;
  private bgOffset: number = 0;
  private timerText!:  Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'MagicScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;
    this.timeLeft  = SURVIVE_MS;
    this.trash     = [];
    this.cats      = [];
    this.trashTimer = 500;
    this.catTimer   = 3000;
    this.bgOffset   = 0;

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.bgG    = this.add.graphics().setDepth(0);
    this.trashG = this.add.graphics().setDepth(2);
    this.catG   = this.add.graphics().setDepth(3);

    this.player = new Player(this, 110, 300);

    // Spawn some cats
    for (let i = 0; i < 4; i++) {
      this.cats.push({
        x: 250 + Math.random() * 450,
        y: 100 + Math.random() * 400,
        vx: -50 - Math.random() * 40,
        vy: (Math.random() - 0.5) * 60,
        caught: false,
        angle: 0,
      });
    }

    // Fanfare text
    const fanfare = this.add.text(400, 260, '✨ SECRET MAGIC LEVEL! ✨', {
      fontSize: '30px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(20);
    const hint = this.add.text(400, 310, 'Avoid rubbish! Chase cats for bones!', {
      fontSize: '14px', fontFamily: 'monospace',
      color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.time.delayedCall(2800, () => { fanfare.destroy(); hint.destroy(); });

    this.timerText = this.add.text(400, 28, '', {
      fontSize: '20px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    this.promptText = this.add.text(400, 568, 'Press E near a cat to catch it! (+1 bone)', {
      fontSize: '12px', fontFamily: 'monospace', color: '#ffffff',
      backgroundColor: '#00000088', padding: { x: 10, y: 4 },
    }).setOrigin(0.5).setDepth(10);
  }

  update(_t: number, delta: number) {
    if (this.transitioning) return;

    this.bgOffset = (this.bgOffset + delta * 0.06) % 50;
    this.drawBackground();

    this.player.update();
    this.timeLeft -= delta;

    // Spawn trash
    this.trashTimer -= delta;
    if (this.trashTimer <= 0) {
      this.trashTimer = 500 + Math.random() * 700;
      this.spawnTrash();
    }

    // Spawn cats
    this.catTimer -= delta;
    const liveCats = this.cats.filter(c => !c.caught).length;
    if (this.catTimer <= 0 && liveCats < 6) {
      this.catTimer = 3000 + Math.random() * 3000;
      this.cats.push({
        x: 780 + Math.random() * 60,
        y: 80 + Math.random() * 440,
        vx: -55 - Math.random() * 40,
        vy: (Math.random() - 0.5) * 70,
        caught: false,
        angle: Math.PI,
      });
    }

    // Move trash
    this.trash = this.trash.filter(t => {
      t.x -= t.speed * delta / 1000;
      return t.x > -120;
    });

    // Update cats
    const store = getStore();
    for (const cat of this.cats) {
      if (cat.caught) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, cat.x, cat.y);

      if (dist < 100) {
        // Flee fast
        const ang = Phaser.Math.Angle.Between(this.player.x, this.player.y, cat.x, cat.y);
        cat.vx = Math.cos(ang) * 140;
        cat.vy = Math.sin(ang) * 140;
        cat.angle = ang;
      } else {
        // Drift
        cat.vx += (Math.random() - 0.5) * 25;
        cat.vy += (Math.random() - 0.5) * 25;
        cat.vx = Math.max(-90, Math.min(90, cat.vx));
        cat.vy = Math.max(-90, Math.min(90, cat.vy));
      }
      cat.x += cat.vx * delta / 1000;
      cat.y += cat.vy * delta / 1000;
      // Bounce off edges
      if (cat.x > 820) cat.x = 820;
      if (cat.x < 30) { cat.x = 30; cat.vx = Math.abs(cat.vx); }
      cat.y = Math.max(65, Math.min(555, cat.y));

      // Catch cat
      if (dist < 30 && this.player.isEPressed()) {
        cat.caught = true;
        store.bones += 1;
        this.showEffect(cat.x, cat.y - 20, '+1 Bone!');
      }
    }

    this.drawTrash();
    this.drawCats();

    // Collision: trash
    for (const t of this.trash) {
      if (
        this.player.x > t.x - t.w / 2 - 14 &&
        this.player.x < t.x + t.w / 2 + 14 &&
        this.player.y > t.y - t.h / 2 - 14 &&
        this.player.y < t.y + t.h / 2 + 14
      ) {
        this.triggerCrash();
        return;
      }
    }

    if (this.timeLeft <= 0) {
      this.triggerWin();
      return;
    }

    const secs = Math.ceil(this.timeLeft / 1000);
    this.timerText.setText(`Survive: ${secs}s | Bones: ${store.bones}`);

    // Near cat hint
    const closeCat = this.cats.find(c => !c.caught &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, c.x, c.y) < 60);
    this.promptText.setText(closeCat
      ? 'Press E to catch the cat! (+1 bone)'
      : 'Dodge the rubbish! Chase purple cats!');
  }

  private drawBackground() {
    const g = this.bgG;
    g.clear();

    // Night sky
    g.fillStyle(0x050510, 1);
    g.fillRect(0, 0, WORLD_W, WORLD_H);

    // Stars
    g.fillStyle(0xffffff, 0.85);
    const stars = [
      [55,28],[130,72],[210,18],[365,44],[520,26],[660,65],
      [710,18],[780,50],[95,115],[420,85],[610,105],[758,98],
      [30,160],[340,140],[580,150],[740,165],
    ];
    for (const [sx, sy] of stars) {
      g.fillCircle(sx, sy, 1.5);
    }

    // Scrolling rubbish-dump ground
    g.fillStyle(0x3a2a18, 1);
    g.fillRect(0, 510, WORLD_W, 90);
    // Debris on ground
    for (let i = 0; i < 14; i++) {
      const dx = ((i * 62 - this.bgOffset * 1.8) % 820 + 820) % 820;
      g.fillStyle(0x2a1a0a, 1);
      g.fillRoundedRect(dx, 514, 44, 12, 3);
    }

    // Faint orange glow from dump below
    g.fillStyle(0xFF6600, 0.04);
    g.fillRect(0, 450, WORLD_W, 80);

    // Moon
    g.fillStyle(0xFFF8E0, 0.9);
    g.fillCircle(720, 70, 32);
    g.fillStyle(0x050510, 1);
    g.fillCircle(735, 62, 28);

    // Rubbish dump silhouette hills
    g.fillStyle(0x1e1408, 0.8);
    for (let i = 0; i < 10; i++) {
      const bx = ((i * 90 - this.bgOffset) % 900 + 900) % 900;
      const bh = 30 + Math.sin(i * 1.3) * 20;
      g.fillEllipse(bx, 510, 100 + bh, bh);
    }
  }

  private spawnTrash() {
    const types = [
      { w: 62, h: 22, color: 0x8B6914 }, // mattress
      { w: 28, h: 30, color: 0x424242 }, // bin
      { w: 52, h: 26, color: 0x607D8B }, // car hood
      { w: 32, h: 48, color: 0x795548 }, // wardrobe
      { w: 44, h: 30, color: 0x546E7A }, // fridge
      { w: 22, h: 22, color: 0x9E9E9E }, // box
    ];
    const t = types[Math.floor(Math.random() * types.length)];
    this.trash.push({
      x: 860,
      y: 90 + Math.random() * 390,
      w: t.w,
      h: t.h,
      color: t.color,
      speed: 80 + Math.random() * 80,
    });
  }

  private drawTrash() {
    const g = this.trashG;
    g.clear();
    for (const t of this.trash) {
      g.fillStyle(t.color, 1);
      g.fillRoundedRect(t.x - t.w / 2, t.y - t.h / 2, t.w, t.h, 4);
      // Highlight
      g.fillStyle(0xffffff, 0.08);
      g.fillRect(t.x - t.w / 2 + 2, t.y - t.h / 2 + 2, t.w - 4, 4);
      // Shadow
      g.fillStyle(0x000000, 0.25);
      g.fillRect(t.x - t.w / 2 + 3, t.y + t.h / 2 - 5, t.w - 6, 4);
    }
  }

  private drawCats() {
    const g = this.catG;
    g.clear();
    for (const cat of this.cats) {
      if (cat.caught) continue;
      g.fillStyle(0x9b59b6, 1);
      g.fillCircle(cat.x, cat.y, 10);
      g.fillTriangle(cat.x - 8, cat.y - 8, cat.x - 4, cat.y - 16, cat.x, cat.y - 8);
      g.fillTriangle(cat.x + 8, cat.y - 8, cat.x + 4, cat.y - 16, cat.x, cat.y - 8);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(cat.x - 3, cat.y, 2);
      g.fillCircle(cat.x + 3, cat.y, 2);
      // Tail
      g.lineStyle(2, 0x7a3f96, 1);
      g.beginPath();
      g.moveTo(cat.x, cat.y + 10);
      g.lineTo(cat.x - 12, cat.y + 18);
      g.strokePath();
    }
  }

  private triggerCrash() {
    if (this.transitioning) return;
    this.transitioning = true;

    const flash = this.add.rectangle(400, 300, 800, 600, 0xff2200, 0.65).setDepth(50);
    this.add.text(400, 280, '💥 CRASH!', {
      fontSize: '40px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 340, 'Back to the street...', {
      fontSize: '18px', fontFamily: 'monospace',
      color: '#ffcccc', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(51);

    this.tweens.add({
      targets: flash, alpha: 0, duration: 1200,
      onComplete: () => { getStore().streetEntryFrom = 'magic'; this.cleanupScene(); this.scene.start('StreetScene'); },
    });
  }

  private triggerWin() {
    if (this.transitioning) return;
    this.transitioning = true;

    getStore().bones += 5;

    const bg = this.add.rectangle(400, 300, 800, 600, 0x000000, 0.75).setDepth(50);
    this.add.text(400, 250, '🌟 YOU SURVIVED! 🌟', {
      fontSize: '34px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 4,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 310, '+5 BONUS BONES!', {
      fontSize: '22px', fontFamily: 'monospace',
      color: '#00ff88', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(51);
    this.add.text(400, 360, 'Returning to street...', {
      fontSize: '14px', fontFamily: 'monospace', color: '#cccccc',
    }).setOrigin(0.5).setDepth(51);

    this.time.delayedCall(2800, () => {
      bg.destroy();
      getStore().streetEntryFrom = 'magic';
      this.cleanupScene();
      this.scene.start('StreetScene');
    });
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, {
      fontSize: '14px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 30, alpha: 0, duration: 1000,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.player.cleanup();
    this.timerText?.destroy();
    this.promptText?.destroy();
  }
}
