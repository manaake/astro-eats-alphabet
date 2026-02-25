import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Item, ItemConfig } from '../entities/Item';
import { NPC } from '../entities/NPC';
import { getStore, isStatusActive } from '../store';
import { HudScene } from './HudScene';
import { WORLD_W, WORLD_H } from '../constants';

const SCHOOL_ITEMS: ItemConfig[] = [
  { letter: 'L', name: 'Litter Box', color: 0xb5651d, x: 350, y: 150, shape: 'rect' },
  { letter: 'M', name: 'Mouldy Meat Pie', color: 0x6b8e23, x: 700, y: 120, shape: 'circle' },
  { letter: 'N', name: 'Nasty Nappy Bin', color: 0x7f8c8d, x: 150, y: 350, shape: 'rect' },
  { letter: 'P', name: 'Pencil Case', color: 0x1abc9c, x: 600, y: 200, shape: 'rect' },
  { letter: 'Q', name: 'Questionable Quiche', color: 0xd4a574, x: 450, y: 450, shape: 'triangle' },
  { letter: 'U', name: 'Used Tissue', color: 0xf0e6d2, x: 300, y: 500, shape: 'rect' },
  { letter: 'X', name: 'Xylophone', color: 0xe74c3c, x: 700, y: 400, shape: 'rect' },
  { letter: 'Y', name: 'Yoghurt Lid', color: 0xffc0cb, x: 500, y: 550, shape: 'circle' },
];

const RULER_ITEM: ItemConfig = {
  letter: 'RULER', name: 'Ruler', color: 0xd4a574, x: 650, y: 350, shape: 'rect', isTool: true,
};

export class SchoolScene extends Phaser.Scene {
  private player!: Player;
  private items: Item[] = [];
  private npcs: NPC[] = [];
  private walls!: Phaser.Physics.Arcade.StaticGroup;
  private lowObstacles!: Phaser.Physics.Arcade.StaticGroup;
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private hud!: HudScene;
  private caughtOverlay: Phaser.GameObjects.Text | null = null;
  private transitioning: boolean = false;
  private lowObstacleCollider: Phaser.Physics.Arcade.Collider | null = null;

