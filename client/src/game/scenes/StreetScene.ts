import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Item, ItemConfig } from '../entities/Item';
import { NPC } from '../entities/NPC';
import { Rat } from '../entities/Rat';
import { getStore, isStatusActive } from '../store';
import { HudScene } from './HudScene';
import { WORLD_W, WORLD_H } from '../constants';

const STREET_ITEMS: ItemConfig[] = [
  { letter: 'A', name: 'Avocado Stone', color: 0x2ecc71, x: 150, y: 100, shape: 'circle' },
  { letter: 'B', name: 'BBQ Grill', color: 0xe74c3c, x: 350, y: 170, shape: 'rect' },
  { letter: 'C', name: 'Couch', color: 0x8d6e63, x: 500, y: 100, shape: 'rect' },
  { letter: 'D', name: 'Dirty Diaper', color: 0x95a5a6, x: 650, y: 140, shape: 'rect' },
  { letter: 'E', name: 'Extension Cord', color: 0xf1c40f, x: 300, y: 250, shape: 'rect' },
  { letter: 'F', name: 'Fish Head', color: 0xe67e22, x: 150, y: 200, shape: 'triangle' },
  { letter: 'G', name: 'Glue Stick', color: 0xf39c12, x: 200, y: 400, shape: 'rect' },
  { letter: 'H', name: 'Half-eaten Hotdog', color: 0xd4a017, x: 100, y: 250, shape: 'rect' },
  { letter: 'K', name: 'Ketchup Bottle', color: 0xc0392b, x: 450, y: 450, shape: 'circle' },
  { letter: 'R', name: 'Rat Poison', color: 0x8e44ad, x: 600, y: 400, shape: 'triangle' },
  { letter: 'S', name: 'Slug', color: 0x7d8c6e, x: 350, y: 380, shape: 'circle' },
  { letter: 'T', name: 'Traffic Cone', color: 0xff6600, x: 500, y: 380, shape: 'triangle' },
  { letter: 'W', name: 'Wet Sock', color: 0x5dade2, x: 150, y: 500, shape: 'rect' },
  { letter: 'Z', name: 'Zombie Possum', color: 0x616a6b, x: 680, y: 480, shape: 'circle' },
];

export class StreetScene extends Phaser.Scene {
  private player!: Player;
  private items: Item[] = [];
  private npcs: NPC[] = [];
  private rats: Rat[] = [];
  private walls: Phaser.Physics.Arcade.StaticGroup | null = null;
  private lowObstacles: Phaser.Physics.Arcade.StaticGroup | null = null;
  private lowObstacleCollider: Phaser.Physics.Arcade.Collider | null = null;
  private cars: Phaser.GameObjects.Graphics[] = [];
  private carPositions: { x: number; y: number; speed: number; dir: number }[] = [];
  private carBodies: Phaser.GameObjects.Zone[] = [];
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private hud!: HudScene;
  private bbqBiteText: Phaser.GameObjects.Text | null = null;
  private catDistractAngle: number = 0;
  private distractText: Phaser.GameObjects.Text | null = null;
  private transitioning: boolean = false;

