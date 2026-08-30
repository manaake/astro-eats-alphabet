import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { NPC } from '../entities/NPC';
import { getStore, isStatusActive } from '../store';
import { HudScene } from './HudScene';
import { WORLD_W, WORLD_H } from '../constants';

const EGG_X = 285;
const EGG_Y = 415;

export class HomeScene extends Phaser.Scene {
  private player!: Player;
  private npcs: NPC[] = [];
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private easterEggGfx!: Phaser.GameObjects.Graphics;
  private hud!: HudScene;
  private transitioning: boolean = false;
  private neighborDog!: NPC;
  private sniffCooldown: number = 0;

  constructor() {
    super({ key: 'HomeScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;
    this.sniffCooldown = 0;

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    if (!this.scene.isActive('HudScene')) {
      this.scene.launch('HudScene');
    }
    this.hud = this.scene.get('HudScene') as HudScene;
    this.scene.bringToTop('HudScene');
    this.time.delayedCall(50, () => {
      this.hud?.setSceneLabel?.('HOME');
    });

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.drawEnvironment();

    // Player starts in the yard near Astro's house
    this.player = new Player(this, 200, 470);

    this.walls = this.physics.add.staticGroup();

    // Left fence wall (x=0 to x=360 at y=268)
    this.addStaticWall(180, 268, 360, 14);
    // Right fence wall (x=440 to x=800 at y=268)
    this.addStaticWall(620, 268, 360, 14);
    // Top house wall — prevents going above the houses
    this.addStaticWall(400, 130, 800, 14);

    this.physics.add.collider(this.player, this.walls);

    // 4 wandering kids in the yard
    this.npcs = [];
    this.npcs.push(new NPC(this, 150, 380, 'kid'));
    this.npcs.push(new NPC(this, 350, 440, 'kid'));
    this.npcs.push(new NPC(this, 540, 380, 'kid'));
    this.npcs.push(new NPC(this, 680, 450, 'kid'));

    // Neighbour's dog (Buddy) near the right house
    this.neighborDog = new NPC(this, 610, 355, 'dog');
    this.npcs.push(this.neighborDog);

    for (const npc of this.npcs) {
      this.physics.add.collider(npc, this.walls);
    }

    // Gate exit zone — player must walk through the gap at top-center
    const gateZone = this.add.zone(400, 248, 76, 30);
    this.physics.add.existing(gateZone, true);
    this.physics.add.overlap(this.player, gateZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      getStore().streetEntryFrom = 'home';
      this.cleanupScene();
      this.scene.start('StreetScene');
    });

    // Easter egg hidden in the yard (behind the left tree)
    this.easterEggGfx = this.add.graphics().setDepth(2);

  }

  private addStaticWall(x: number, y: number, w: number, h: number) {
    const wall = this.physics.add.staticSprite(x, y, '');
    wall.setSize(w, h);
    wall.setVisible(false);
    wall.refreshBody();
    this.walls.add(wall);
  }

  private drawEnvironment() {
    const g = this.sceneGraphics;
    g.clear();

    // Sky (above fence)
    g.fillStyle(0x87CEEB, 1);
    g.fillRect(0, 52, WORLD_W, 220);

    // Street hint above fence
    g.fillStyle(0x555555, 0.5);
    g.fillRect(0, 190, WORLD_W, 80);
    // Road markings
    g.lineStyle(2, 0xffff00, 0.4);
    for (let x = 0; x < 800; x += 40) {
      g.beginPath();
      g.moveTo(x, 228);
      g.lineTo(x + 20, 228);
      g.strokePath();
    }

    // Lawn (yard)
    g.fillStyle(0x4CAF50, 1);
    g.fillRect(0, 268, WORLD_W, WORLD_H - 268);

    // Garden path leading to gate
    g.fillStyle(0xC5A98B, 1);
    g.fillRect(363, 268, 74, 160);
    // Path stones
    g.fillStyle(0xB8976A, 0.6);
    for (let py = 280; py < 430; py += 30) {
      g.fillRoundedRect(370, py, 60, 18, 4);
    }

    // ── ASTRO'S HOUSE (left) ──────────────────────────────────────────────
    // House body
    g.fillStyle(0xD7B89A, 1);
    g.fillRect(20, 135, 240, 148);
    // Roof
    g.fillStyle(0x8B3A3A, 1);
    g.fillTriangle(12, 135, 268, 135, 140, 72);
    // Roof highlight
    g.fillStyle(0xA04040, 0.5);
    g.fillTriangle(12, 135, 140, 72, 120, 90);
    // Door
    g.fillStyle(0x8B6914, 1);
    g.fillRoundedRect(100, 220, 50, 63, 5);
    g.fillStyle(0xFFD700, 0.9);
    g.fillCircle(143, 254, 4);
    // Windows
    g.fillStyle(0x87CEEB, 0.9);
    g.fillRect(38, 153, 55, 44);
    g.fillRect(167, 153, 55, 44);
    g.fillStyle(0xFFFFFF, 0.35);
    g.fillRect(38, 153, 27, 22);
    g.fillRect(167, 153, 27, 22);
    g.lineStyle(2, 0x8B6914, 0.8);
    g.strokeRect(38, 153, 55, 44);
    g.strokeRect(167, 153, 55, 44);
    g.lineStyle(1, 0x8B6914, 0.5);
    g.lineBetween(65, 153, 65, 197);
    g.lineBetween(38, 175, 93, 175);
    g.lineBetween(194, 153, 194, 197);
    g.lineBetween(167, 175, 222, 175);
    // Astro's dog-door (small flap at bottom of main door)
    g.fillStyle(0x6B4C10, 1);
    g.fillRoundedRect(113, 260, 24, 18, 3);
    // Label
    this.add.text(140, 232, "ASTRO'S", {
      fontSize: '9px', fontFamily: 'monospace', color: '#4a2900',
      stroke: '#FFD700', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(2);

    // ── NEIGHBOUR'S HOUSE (right) ─────────────────────────────────────────
    g.fillStyle(0xC4D8C0, 1);
    g.fillRect(540, 135, 240, 148);
    // Roof
    g.fillStyle(0x3A6B8B, 1);
    g.fillTriangle(532, 135, 788, 135, 660, 72);
    g.fillStyle(0x4A7B9B, 0.5);
    g.fillTriangle(532, 135, 660, 72, 640, 90);
    // Door
    g.fillStyle(0x5C4033, 1);
    g.fillRoundedRect(618, 220, 50, 63, 5);
    g.fillStyle(0xFFD700, 0.9);
    g.fillCircle(622, 254, 4);
    // Windows
    g.fillStyle(0x87CEEB, 0.9);
    g.fillRect(558, 153, 55, 44);
    g.fillRect(688, 153, 55, 44);
    g.fillStyle(0xFFFFFF, 0.35);
    g.fillRect(558, 153, 27, 22);
    g.fillRect(688, 153, 27, 22);
    g.lineStyle(2, 0x5C4033, 0.8);
    g.strokeRect(558, 153, 55, 44);
    g.strokeRect(688, 153, 55, 44);

    // ── FENCE ─────────────────────────────────────────────────────────────
    // Left section pickets (x=0 to x=360)
    g.fillStyle(0xD4AA70, 1);
    for (let fx = 2; fx < 358; fx += 18) {
      g.fillRoundedRect(fx, 254, 12, 22, 2);
    }
    // Right section pickets (x=440 to x=800)
    for (let fx = 442; fx < 798; fx += 18) {
      g.fillRoundedRect(fx, 254, 12, 22, 2);
    }
    // Horizontal rails
    g.fillStyle(0xB8954A, 1);
    g.fillRect(0, 258, 360, 5);   // left top rail
    g.fillRect(0, 272, 360, 5);   // left bottom rail
    g.fillRect(440, 258, 360, 5); // right top rail
    g.fillRect(440, 272, 360, 5); // right bottom rail

    // ── GATE ──────────────────────────────────────────────────────────────
    // Gate posts
    g.fillStyle(0x8B6014, 1);
    g.fillRect(353, 248, 10, 30);
    g.fillRect(437, 248, 10, 30);
    // Open gate bars (hanging open to the side)
    g.fillStyle(0xC4954A, 0.85);
    g.fillRect(363, 252, 55, 5);  // top bar
    g.fillRect(363, 263, 55, 5);  // middle bar
    g.fillRect(363, 274, 55, 5);  // bottom bar
    g.fillRect(413, 252, 4, 27);  // right upright

    // Gate open arrow hint
    this.add.text(400, 238, '▲ GATE — walk through to escape!', {
      fontSize: '8px', fontFamily: 'monospace', color: '#FFD700',
      stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(2);

    // ── TREES ─────────────────────────────────────────────────────────────
    // Tree left-center
    g.fillStyle(0x6D4C41, 1);
    g.fillRect(417, 398, 7, 34);
    g.fillStyle(0x2E7D32, 1);
    g.fillCircle(420, 388, 28);
    g.fillStyle(0x388E3C, 0.7);
    g.fillCircle(405, 375, 18);

    // Tree right of path
    g.fillStyle(0x6D4C41, 1);
    g.fillRect(267, 422, 7, 28);
    g.fillStyle(0x388E3C, 1);
    g.fillCircle(270, 414, 22);
    g.fillStyle(0x2E7D32, 0.7);
    g.fillCircle(258, 404, 14);

    // Flower beds (along fence)
    const flowerColors = [0xFF69B4, 0xFF4500, 0xFFFF00, 0xFF69B4, 0xFF4500, 0xFFFF00];
    for (let i = 0; i < 6; i++) {
      g.fillStyle(flowerColors[i], 0.9);
      g.fillCircle(280 + i * 14, 283, 5);
      g.fillStyle(0xFFFF00, 0.9);
      g.fillCircle(280 + i * 14, 283, 2);
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle(i % 2 === 0 ? 0xFF69B4 : 0xFFFF00, 0.9);
      g.fillCircle(544 + i * 16, 283, 5);
    }

    // Buddy sign
    this.add.text(615, 326, 'BUDDY', {
      fontSize: '9px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(2);
    this.add.text(615, 316, 'SHIFT to sniff', {
      fontSize: '8px', fontFamily: 'monospace',
      color: '#aaffaa', stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(2);
  }

  update(time: number, delta: number) {
    if (this.transitioning) return;
    const store = getStore();

    this.player.update();
    this.sniffCooldown = Math.max(0, this.sniffCooldown - delta);

    for (const npc of this.npcs) {
      npc.update(time, delta);
    }

    // Super-smell interaction: press Shift near Buddy
    if (this.player.isSniffing && !store.superSmell && this.sniffCooldown <= 0) {
      const dogDist = Phaser.Math.Distance.Between(
        this.player.x, this.player.y,
        this.neighborDog.x, this.neighborDog.y,
      );
      if (dogDist < 55) {
        store.superSmell = true;
        this.sniffCooldown = 3000;
        this.showEffect(this.neighborDog.x, this.neighborDog.y - 30,
          'SUPER SMELL acquired! Find hidden O at Beach!');
      }
    }

    // Easter egg interaction
    if (!store.easterEggFound) {
      this.drawEasterEgg();
      const eggDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, EGG_X, EGG_Y);
      if (eggDist < 42 && !this.transitioning) {
        if (this.player.isEPressed()) {
          store.easterEggFound = true;
          this.showEffect(EGG_X, EGG_Y - 20, 'A secret egg! Easter Hunt incoming!');
          this.transitioning = true;
          this.time.delayedCall(1200, () => {
            this.cleanupScene();
            this.scene.start('EasterScene');
          });
          return;
        }
      }
    } else {
      this.easterEggGfx.clear();
    }

    let prompt: string;
    if (!store.easterEggFound && Phaser.Math.Distance.Between(this.player.x, this.player.y, EGG_X, EGG_Y) < 42) {
      prompt = 'Press E to grab the shiny egg! (secret)';
    } else if (store.superSmell) {
      prompt = 'Super Smell active! Head to BEACH via GATE → STREET to find hidden O';
    } else if (this.player.isSniffing) {
      const dogDist = Phaser.Math.Distance.Between(
        this.player.x, this.player.y, this.neighborDog.x, this.neighborDog.y,
      );
      prompt = dogDist < 55
        ? 'Keep holding SHIFT... sniffing Buddy\'s bottom!'
        : 'Hold SHIFT and walk close to BUDDY (the dog) for Super Smell';
    } else {
      prompt = 'Reach the GATE at the top to escape to the street!';
    }

    this.hud.setPrompt(prompt);

    if (this.player.isSniffing) {
      this.hud.setSniffMode(true);
    } else {
      this.hud.setSniffMode(false);
    }
  }

  private drawEasterEgg() {
    const g = this.easterEggGfx;
    g.clear();
    const bob = Math.sin(Date.now() / 700) * 2;
    const x = EGG_X, y = EGG_Y + bob;
    // Egg body
    g.fillStyle(0xFFFDE7, 1);
    g.fillEllipse(x, y, 20, 28);
    // Top stripe (red)
    g.fillStyle(0xFF1744, 0.85);
    g.fillEllipse(x, y - 5, 20, 14);
    // Bottom stripe (blue)
    g.fillStyle(0x1E88E5, 0.85);
    g.fillEllipse(x, y + 5, 20, 14);
    // Middle gold band
    g.fillStyle(0xFFD700, 0.9);
    g.fillRect(x - 10, y - 2, 20, 4);
    // Gold dots
    g.fillStyle(0xFFD700, 1);
    g.fillCircle(x - 3, y - 9, 2);
    g.fillCircle(x + 4, y - 9, 2);
    g.fillCircle(x, y + 10, 2);
    // Shimmer
    const shimmer = Math.sin(Date.now() / 280) * 0.25 + 0.35;
    g.fillStyle(0xFFFFFF, shimmer);
    g.fillEllipse(x - 4, y - 7, 5, 10);
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y, text, {
      fontSize: '12px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#00ff88', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 50, alpha: 0, duration: 2500,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.hud.setPrompt('');
    this.hud.setSniffMode(false);
    this.player.cleanup();
    for (const npc of this.npcs) npc.cleanup();
    this.easterEggGfx.clear();
  }
}