  constructor() {
    super({ key: 'SchoolScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;

    this.hud = this.scene.get('HudScene') as HudScene;
    this.hud.setSceneLabel('SCHOOL');
    this.scene.bringToTop('HudScene');

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.drawEnvironment();

    this.player = new Player(this, 100, 500);

    this.walls = this.physics.add.staticGroup();
    this.addCornerBlockers();
    this.addWall(400, 100, 600, 20, 0x5d6d7e);
    this.addWall(200, 250, 20, 300, 0x5d6d7e);
    this.addWall(500, 300, 200, 20, 0x5d6d7e);
    this.addWall(600, 450, 20, 200, 0x5d6d7e);

    this.lowObstacles = this.physics.add.staticGroup();
    this.addLowObstacle(350, 200, 50, 20);
    this.addLowObstacle(300, 400, 40, 20);

    this.physics.add.collider(this.player, this.walls);

    this.lowObstacleCollider = null;
    this.updateLowObstacleCollisions();

    const store = getStore();
    this.items = [];
    for (const cfg of SCHOOL_ITEMS) {
      const item = new Item(this, cfg);
      if (store.collectedLetters.has(cfg.letter)) item.collected = true;
      this.items.push(item);
    }

    const ruler = new Item(this, RULER_ITEM);
    this.items.push(ruler);

    this.npcs = [];
    this.npcs.push(new NPC(this, 400, 200, 'teacher', {
      points: [
        { x: 300, y: 180 },
        { x: 600, y: 180 },
        { x: 600, y: 400 },
        { x: 300, y: 400 },
      ],
      speed: 50,
    }));
    this.npcs.push(new NPC(this, 500, 400, 'janitor', {
      points: [
        { x: 450, y: 350 },
        { x: 700, y: 350 },
        { x: 700, y: 500 },
        { x: 450, y: 500 },
      ],
      speed: 40,
    }));

    for (const npc of this.npcs) {
      this.physics.add.collider(npc, this.walls);
    }

    const exitZone = this.add.zone(50, 550, 70, 50);
    this.physics.add.existing(exitZone, true);
    this.physics.add.overlap(this.player, exitZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('StreetScene');
    });

    this.drawZoneMarker(50, 550, 'EXIT', 0xf39c12);
  }

  private drawEnvironment() {
    this.sceneGraphics.clear();
    this.sceneGraphics.fillStyle(0x2c3e50, 1);
    this.sceneGraphics.fillRect(0, 0, WORLD_W, WORLD_H);

    this.sceneGraphics.fillStyle(0x34495e, 0.5);
    for (let x = 0; x < 800; x += 80) {
      for (let y = 52; y < 600; y += 80) {
        this.sceneGraphics.fillRect(x, y, 78, 78);
      }
    }
  }

  private drawZoneMarker(x: number, y: number, label: string, color: number) {
    this.sceneGraphics.fillStyle(color, 0.3);
    this.sceneGraphics.fillRoundedRect(x - 30, y - 20, 60, 40, 6);
    this.sceneGraphics.lineStyle(2, color, 0.7);
    this.sceneGraphics.strokeRoundedRect(x - 30, y - 20, 60, 40, 6);

    this.add.text(x, y, label, {
      fontSize: '10px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5).setDepth(2);
  }

  private addCornerBlockers() {
    const sz = 30;
    const corners = [
      { x: sz / 2, y: sz / 2 },
      { x: WORLD_W - sz / 2, y: sz / 2 },
      { x: sz / 2, y: WORLD_H - sz / 2 },
      { x: WORLD_W - sz / 2, y: WORLD_H - sz / 2 },
    ];
    for (const c of corners) {
      const blocker = this.physics.add.staticSprite(c.x, c.y, '');
      (blocker.body as Phaser.Physics.Arcade.StaticBody).setCircle(sz / 2);
      blocker.setVisible(false);
      blocker.refreshBody();
      this.walls.add(blocker);
    }
  }

  private addWall(x: number, y: number, w: number, h: number, color: number) {
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(color, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 3);

    const wall = this.physics.add.staticSprite(x, y, '');
    wall.setSize(w, h);
    wall.setVisible(false);
    wall.refreshBody();
    this.walls.add(wall);
  }

  private addLowObstacle(x: number, y: number, w: number, h: number) {
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(0x8d6e63, 0.8);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 3);

    const obs = this.physics.add.staticSprite(x, y, '');
    obs.setSize(w, h);
    obs.setVisible(false);
    obs.refreshBody();
    this.lowObstacles.add(obs);
  }

  private updateLowObstacleCollisions() {
    const store = getStore();
    if (!isStatusActive(store.stickyPawsUntil)) {
      if (!this.lowObstacleCollider) {
        this.lowObstacleCollider = this.physics.add.collider(this.player, this.lowObstacles);
      }
    } else {
      if (this.lowObstacleCollider) {
        this.lowObstacleCollider.destroy();
        this.lowObstacleCollider = null;
      }
    }
  }

  update(time: number, delta: number) {
    if (this.transitioning) return;
    const store = getStore();
    this.updateLowObstacleCollisions();
    this.player.update();

    for (const npc of this.npcs) {
      npc.update(time, delta);

      if (!isStatusActive(store.invisibleUntil) && npc.canSeePoint(this.player.x, this.player.y)) {
        this.getCaught();
        return;
      }
    }

    for (const item of this.items) {
      item.update();
    }

    let promptText = '';
    let nearestItem: Item | null = null;
    let nearestDist = Infinity;

    for (const item of this.items) {
      if (item.collected) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (dist < this.player.getInteractRadius() && dist < nearestDist) {
        nearestDist = dist;
        nearestItem = item;
      }
    }

    if (nearestItem) {
      if (store.mouthFull) {
        promptText = 'Mouth Full! Visit Vet first';
      } else if (isStatusActive(store.invisibleUntil)) {
        promptText = 'Cannot eat while invisible';
      } else {
        promptText = `Press E to ${nearestItem.isTool ? 'pick up' : 'eat'} ${nearestItem.itemName}`;
      }

      if (this.player.isEPressed() && !store.mouthFull && !isStatusActive(store.invisibleUntil)) {
        this.collectItem(nearestItem);
      }
    }

    this.hud.setPrompt(promptText);

    if (this.player.isSpacePressed()) {
      this.player.bark(this, this.npcs as any[]);
    }

    if (this.player.isQPressed()) {
      this.tryInkVanish();
    }

    if (this.player.isSniffing) {
      let nearest: Item | null = null;
      let nDist = Infinity;
      for (const item of this.items) {
        if (item.collected) continue;
        const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
        if (d < nDist) { nDist = d; nearest = item; }
      }
      if (nearest) {
        const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, nearest.x, nearest.y);
        this.hud.setSniffMode(true, angle);
      } else {
        this.hud.setSniffMode(true);
      }
    } else {
      this.hud.setSniffMode(false);
    }
  }

  private collectItem(item: Item) {
    const store = getStore();
    item.collect();

    if (item.isTool && item.letter === 'RULER') {
      store.extendedReachUntil = Date.now() + 15000;
      this.showEffect(item.x, item.y, 'Ruler! Extended Reach 15s');
      return;
    }

    switch (item.letter) {
      case 'L':
        this.showEffect(item.x, item.y, 'L! Stink cloud!');
        break;
      case 'M':
        this.showEffect(item.x, item.y, 'M! Mouldy pie... flies!');
        break;
      case 'N':
        this.showEffect(item.x, item.y, 'N! Nasty nappy stench!');
        break;
      case 'P':
        this.showEffect(item.x, item.y, 'P! Pencils everywhere!');
        break;
      case 'Q':
        this.showEffect(item.x, item.y, 'Q! Mystery quiche...');
        break;
      case 'U':
        this.showEffect(item.x, item.y, 'U! Achoo! Sneeze!');
        break;
      case 'X':
        this.showEffect(item.x, item.y, 'X! CLANG CLANG!');
        break;
      case 'Y':
        this.showEffect(item.x, item.y, 'Y! Plastic chew!');
        break;
      default:
        this.showEffect(item.x, item.y, `${item.letter} collected!`);
        break;
    }
  }

  private getCaught() {
    if (this.caughtOverlay || this.transitioning) return;
    this.transitioning = true;

    this.caughtOverlay = this.add.text(400, 300, 'CAUGHT!', {
      fontSize: '32px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#ff0000',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(50);

    this.time.delayedCall(1000, () => {
      this.cleanupScene();
      this.scene.start('StreetScene');
    });
  }

  private tryInkVanish() {
    const store = getStore();
    if (!store.hasOctopusPower) return;
    if (isStatusActive(store.invisibleUntil)) return;
    if (isStatusActive(store.invisibilityCooldownUntil)) return;
    store.invisibleUntil = Date.now() + 6000;
    store.invisibilityCooldownUntil = Date.now() + 6000 + 25000;
    this.showEffect(this.player.x, this.player.y, 'Ink Vanish!');
  }

  private showEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y - 20, text, {
      fontSize: '13px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#00ff88', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);

    this.tweens.add({
      targets: t, y: t.y - 40, alpha: 0, duration: 1200,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.hud.setPrompt('');
    this.hud.setSniffMode(false);
    this.player.cleanup();
    for (const npc of this.npcs) npc.cleanup();
    for (const item of this.items) item.cleanup();
  }
}