  constructor() {
    super({ key: 'StreetScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);

    if (!this.textures.exists('playerDot')) {
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 1);
      g.fillCircle(20, 20, 20);
      g.generateTexture('playerDot', 40, 40);
      g.destroy();
    }

    this.transitioning = false;

    if (!this.scene.isActive('HudScene')) {
      this.scene.launch('HudScene');
    }
    this.hud = this.scene.get('HudScene') as HudScene;
    this.scene.bringToTop('HudScene');
    this.time.delayedCall(50, () => {
      if (this.hud && this.hud.setSceneLabel) {
        this.hud.setSceneLabel('STREET');
      }
    });

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.drawEnvironment();

    this.player = new Player(this, 400, 400);

    this.walls = this.physics.add.staticGroup();
    this.addWall(100, 140, 60, 60, 0x5d6d7e);
    this.addWall(700, 500, 80, 40, 0x5d6d7e);
    this.addCornerBlockers();

    this.lowObstacles = this.physics.add.staticGroup();
    this.addLowObstacle(300, 300, 40, 20);
    this.addLowObstacle(500, 450, 50, 20);

    this.physics.add.collider(this.player, this.walls);

    this.items = [];
    const store = getStore();
    for (const cfg of STREET_ITEMS) {
      const item = new Item(this, cfg);
      if (store.collectedLetters.has(cfg.letter)) {
        item.collected = true;
      }
      this.items.push(item);
    }

    if (store.streetRespawnItems.length > 0) {
      for (const letter of store.streetRespawnItems) {
        const item = this.items.find(i => i.letter === letter);
        if (item) {
          item.uncollect();
          item.setItemPosition(
            Phaser.Math.Between(100, 700),
            Phaser.Math.Between(100, 500)
          );
        }
      }
      store.streetRespawnItems = [];
    }

    this.npcs = [];
    this.npcs.push(new NPC(this, 250, 200, 'cat'));
    this.npcs.push(new NPC(this, 500, 300, 'kid'));
    this.npcs.push(new NPC(this, 600, 150, 'kid'));

    for (const npc of this.npcs) {
      this.physics.add.collider(npc, this.walls!);
    }

    this.setupCars();
    this.setupTriggerZones();

    this.updateLowObstacleCollisions();
  }

  private drawEnvironment() {
    this.sceneGraphics.clear();

    this.sceneGraphics.fillStyle(0x3a5f3a, 1);
    this.sceneGraphics.fillRect(0, 0, WORLD_W, WORLD_H);

    this.sceneGraphics.fillStyle(0x555555, 1);
    this.sceneGraphics.fillRect(0, 270, 800, 60);

    this.sceneGraphics.lineStyle(2, 0xffff00, 0.6);
    for (let x = 0; x < 800; x += 40) {
      this.sceneGraphics.beginPath();
      this.sceneGraphics.moveTo(x, 300);
      this.sceneGraphics.lineTo(x + 20, 300);
      this.sceneGraphics.strokePath();
    }

    this.sceneGraphics.fillStyle(0x7f8c8d, 0.6);
    this.sceneGraphics.fillRect(0, 260, 800, 4);
    this.sceneGraphics.fillRect(0, 336, 800, 4);

    this.drawZoneMarker(50, 500, 'SCHOOL', 0x3498db);
    this.drawZoneMarker(750, 500, 'BEACH', 0xf1c40f);
    this.drawZoneMarker(750, 100, 'VET', 0xe74c3c);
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
      this.walls!.add(blocker);
    }
  }

  private addWall(x: number, y: number, w: number, h: number, color: number) {
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(color, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 4);
    g.lineStyle(1, 0x000000, 0.3);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 4);

