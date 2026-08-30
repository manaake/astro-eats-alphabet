import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { getStore, isStatusActive } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

interface ShopProduct {
  x: number;
  y: number;
  name: string;
  description: string;
  cost: number;
  color: number;
  effect(store: ReturnType<typeof getStore>): void;
  canBuy(store: ReturnType<typeof getStore>): boolean;
  reason(store: ReturnType<typeof getStore>): string;
}

export class ShopScene extends Phaser.Scene {
  private player!: Player;
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private transitioning: boolean = false;
  private promptText!: Phaser.GameObjects.Text;
  private bonesText!: Phaser.GameObjects.Text;
  private products: ShopProduct[] = [];

  constructor() {
    super({ key: 'ShopScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;

    const hud = this.scene.get('HudScene') as any;
    if (hud?.setSceneLabel) hud.setSceneLabel('SHOP');

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.drawEnvironment();

    this.player = new Player(this, 400, 500);

    this.products = [
      {
        x: 180, y: 300,
        name: 'Stink Spray',
        description: 'Kids & Animal Control flee!\n20 seconds of protection',
        cost: 3,
        color: 0x4CAF50,
        canBuy: (s) => s.bones >= 3 && !isStatusActive(s.stinkUntil),
        reason: (s) => s.bones < 3
          ? `Need 3 bones (have ${s.bones})`
          : 'Stink already active!',
        effect: (s) => { s.stinkUntil = Date.now() + 20000; s.bones -= 3; },
      },
      {
        x: 400, y: 300,
        name: 'Speed Kibble',
        description: 'Run 50% faster!\n30 seconds',
        cost: 2,
        color: 0xFF9800,
        canBuy: (s) => s.bones >= 2 && !isStatusActive(s.speedBoostUntil),
        reason: (s) => s.bones < 2
          ? `Need 2 bones (have ${s.bones})`
          : 'Speed already active!',
        effect: (s) => { s.speedBoostUntil = Date.now() + 30000; s.bones -= 2; },
      },
      {
        x: 620, y: 300,
        name: 'Ink Refill',
        description: 'Reset octopus ink cooldown\nRequires Octopus Power',
        cost: 3,
        color: 0x9C27B0,
        canBuy: (s) => s.bones >= 3 && s.hasOctopusPower && isStatusActive(s.invisibilityCooldownUntil),
        reason: (s) => !s.hasOctopusPower
          ? 'Need Octopus Power (eat O at Beach!)'
          : s.bones < 3
          ? `Need 3 bones (have ${s.bones})`
          : 'Ink is already ready!',
        effect: (s) => { s.invisibilityCooldownUntil = 0; s.bones -= 3; },
      },
    ];

    this.promptText = this.add.text(400, 565, '', {
      fontSize: '13px', fontFamily: 'monospace', color: '#ffffff',
      backgroundColor: '#000000cc', padding: { x: 12, y: 6 },
      align: 'center',
    }).setOrigin(0.5).setDepth(10);

    this.bonesText = this.add.text(720, 68, '', {
      fontSize: '18px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(10);

    // EXIT zone
    const exitZone = this.add.zone(50, 548, 70, 48);
    this.physics.add.existing(exitZone, true);
    this.physics.add.overlap(this.player, exitZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      getStore().streetEntryFrom = 'shop';
      this.cleanupScene();
      this.scene.start('StreetScene');
    });
  }

  private drawEnvironment() {
    const g = this.sceneGraphics;
    g.clear();

    // Wooden floor
    g.fillStyle(0x8B6914, 1);
    g.fillRect(0, 0, WORLD_W, WORLD_H);
    for (let y = 0; y < 600; y += 50) {
      g.fillStyle(0x7B5914, 0.35);
      g.fillRect(0, y, WORLD_W, 3);
    }
    for (let x = 0; x < 800; x += 130) {
      g.fillStyle(0x7B5914, 0.15);
      g.fillRect(x, 0, 3, WORLD_H);
    }

    // Shelf back wall
    g.fillStyle(0xC49A6C, 1);
    g.fillRect(80, 145, 640, 210);
    // Shelf planks
    g.fillStyle(0x8B6914, 1);
    g.fillRect(80, 145, 640, 14);
    g.fillRect(80, 350, 640, 14);
    g.fillStyle(0xA07830, 0.5);
    g.fillRect(80, 235, 640, 8);

    // Shop title banner
    g.fillStyle(0x4a2800, 1);
    g.fillRect(200, 70, 400, 60);
    g.lineStyle(3, 0xFFD700, 1);
    g.strokeRect(200, 70, 400, 60);
    this.add.text(400, 100, '⭐ BONE SHOP ⭐', {
      fontSize: '22px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(2);

    // Draw product shelves / frames
    for (const [cx, col] of [[180, 0x4CAF50], [400, 0xFF9800], [620, 0x9C27B0]] as [number, number][]) {
      g.fillStyle(col as number, 0.18);
      g.fillRoundedRect((cx as number) - 70, 150, 140, 200, 8);
      g.lineStyle(2, col as number, 0.7);
      g.strokeRoundedRect((cx as number) - 70, 150, 140, 200, 8);
    }

    // Shop keeper
    g.fillStyle(0x3F51B5, 1);
    g.fillRect(376, 400, 48, 24);   // body
    g.fillStyle(0xFFDAB9, 1);
    g.fillCircle(400, 392, 16);     // head
    g.fillStyle(0x1A237E, 1);
    g.fillRect(382, 376, 36, 8);    // hat brim
    g.fillRect(388, 366, 24, 12);   // hat top
    g.fillStyle(0xFFD700, 1);
    g.fillRect(394, 380, 12, 8);    // badge
    this.add.text(400, 432, 'SHOPKEEPER', {
      fontSize: '8px', fontFamily: 'monospace', color: '#cccccc',
    }).setOrigin(0.5).setDepth(2);

    // Counter
    g.fillStyle(0xA0522D, 1);
    g.fillRect(310, 424, 180, 52);
    g.fillStyle(0xC46A2A, 0.4);
    g.fillRect(310, 424, 180, 10);

    // Exit marker
    g.fillStyle(0xf39c12, 0.3);
    g.fillRoundedRect(15, 524, 70, 48, 6);
    g.lineStyle(2, 0xf39c12, 0.8);
    g.strokeRoundedRect(15, 524, 70, 48, 6);
    this.add.text(50, 548, 'EXIT', {
      fontSize: '11px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(2);

    // Draw static product art
    this.drawAllProductArt();

    // Product names and prices (static)
    const products = [
      { x: 180, name: 'Stink Spray',   desc: 'Kids flee! 20s',   cost: '3 🦴', col: 0x4CAF50 },
      { x: 400, name: 'Speed Kibble',  desc: 'Faster! 30s',      cost: '2 🦴', col: 0xFF9800 },
      { x: 620, name: 'Ink Refill',    desc: 'Reset ink CD',     cost: '3 🦴', col: 0x9C27B0 },
    ];
    for (const p of products) {
      this.add.text(p.x, 320, p.name, {
        fontSize: '11px', fontFamily: 'monospace', fontStyle: 'bold',
        color: '#ffffff', stroke: '#000000', strokeThickness: 2,
      }).setOrigin(0.5).setDepth(2);
      this.add.text(p.x, 334, p.desc, {
        fontSize: '8px', fontFamily: 'monospace', color: '#cccccc',
      }).setOrigin(0.5).setDepth(2);
      this.add.text(p.x, 346, p.cost, {
        fontSize: '12px', fontFamily: 'monospace', fontStyle: 'bold',
        color: '#FFD700', stroke: '#000000', strokeThickness: 1,
      }).setOrigin(0.5).setDepth(2);
    }
  }

  private drawAllProductArt() {
    const g = this.sceneGraphics;
    const P = 4;

    const f = (cx: number, col: number, row: number, w: number, h: number, color: number) => {
      g.fillStyle(color, 1);
      g.fillRect((cx - 4 * P) + col * P, (195) + row * P, w * P, h * P);
    };

    // Stink Spray (green can)
    const sx = 180;
    f(sx, 3, 0, 2, 1, 0x888888);
    f(sx, 2, 1, 4, 5, 0x4CAF50);
    f(sx, 3, 2, 2, 3, 0x388E3C);
    f(sx, 2, 6, 4, 2, 0x666666);
    g.fillStyle(0xAEFF00, 0.7);
    for (let i = 0; i < 3; i++) {
      g.fillRect((sx - 4 * P) + 6 * P, 195 + (1 + i * 2) * P, 2 * P, P);
    }

    // Speed Kibble (treat + bolt)
    const kx = 400;
    f(kx, 1, 2, 6, 4, 0xFF9800);
    f(kx, 0, 3, 8, 2, 0xF57C00);
    f(kx, 2, 1, 4, 1, 0xFFB74D);
    f(kx, 2, 6, 4, 1, 0xE65100);
    // lightning bolt
    f(kx, 4, 1, 1, 3, 0xFFFF00);
    f(kx, 3, 4, 2, 1, 0xFFFF00);
    f(kx, 4, 4, 2, 2, 0xFFFF00);

    // Ink Refill (purple cartridge)
    const ix = 620;
    f(ix, 2, 0, 4, 2, 0x7B1FA2);
    f(ix, 1, 2, 6, 4, 0x9C27B0);
    f(ix, 2, 3, 4, 2, 0xAB47BC);
    f(ix, 3, 6, 2, 2, 0x6A1B9A);
    g.fillStyle(0xCE93D8, 0.8);
    g.fillCircle((ix - 4 * P) + 6 * P + 4, 195 + 5 * P, 4);
    g.fillCircle((ix - 4 * P) + 5 * P, 195 + 7 * P, 3);
  }

  update(_time: number, _delta: number) {
    if (this.transitioning) return;
    const store = getStore();

    this.player.update();
    this.bonesText.setText(`Bones: ${store.bones}`);

    let nearestProduct: ShopProduct | null = null;
    let nearestDist = Infinity;
    for (const p of this.products) {
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, p.x, p.y);
      if (dist < 75 && dist < nearestDist) {
        nearestDist = dist;
        nearestProduct = p;
      }
    }

    if (nearestProduct) {
      const p = nearestProduct;
      if (!p.canBuy(store)) {
        this.promptText.setText(p.reason(store));
      } else {
        this.promptText.setText(`Press E to buy ${p.name} (${p.cost} bones)`);
        if (this.player.isEPressed()) {
          p.effect(store);
          this.showEffect(p.x, p.y - 80, `Bought ${p.name}!`);
        }
      }
    } else {
      this.promptText.setText('Walk to EXIT (bottom-left) to leave | Walk to items to buy');
    }

    if (this.player.isSpacePressed()) {
      this.player.bark(this, []);
    }
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, {
      fontSize: '14px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 40, alpha: 0, duration: 1500,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.player.cleanup();
    if (this.promptText) this.promptText.destroy();
    if (this.bonesText) this.bonesText.destroy();
  }
}