    const wall = this.physics.add.staticSprite(x, y, '');
    wall.setSize(w, h);
    wall.setVisible(false);
    wall.refreshBody();
    this.walls!.add(wall);
  }

  private addLowObstacle(x: number, y: number, w: number, h: number) {
    const g = this.add.graphics().setDepth(1);
    g.fillStyle(0x8d6e63, 0.8);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 3);
    g.lineStyle(1, 0x5d4037, 0.6);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 3);

    const obs = this.physics.add.staticSprite(x, y, '');
    obs.setSize(w, h);
    obs.setVisible(false);
    obs.refreshBody();
    (obs as any).isLowObstacle = true;
    this.lowObstacles!.add(obs);
  }

  private updateLowObstacleCollisions() {
    const store = getStore();
    if (this.lowObstacles) {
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
  }

  private setupCars() {
    this.carPositions = [
      { x: -40, y: 285, speed: 120, dir: 1 },
      { x: 840, y: 315, speed: 100, dir: -1 },
    ];

    for (const car of this.carPositions) {
      const g = this.add.graphics().setDepth(2);
      this.cars.push(g);

      const body = this.add.zone(car.x, car.y, 50, 20);
      this.physics.add.existing(body, false);
      (body.body as Phaser.Physics.Arcade.Body).setImmovable(true);
      this.carBodies.push(body);

      this.physics.add.overlap(this.player, body, () => {
        this.triggerCarHit();
      });
    }
  }

  private triggerCarHit() {
    if (this.transitioning) return;
    this.transitioning = true;
    const flash = this.add.rectangle(400, 300, 800, 600, 0xffffff, 0.8).setDepth(50);
    this.tweens.add({
      targets: flash,
      alpha: 0,
      duration: 500,
      onComplete: () => {
        flash.destroy();
        this.cleanupScene();
        this.scene.start('VetScene');
      },
    });
  }

  private setupTriggerZones() {
    const schoolZone = this.add.zone(50, 500, 70, 50);
    this.physics.add.existing(schoolZone, true);
    this.physics.add.overlap(this.player, schoolZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('SchoolScene');
    });

    const beachZone = this.add.zone(750, 500, 70, 50);
    this.physics.add.existing(beachZone, true);
    this.physics.add.overlap(this.player, beachZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('BeachScene');
    });

    const vetZone = this.add.zone(750, 100, 70, 50);
    this.physics.add.existing(vetZone, true);
    this.physics.add.overlap(this.player, vetZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('VetScene');
    });
  }

  update(time: number, delta: number) {
    if (this.transitioning) return;
    const store = getStore();

    this.updateLowObstacleCollisions();
    this.player.update();

    const b = this.player.body as Phaser.Physics.Arcade.Body;
    console.log('pos', this.player.x, this.player.y, 'body', b.x, b.y, 'vel', b.velocity.x, b.velocity.y);

    for (const npc of this.npcs) {
      npc.update(time, delta);
    }

    for (const item of this.items) {
      item.update();
    }

    for (const rat of this.rats) {
      rat.update();
    }

    for (let i = 0; i < this.carPositions.length; i++) {
      const car = this.carPositions[i];
      car.x += car.speed * car.dir * (delta / 1000);
      if (car.dir === 1 && car.x > 850) car.x = -50;
      if (car.dir === -1 && car.x < -50) car.x = 850;

      this.cars[i].clear();
      this.cars[i].fillStyle(car.dir === 1 ? 0x2980b9 : 0xc0392b, 1);
      this.cars[i].fillRoundedRect(car.x - 25, car.y - 10, 50, 20, 4);
      this.cars[i].fillStyle(0x87ceeb, 0.6);
      this.cars[i].fillRect(car.x + (car.dir === 1 ? 10 : -20), car.y - 8, 10, 6);

      this.carBodies[i].setPosition(car.x, car.y);
    }

    this.handleSqueakBarkEnd();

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
      } else if (nearestItem.letter === 'B' && store.bbqBites < 3) {
        promptText = `Press E to bite BBQ (${store.bbqBites}/3)`;
      } else {
        promptText = `Press E to eat ${nearestItem.itemName}`;
      }

      if (this.player.isEPressed() && !store.mouthFull && !isStatusActive(store.invisibleUntil)) {
        this.eatItem(nearestItem);
      }
    }

    this.hud.setPrompt(promptText);

    if (this.player.isSpacePressed()) {
      this.player.bark(this, this.npcs as any[]);
    }

    if (this.player.isQPressed()) {
      this.tryInkVanish();
    }

    this.handleSniffMode();
  }

  private eatItem(item: Item) {
    const store = getStore();

    if (item.letter === 'B') {
      store.bbqBites++;
      if (this.bbqBiteText) this.bbqBiteText.destroy();
      this.bbqBiteText = this.add.text(item.x, item.y - 30, `Bite ${store.bbqBites}/3`, {
        fontSize: '12px', fontFamily: 'monospace', color: '#ff6600',
        stroke: '#000000', strokeThickness: 2,
      }).setOrigin(0.5).setDepth(15);
      this.tweens.add({
        targets: this.bbqBiteText,
        y: this.bbqBiteText.y - 20,
        alpha: 0,
        duration: 1000,
        onComplete: () => { if (this.bbqBiteText) this.bbqBiteText.destroy(); },
      });

      if (store.bbqBites >= 3) {
        item.collect();
        store.bbqBites = 0;
        this.showCollectEffect(item.x, item.y, 'B collected!');
      }
      return;
    }

    item.collect();

    switch (item.letter) {
      case 'A':
        this.showCollectEffect(item.x, item.y, 'A! Crunchy avocado stone!');
        break;
      case 'C':
        this.showCollectEffect(item.x, item.y, 'C! Ate the couch!');
        break;
      case 'D':
        this.player.activateStink();
        this.showCollectEffect(item.x, item.y, 'D! Stinky diaper...');
        break;
      case 'E':
        this.showCollectEffect(item.x, item.y, 'E! Zap! Sparky!');
        break;
      case 'F':
        this.showCollectEffect(item.x, item.y, 'F! Fishy head gulp!');
        break;
      case 'G':
        store.stickyPawsUntil = Date.now() + 12000;
        this.showCollectEffect(item.x, item.y, 'G! Sticky Paws 12s');
        break;
      case 'H':
        this.showCollectEffect(item.x, item.y, 'H! Gutter hotdog!');
        break;
      case 'K':
        this.showCollectEffect(item.x, item.y, 'K! Ketchup explosion!');
        break;
      case 'R':
        store.ratKingUntil = Date.now() + 15000;
        this.spawnRats();
        this.showCollectEffect(item.x, item.y, 'R! Rat King 15s');
        break;
      case 'S':
        store.squeakBarkUntil = Date.now() + 15000;
        this.showCollectEffect(item.x, item.y, 'S! Slug slime 15s');
        break;
      case 'T':
        this.showCollectEffect(item.x, item.y, 'T! Cone of shame!');
        break;
      case 'W':
        this.showCollectEffect(item.x, item.y, 'W! Squelchy sock!');
        break;
      case 'Z':
        this.showCollectEffect(item.x, item.y, 'Z! Zombie possum!');
        break;
      default:
        this.showCollectEffect(item.x, item.y, `${item.letter} collected!`);
        break;
    }
  }

  private handleSqueakBarkEnd() {
    const store = getStore();
    if (store.squeakBarkUntil > 0 && !isStatusActive(store.squeakBarkUntil) && !store.mouthFull) {
      if (store.collectedLetters.has('S')) {
        store.mouthFull = true;
        store.squeakBarkUntil = 0;
        this.showCollectEffect(this.player.x, this.player.y, 'Mouth Full! Visit Vet!');
      }
    }
  }

  private spawnRats() {
    for (const rat of this.rats) {
      rat.cleanup();
      rat.destroy();
    }
    this.rats = [];

    const uneatenItems = this.items.filter(i => !i.collected);
    const numRats = Math.min(Phaser.Math.Between(3, 5), uneatenItems.length);

    for (let i = 0; i < numRats; i++) {
      const rat = new Rat(this, this.player.x + Phaser.Math.Between(-30, 30), this.player.y + Phaser.Math.Between(-30, 30));
      if (i < uneatenItems.length) {
        rat.assignTarget(uneatenItems[i], this.player);
      }
      this.rats.push(rat);
    }
  }

  private tryInkVanish() {
    const store = getStore();
    if (!store.hasOctopusPower) return;
    if (isStatusActive(store.invisibleUntil)) return;
    if (isStatusActive(store.invisibilityCooldownUntil)) {
      this.showCollectEffect(this.player.x, this.player.y, 'Ink on cooldown!');
      return;
    }
    store.invisibleUntil = Date.now() + 6000;
    store.invisibilityCooldownUntil = Date.now() + 6000 + 25000;
    this.showCollectEffect(this.player.x, this.player.y, 'Ink Vanish!');
  }

  private handleSniffMode() {
    if (!this.player.isSniffing) {
      this.hud.setSniffMode(false);
      return;
    }

    const store = getStore();
    const catNPC = this.npcs.find(n => n.npcType === 'cat');
    if (catNPC) {
      const catDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, catNPC.x, catNPC.y);
      if (catDist < 100 && !isStatusActive(store.catDistractedUntil)) {
        store.catDistractedUntil = Date.now() + 3000;
        this.catDistractAngle = Math.random() * Math.PI * 2;
        if (!this.distractText) {
          this.distractText = this.add.text(this.player.x, this.player.y - 50, 'Distracted by cat!', {
            fontSize: '12px', fontFamily: 'monospace', color: '#ff69b4',
            stroke: '#000000', strokeThickness: 2,
          }).setOrigin(0.5).setDepth(20);
          this.time.delayedCall(3000, () => {
            if (this.distractText) { this.distractText.destroy(); this.distractText = null; }
          });
        }
      }
    }

    if (isStatusActive(store.catDistractedUntil)) {
      this.hud.setSniffMode(true, this.catDistractAngle, true);
      return;
    }

    let nearestUneaten: Item | null = null;
    let nearestDist = Infinity;
    for (const item of this.items) {
      if (item.collected) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestUneaten = item;
      }
    }

    if (nearestUneaten) {
      const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, nearestUneaten.x, nearestUneaten.y);
      this.hud.setSniffMode(true, angle, false);
    } else {
      this.hud.setSniffMode(true);
    }
  }

  private showCollectEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y - 20, text, {
      fontSize: '13px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#00ff88',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);

    this.tweens.add({
      targets: t,
      y: t.y - 40,
      alpha: 0,
      duration: 1200,
      onComplete: () => t.destroy(),
    });
  }

  private cleanupScene() {
    this.hud.setPrompt('');
    this.hud.setSniffMode(false);
    this.player.cleanup();
    for (const npc of this.npcs) npc.cleanup();
    for (const item of this.items) item.cleanup();
    for (const rat of this.rats) rat.cleanup();
  }
}
