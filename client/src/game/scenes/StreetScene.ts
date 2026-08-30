import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Item, ItemConfig } from '../entities/Item';
import { NPC } from '../entities/NPC';
import { Rat } from '../entities/Rat';
import { getStore, isStatusActive } from '../store';
import { HudScene } from './HudScene';
import { WORLD_W, WORLD_H } from '../constants';

const STREET_ITEMS: ItemConfig[] = [
  { letter: 'A', name: 'Avocado Stone',     color: 0x6D4C41, x: 150, y: 100, shape: 'circle' },
  { letter: 'B', name: 'BBQ Grill',         color: 0x757575, x: 350, y: 170, shape: 'rect'   },
  { letter: 'C', name: 'Couch',             color: 0x8d6e63, x: 500, y: 100, shape: 'rect'   },
  { letter: 'D', name: 'Dirty Diaper',      color: 0xF5F5F0, x: 650, y: 140, shape: 'rect'   },
  { letter: 'E', name: 'Extension Cord',    color: 0xFF8F00, x: 300, y: 250, shape: 'rect'   },
  { letter: 'F', name: 'Fish Head',         color: 0x90A4AE, x: 150, y: 200, shape: 'circle' },
  { letter: 'J', name: 'Jellyfish',         color: 0xCE93D8, x: 220, y: 370, shape: 'circle' },
  { letter: 'H', name: 'Half-eaten Hotdog', color: 0xE8B84B, x: 100, y: 250, shape: 'rect'   },
  { letter: 'K', name: 'Ketchup Bottle',    color: 0xE53935, x: 450, y: 450, shape: 'circle' },
  { letter: 'R', name: 'Rat Poison',        color: 0x8E24AA, x: 600, y: 400, shape: 'circle' },
  { letter: 'S', name: 'Squeaky Toy',       color: 0xFFD600, x: 350, y: 380, shape: 'circle' },
  { letter: 'T', name: 'Traffic Cone',      color: 0xFF6600, x: 500, y: 380, shape: 'circle' },
  { letter: 'W', name: 'Wallet',            color: 0x8B6914, x: 150, y: 500, shape: 'rect'   },
  { letter: 'Z', name: 'Zombie Possum',     color: 0x9E9E9E, x: 680, y: 480, shape: 'circle' },
];

const KID_DETECT   = 130; // px — kids start chasing at this range
const KID_CATCH    = 22;  // px — caught if closer than this
const KID_POO_MULT = 1.7; // detection multiplier while Astro is pooing
const AC_DETECT    = 150;
const AC_CATCH     = 26;

export class StreetScene extends Phaser.Scene {
  private player!: Player;
  private items: Item[] = [];
  private npcs: NPC[] = [];
  private rats: Rat[] = [];
  private walls:        Phaser.Physics.Arcade.StaticGroup | null = null;
  private lowObstacles: Phaser.Physics.Arcade.StaticGroup | null = null;
  private lowObstacleCollider: Phaser.Physics.Arcade.Collider | null = null;
  private cars: Phaser.GameObjects.Graphics[] = [];
  private carPositions: { x: number; y: number; speed: number; dir: number }[] = [];
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private hud!: HudScene;
  private bbqBiteText: Phaser.GameObjects.Text | null = null;
  private catDistractAngle: number = 0;
  private distractText: Phaser.GameObjects.Text | null = null;
  private transitioning: boolean = false;
  private spawnProtection: number = 2000;
  // Cat-chase mechanic
  private catChasing: boolean = false;
  private catBarkCount: number = 0;
  private catChaseCooldown: number = 0;
  // Animal Control
  private animalControl: NPC | null = null;
  private acTimer: number = 0;
  private acLifetime: number = 0;
  private readonly AC_TTL = 65000;
  // AC van
  private acVan: { x: number; y: number; dir: 1 | -1; targetX: number; phase: 'arriving' | 'parked' | 'leaving'; phaseTimer: number } | null = null;
  private acVanGfx: Phaser.GameObjects.Graphics | null = null;
  // Downward Dog
  private acYogaText: Phaser.GameObjects.Text | null = null;
  // Jellyfish vomit timer
  private vomitTimer: number = 0;
  // Active ability slot (1=Ink, 2=DownwardDog, 3=MegaFart)
  private selectedAbility: number = 1;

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

    this.transitioning    = false;
    this.catChasing       = false;
    this.catBarkCount     = 0;
    this.catChaseCooldown = 0;
    this.spawnProtection  = 2000;
    this.animalControl    = null;
    this.acTimer          = 0;
    this.acLifetime       = 0;
    this.acVan            = null;
    this.acYogaText       = null;
    this.vomitTimer       = 0;
    this.selectedAbility  = 1;

    if (!this.scene.isActive('HudScene')) {
      this.scene.launch('HudScene');
    }
    this.hud = this.scene.get('HudScene') as HudScene;
    this.scene.bringToTop('HudScene');
    this.time.delayedCall(50, () => {
      this.hud?.setSceneLabel?.('STREET');
    });

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.acVanGfx = this.add.graphics().setDepth(3);
    this.drawEnvironment();

    const store = getStore();

    const SPAWNS: Record<string, { x: number; y: number }> = {
      home:   { x: 400, y: 370 },
      school: { x: 90,  y: 490 },
      beach:  { x: 710, y: 490 },
      vet:    { x: 710, y: 120 },
      shop:   { x: 90,  y: 120 },
      pound:  { x: 400, y: 430 },
      magic:  { x: 400, y: 430 },
      yoga:   { x: 400, y: 430 },
      easter: { x: 400, y: 430 },
      trash:  { x: 400, y: 430 },
    };
    const spawn = SPAWNS[store.streetEntryFrom] ?? { x: 400, y: 400 };
    store.streetEntryFrom = '';
    this.player = new Player(this, spawn.x, spawn.y);

    this.walls = this.physics.add.staticGroup();
    this.addWall(700, 500, 80, 40, 0x5d6d7e);
    this.lowObstacles = this.physics.add.staticGroup();
    this.addLowObstacle(300, 300, 40, 20);
    this.addLowObstacle(500, 450, 50, 20);

    this.physics.add.collider(this.player, this.walls);

    this.items = [];
    for (const cfg of STREET_ITEMS) {
      const item = new Item(this, cfg);
      if (store.collectedLetters.has(cfg.letter)) item.collected = true;
      this.items.push(item);
    }

    if (store.streetRespawnItems.length > 0) {
      for (const letter of store.streetRespawnItems) {
        const item = this.items.find(i => i.letter === letter);
        if (item) {
          item.uncollect();
          item.setItemPosition(
            Phaser.Math.Between(100, 700),
            Phaser.Math.Between(100, 500),
          );
        }
      }
      store.streetRespawnItems = [];
    }

    // 4 kids, spread away from player spawn (400,400)
    this.npcs = [];
    this.npcs.push(new NPC(this, 250, 200, 'cat'));
    this.npcs.push(new NPC(this, 150, 200, 'kid'));
    this.npcs.push(new NPC(this, 650, 200, 'kid'));
    this.npcs.push(new NPC(this, 180, 510, 'kid'));
    this.npcs.push(new NPC(this, 700, 510, 'kid'));

    for (const npc of this.npcs) {
      this.physics.add.collider(npc, this.walls!);
    }

    this.setupCars();
    this.setupTriggerZones();
    this.updateLowObstacleCollisions();

    // Spawn AC immediately — always present on the street
    this.animalControl = new NPC(this, 580, 360, 'animalControl');
    this.physics.add.collider(this.animalControl, this.walls!);
    this.acLifetime = 0;
  }

  private drawEnvironment() {
    this.sceneGraphics.clear();

    // Grass
    this.sceneGraphics.fillStyle(0x3a5f3a, 1);
    this.sceneGraphics.fillRect(0, 0, WORLD_W, WORLD_H);

    // Road
    this.sceneGraphics.fillStyle(0x555555, 1);
    this.sceneGraphics.fillRect(0, 270, 800, 60);

    // Road centre line
    this.sceneGraphics.lineStyle(2, 0xffff00, 0.6);
    for (let x = 0; x < 800; x += 40) {
      this.sceneGraphics.beginPath();
      this.sceneGraphics.moveTo(x, 300);
      this.sceneGraphics.lineTo(x + 20, 300);
      this.sceneGraphics.strokePath();
    }

    // Road kerbs
    this.sceneGraphics.fillStyle(0x7f8c8d, 0.6);
    this.sceneGraphics.fillRect(0, 260, 800, 4);
    this.sceneGraphics.fillRect(0, 336, 800, 4);

    // Zone markers
    this.drawZoneMarker(50, 500,  'SCHOOL', 0x3498db);
    this.drawZoneMarker(750, 500, 'BEACH',  0xf1c40f);
    this.drawZoneMarker(750, 100, 'VET',    0xe74c3c);
    this.drawZoneMarker(50, 80,   'SHOP',   0xFFD700);
  }

  private drawZoneMarker(x: number, y: number, label: string, color: number) {
    this.sceneGraphics.fillStyle(color, 0.3);
    this.sceneGraphics.fillRoundedRect(x - 30, y - 20, 60, 40, 6);
    this.sceneGraphics.lineStyle(2, color, 0.7);
    this.sceneGraphics.strokeRoundedRect(x - 30, y - 20, 60, 40, 6);

    this.add.text(x, y, label, {
      fontSize: '10px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(2);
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
    this.cars = [];
    this.carPositions = [
      { x: -40,  y: 285, speed: 120, dir:  1 },
      { x: 840,  y: 315, speed: 100, dir: -1 },
    ];
    for (const _ of this.carPositions) {
      this.cars.push(this.add.graphics().setDepth(2));
    }
  }

  private triggerCarHit() {
    if (this.transitioning) return;
    this.transitioning = true;
    const flash = this.add.rectangle(400, 300, 800, 600, 0xffffff, 0.8).setDepth(50);
    this.tweens.add({
      targets: flash, alpha: 0, duration: 500,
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
      if (this.transitioning || this.spawnProtection > 0) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('SchoolScene');
    });

    const beachZone = this.add.zone(750, 500, 70, 50);
    this.physics.add.existing(beachZone, true);
    this.physics.add.overlap(this.player, beachZone, () => {
      if (this.transitioning || this.spawnProtection > 0) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('BeachScene');
    });

    const vetZone = this.add.zone(750, 100, 70, 50);
    this.physics.add.existing(vetZone, true);
    this.physics.add.overlap(this.player, vetZone, () => {
      if (this.transitioning || this.spawnProtection > 0) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('VetScene');
    });

    const shopZone = this.add.zone(50, 80, 70, 50);
    this.physics.add.existing(shopZone, true);
    this.physics.add.overlap(this.player, shopZone, () => {
      if (this.transitioning || this.spawnProtection > 0) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('ShopScene');
    });
  }

  update(time: number, delta: number) {
    if (this.transitioning) return;
    const store = getStore();

    this.spawnProtection = Math.max(0, this.spawnProtection - delta);
    this.updateLowObstacleCollisions();
    this.player.update();

    for (const npc of this.npcs) {
      npc.update(time, delta);
    }

    // Cat-chase override (must run after npc.update so velocity is overridden)
    this.updateCatChase(delta);

    // Kid-catching logic
    if (this.spawnProtection <= 0) {
      this.updateKidChase();
    }

    // Animal Control
    this.updateAnimalControl(delta);

    for (const item of this.items) {
      item.update();
    }
    for (const rat of this.rats) {
      rat.update();
    }

    // Cars
    for (let i = 0; i < this.carPositions.length; i++) {
      const car = this.carPositions[i];
      car.x += car.speed * car.dir * (delta / 1000);
      if (car.dir ===  1 && car.x >  860) car.x = -60;
      if (car.dir === -1 && car.x < -60)  car.x =  860;

      const g = this.cars[i];
      g.clear();
      const carColor = car.dir === 1 ? 0x2980b9 : 0xc0392b;
      g.fillStyle(carColor, 1);
      g.fillRoundedRect(car.x - 25, car.y - 10, 50, 20, 4);
      g.fillStyle(carColor, 0.8);
      g.fillRoundedRect(car.x - 14, car.y - 18, 28, 10, 3);
      g.fillStyle(0x87ceeb, 0.7);
      g.fillRect(car.x - 10, car.y - 17, 8, 7);
      g.fillRect(car.x + 2,  car.y - 17, 8, 7);
      g.fillStyle(0x222222, 1);
      g.fillCircle(car.x - 16, car.y + 10, 5);
      g.fillCircle(car.x + 16, car.y + 10, 5);
      g.fillStyle(0x888888, 1);
      g.fillCircle(car.x - 16, car.y + 10, 2);
      g.fillCircle(car.x + 16, car.y + 10, 2);
    }

    // Car AABB hit check
    if (!this.transitioning) {
      for (const car of this.carPositions) {
        if (Math.abs(this.player.x - car.x) < 30 &&
            Math.abs(this.player.y - car.y) < 16) {
          this.triggerCarHit();
          return;
        }
      }
    }

    this.handleSqueakBarkEnd();
    this.updateVomit(delta);

    // Item proximity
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

    if (nearestItem && !this.catChasing) {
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

    if (this.catChasing) {
      promptText = `Cat chasing! BARK x3  [${this.catBarkCount}/3]`;
    }

    // Poo warning overrides to show alongside other prompts
    const now = Date.now();
    const isPooing = store.pooEndAt > 0 && now < store.pooEndAt;
    if (isPooing) {
      promptText = `Pooing... (${Math.ceil((store.pooEndAt - now) / 1000)}s) — easier to catch!`;
    }

    this.hud.setPrompt(promptText);

    const justBarked = this.player.isSpacePressed();
    if (justBarked) {
      this.player.bark(this, this.npcs as any[]);
      if (this.catChasing) this.registerBarkAtCat();
    }

    // Ability slot selection via 1/2/3 keys
    const abilitySlot = this.player.justPressedAbilitySlot();
    if (abilitySlot > 0) this.selectedAbility = abilitySlot;

    // Deploy selected ability with Q
    if (this.player.isQPressed()) {
      this.deployAbility(this.selectedAbility);
    }

    // Keep ability bar in sync every frame
    {
      const s = getStore();
      this.hud.setAbilityBar(this.selectedAbility, s.hasOctopusPower, s.hasDownwardDogPower, s.hasMegaStench);
    }

    this.handleSniffMode();
  }

  // ── Kid catching ─────────────────────────────────────────────────────────

  private updateKidChase() {
    if (this.transitioning) return;
    const store = getStore();
    const kids = this.npcs.filter(n => n.npcType === 'kid');
    const isPooing = store.pooEndAt > 0 && Date.now() < store.pooEndAt;
    const detectRange = isPooing ? KID_DETECT * KID_POO_MULT : KID_DETECT;

    const megaStench = isStatusActive(store.megaStenchUntil);

    for (const kid of kids) {
      if (kid.isStunned()) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, kid.x, kid.y);

      if (megaStench) {
        // Mega stench: all kids flee at high speed regardless of distance
        const ang = Phaser.Math.Angle.Between(this.player.x, this.player.y, kid.x, kid.y);
        (kid.body as Phaser.Physics.Arcade.Body).setVelocity(
          Math.cos(ang) * 145, Math.sin(ang) * 145,
        );
      } else if (dist < detectRange) {
        if (this.player.hasStink()) {
          // Regular stink: flee
          const ang = Phaser.Math.Angle.Between(this.player.x, this.player.y, kid.x, kid.y);
          (kid.body as Phaser.Physics.Arcade.Body).setVelocity(
            Math.cos(ang) * 95, Math.sin(ang) * 95,
          );
        } else {
          // Chase
          const ang = Phaser.Math.Angle.Between(kid.x, kid.y, this.player.x, this.player.y);
          (kid.body as Phaser.Physics.Arcade.Body).setVelocity(
            Math.cos(ang) * 85, Math.sin(ang) * 85,
          );

          if (dist < KID_CATCH && !this.transitioning) {
            this.transitioning = true;
            this.showCollectEffect(this.player.x, this.player.y, 'Caught! Going home...');
            this.time.delayedCall(900, () => {
              this.cleanupScene();
              this.scene.start('HomeScene');
            });
            return;
          }
        }
      }
    }
  }

  // ── Animal Control ───────────────────────────────────────────────────────

  private updateAnimalControl(delta: number) {
    if (this.transitioning) return;
    const store = getStore();

    // ── Van phase ────────────────────────────────────────────────────────
    if (this.acVan) {
      this.updateAcVan(delta);
      return;
    }

    if (!this.animalControl) {
      this.acTimer -= delta;
      if (this.acTimer <= 0) {
        const fromLeft = Math.random() < 0.5;
        const dir = fromLeft ? 1 : -1 as 1 | -1;
        const startX = fromLeft ? -80 : 880;
        const targetX = fromLeft ? 90 : 710;
        this.acVan = { x: startX, y: 290, dir, targetX, phase: 'arriving', phaseTimer: 0 };
        this.showCollectEffect(400, 100, 'Animal Control van incoming!');
      }
      return;
    }

    this.animalControl.update(0, delta);
    this.acLifetime += delta;

    if (this.acLifetime >= this.AC_TTL) {
      this.showCollectEffect(this.animalControl.x, this.animalControl.y - 20, 'AC going for backup...');
      this.animalControl.cleanup();
      this.animalControl.destroy();
      this.animalControl = null;
      this.acTimer = 6000 + Math.random() * 6000;
      if (this.acYogaText) { this.acYogaText.destroy(); this.acYogaText = null; }
      return;
    }

    // Downward Dog — AC meditates instead of chasing
    if (isStatusActive(store.downwardDogUntil)) {
      (this.animalControl.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
      if (!this.acYogaText) {
        this.acYogaText = this.add.text(0, 0, 'NAMASTE', {
          fontSize: '10px', fontFamily: 'monospace', fontStyle: 'bold',
          color: '#FF6B35', stroke: '#000000', strokeThickness: 2,
        }).setOrigin(0.5).setDepth(12);
      }
      this.acYogaText.setPosition(this.animalControl.x, this.animalControl.y - 36);
      return;
    } else if (this.acYogaText) {
      this.acYogaText.destroy();
      this.acYogaText = null;
    }

    const dist = Phaser.Math.Distance.Between(
      this.player.x, this.player.y,
      this.animalControl.x, this.animalControl.y,
    );
    const invisible = isStatusActive(store.invisibleUntil);

    if (this.player.hasStink()) {
      const ang = Phaser.Math.Angle.Between(this.player.x, this.player.y, this.animalControl.x, this.animalControl.y);
      (this.animalControl.body as Phaser.Physics.Arcade.Body).setVelocity(
        Math.cos(ang) * 100, Math.sin(ang) * 100,
      );
      return;
    }

    if (!invisible && dist < AC_DETECT) {
      const ang = Phaser.Math.Angle.Between(
        this.animalControl.x, this.animalControl.y,
        this.player.x, this.player.y,
      );
      (this.animalControl.body as Phaser.Physics.Arcade.Body).setVelocity(
        Math.cos(ang) * 115, Math.sin(ang) * 115,
      );

      if (dist < AC_CATCH && !this.transitioning) {
        this.transitioning = true;
        this.showCollectEffect(this.player.x, this.player.y, 'Caught by Animal Control!');
        this.time.delayedCall(900, () => {
          this.cleanupScene();
          this.scene.start('PoundScene');
        });
      }
    }
  }

  private updateAcVan(delta: number) {
    if (!this.acVan || !this.acVanGfx) return;
    const v = this.acVan;
    v.phaseTimer += delta;

    if (v.phase === 'arriving') {
      const speed = 180;
      v.x += v.dir * speed * delta / 1000;
      const arrived = v.dir === 1 ? v.x >= v.targetX : v.x <= v.targetX;
      if (arrived) {
        v.x = v.targetX;
        v.phase = 'parked';
        v.phaseTimer = 0;
        this.showCollectEffect(400, 100, 'ANIMAL CONTROL got out!');
      }
    } else if (v.phase === 'parked') {
      if (v.phaseTimer >= 1600) {
        // Spawn AC at van position
        const acX = v.dir === 1 ? v.x + 20 : v.x - 20;
        this.animalControl = new NPC(this, acX, 355, 'animalControl');
        this.physics.add.collider(this.animalControl, this.walls!);
        this.acLifetime = 0;
        v.phase = 'leaving';
        v.phaseTimer = 0;
      }
    } else if (v.phase === 'leaving') {
      const speed = 220;
      v.x -= v.dir * speed * delta / 1000;
      const gone = v.dir === 1 ? v.x < -90 : v.x > 890;
      if (gone) {
        this.acVanGfx!.clear();
        this.acVan = null;
        return;
      }
    }

    this.drawAcVan();
  }

  private drawAcVan() {
    if (!this.acVan || !this.acVanGfx) return;
    const g = this.acVanGfx;
    const { x, y, dir } = this.acVan;
    g.clear();

    // Van body
    g.fillStyle(0x1565C0, 1);
    g.fillRoundedRect(x - 36, y - 18, 72, 32, 5);
    // Cab (front)
    const cabX = dir === 1 ? x + 12 : x - 44;
    g.fillStyle(0x0D47A1, 1);
    g.fillRoundedRect(cabX, y - 14, 32, 24, 4);
    // Windshield
    g.fillStyle(0x87CEEB, 0.7);
    g.fillRect(cabX + 2, y - 12, 28, 14);
    // Wheels
    g.fillStyle(0x222222, 1);
    g.fillCircle(x - 20, y + 14, 7);
    g.fillCircle(x + 20, y + 14, 7);
    g.fillStyle(0x888888, 1);
    g.fillCircle(x - 20, y + 14, 3);
    g.fillCircle(x + 20, y + 14, 3);
    // Siren light
    const sirenPulse = Math.sin(Date.now() / 150) > 0;
    g.fillStyle(sirenPulse ? 0xFF0000 : 0x0000FF, 0.9);
    g.fillRoundedRect(x - 8, y - 22, 16, 6, 2);
    // ANIMAL CONTROL text side
    g.fillStyle(0xFFD700, 0.9);
    g.fillRect(x - 30, y - 4, 60, 8);
  }

  private tryDownwardDog() {
    const store = getStore();
    if (!store.hasDownwardDogPower) return;
    if (!this.animalControl) {
      this.showCollectEffect(this.player.x, this.player.y, 'No AC on street for Downward Dog!');
      return;
    }
    if (isStatusActive(store.downwardDogCooldownUntil)) {
      this.showCollectEffect(this.player.x, this.player.y, `DownDog cooldown: ${Math.ceil((store.downwardDogCooldownUntil - Date.now()) / 1000)}s`);
      return;
    }
    store.downwardDogUntil = Date.now() + 12000;
    store.downwardDogCooldownUntil = Date.now() + 12000 + 45000;
    this.showCollectEffect(this.animalControl.x, this.animalControl.y - 30, 'DOWNWARD DOG! AC meditates for 12s!');
  }

  // ── Item eating ──────────────────────────────────────────────────────────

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
        y: this.bbqBiteText.y - 20, alpha: 0, duration: 1000,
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
      case 'A': this.showCollectEffect(item.x, item.y, 'A! Crunchy avocado stone!'); break;
      case 'C': this.showCollectEffect(item.x, item.y, 'C! Ate the couch!'); break;
      case 'D':
        this.player.activateStink();
        this.showCollectEffect(item.x, item.y, 'D! Stinky diaper!');
        break;
      case 'E': this.showCollectEffect(item.x, item.y, 'E! Zap! Sparky!'); break;
      case 'F':
        store.stinkUntil = Date.now() + 15000;
        this.showCollectEffect(item.x, item.y, 'F! Fishy breath! Stink 15s!');
        break;
      case 'H': this.showCollectEffect(item.x, item.y, 'H! Gutter hotdog!'); break;
      case 'J':
        store.jEatenAt = Date.now();
        this.vomitTimer = 0;
        this.showCollectEffect(item.x, item.y, 'J! JELLYFISH STING! Visit VET in 10s!');
        break;
      case 'K': this.showCollectEffect(item.x, item.y, 'K! Ketchup explosion!'); break;
      case 'R':
        store.ratKingUntil = Date.now() + 15000;
        this.spawnRats();
        this.showCollectEffect(item.x, item.y, 'R! Rat King 15s!');
        break;
      case 'S':
        store.squeakBarkUntil = Date.now() + 15000;
        this.showCollectEffect(item.x, item.y, 'S! Squeak Bark 15s!');
        break;
      case 'T': this.showCollectEffect(item.x, item.y, 'T! Cone of shame!'); break;
      case 'W':
        store.bones += 3;
        this.showCollectEffect(item.x, item.y, `W! Wallet! +3 Bones (${store.bones} total)`);
        break;
      case 'Z':
        store.zombieUntil = Date.now() + 10000;
        this.showCollectEffect(item.x, item.y, 'Z! ZOMBIE POSSUM! Braaaains... 10s!');
        break;
      default:  this.showCollectEffect(item.x, item.y, `${item.letter} collected!`); break;
    }
  }

  private handleSqueakBarkEnd() {
    const store = getStore();
    if (store.squeakBarkUntil > 0 && !isStatusActive(store.squeakBarkUntil)) {
      if (!store.mouthFull && store.collectedLetters.has('S')) {
        store.mouthFull = true;
        this.showCollectEffect(this.player.x, this.player.y, 'Mouth Full! Visit Vet!');
      }
      store.squeakBarkUntil = 0;
    }
  }

  private spawnRats() {
    for (const rat of this.rats) { rat.cleanup(); rat.destroy(); }
    this.rats = [];
    const uneaten = this.items.filter(i => !i.collected);
    const n = Math.min(Phaser.Math.Between(3, 5), uneaten.length);
    for (let i = 0; i < n; i++) {
      const rat = new Rat(this,
        this.player.x + Phaser.Math.Between(-30, 30),
        this.player.y + Phaser.Math.Between(-30, 30),
      );
      if (i < uneaten.length) rat.assignTarget(uneaten[i], this.player);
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
    if (!this.player.isSniffing) { this.hud.setSniffMode(false); return; }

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

    let nearest: Item | null = null;
    let nearestDist = Infinity;
    for (const item of this.items) {
      if (item.collected) continue;
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (d < nearestDist) { nearestDist = d; nearest = item; }
    }
    if (nearest) {
      const angle = Phaser.Math.Angle.Between(this.player.x, this.player.y, nearest.x, nearest.y);
      this.hud.setSniffMode(true, angle, false);
    } else {
      this.hud.setSniffMode(true);
    }
  }

  // ── Cat chase ─────────────────────────────────────────────────────────────

  private updateCatChase(delta: number) {
    const catNPC = this.npcs.find(n => n.npcType === 'cat');
    if (!catNPC) return;
    const store = getStore();

    this.catChaseCooldown = Math.max(0, this.catChaseCooldown - delta);

    if (!this.catChasing) {
      if (this.catChaseCooldown <= 0 && !isStatusActive(store.invisibleUntil)) {
        const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, catNPC.x, catNPC.y);
        if (dist < this.player.getInteractRadius()) {
          this.catChasing = true;
          this.catBarkCount = 0;
          this.showCollectEffect(catNPC.x, catNPC.y - 10, 'HISSSSS!');
        }
      }
    } else {
      const angle = Phaser.Math.Angle.Between(catNPC.x, catNPC.y, this.player.x, this.player.y);
      (catNPC.body as Phaser.Physics.Arcade.Body).setVelocity(
        Math.cos(angle) * 110, Math.sin(angle) * 110,
      );
    }
  }

  private registerBarkAtCat() {
    const catNPC = this.npcs.find(n => n.npcType === 'cat');
    if (!catNPC) return;
    this.catBarkCount++;
    this.showCollectEffect(catNPC.x, catNPC.y - 10, `Back off! (${this.catBarkCount}/3)`);
    if (this.catBarkCount >= 3) {
      this.catChasing = false;
      this.catChaseCooldown = 9000;
      catNPC.stun(3000);
      this.showCollectEffect(catNPC.x, catNPC.y - 10, 'Cat retreats!');
    }
  }

  // ─────────────────────────────────────────────────────────────────────────

  private showCollectEffect(x: number, y: number, text: string) {
    const t = this.add.text(x, y - 20, text, {
      fontSize: '13px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#00ff88', stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);
    this.tweens.add({
      targets: t, y: t.y - 40, alpha: 0, duration: 1200,
      onComplete: () => t.destroy(),
    });
  }

  private deployAbility(slot: number) {
    const store = getStore();
    switch (slot) {
      case 1:
        if (!store.hasOctopusPower) {
          this.showCollectEffect(this.player.x, this.player.y, '1:INK — collect Octopus in Beach first');
          return;
        }
        this.tryInkVanish();
        break;
      case 2:
        if (!store.hasDownwardDogPower) {
          this.showCollectEffect(this.player.x, this.player.y, '2:DOG — complete YOGA sequence first');
          return;
        }
        this.tryDownwardDog();
        break;
      case 3:
        if (!store.hasMegaStench) {
          this.showCollectEffect(this.player.x, this.player.y, '3:FART — complete TRASH sequence first');
          return;
        }
        this.triggerMegaStench();
        break;
    }
  }

  private updateVomit(delta: number) {
    const store = getStore();
    if (store.jEatenAt === 0) return;

    const elapsed = Date.now() - store.jEatenAt;
    if (elapsed < 10000) return; // grace period still active

    this.vomitTimer += delta;
    if (this.vomitTimer < 3000) return;
    this.vomitTimer = 0;

    const letters = Array.from(store.collectedLetters);
    if (letters.length === 0) {
      store.jEatenAt = 0;
      this.showCollectEffect(this.player.x, this.player.y, 'Nothing left to vomit...');
      return;
    }
    const toVomit: string[] = [];
    const available = [...letters];
    for (let i = 0; i < 2 && available.length > 0; i++) {
      const idx = Math.floor(Math.random() * available.length);
      toVomit.push(available.splice(idx, 1)[0]);
    }
    for (const letter of toVomit) {
      store.collectedLetters.delete(letter);
      store.streetRespawnItems.push(letter);
    }
    this.showCollectEffect(this.player.x, this.player.y, `BLERGH! Lost: ${toVomit.join(' ')}!`);
  }

  private triggerMegaStench() {
    const store = getStore();
    if (isStatusActive(store.megaStenchCooldownUntil)) {
      const secs = Math.ceil((store.megaStenchCooldownUntil - Date.now()) / 1000);
      this.showCollectEffect(this.player.x, this.player.y, `Fart CD: ${secs}s`);
      return;
    }
    store.megaStenchUntil = Date.now() + 8000;
    store.megaStenchCooldownUntil = Date.now() + 8000 + 50000;

    this.showCollectEffect(this.player.x, this.player.y - 20, 'MEGA FART! Kids flee 8s!');

    const px = this.player.x, py = this.player.y;
    const fartData = { r: 0 };
    const fartG = this.add.graphics().setDepth(15);
    this.tweens.add({
      targets: fartData,
      r: 240,
      duration: 900,
      onUpdate: () => {
        fartG.clear();
        const a = 1 - fartData.r / 240;
        fartG.lineStyle(5, 0x76FF03, a * 0.9);
        fartG.strokeCircle(px, py, fartData.r);
        fartG.fillStyle(0x8BC34A, a * 0.1);
        fartG.fillCircle(px, py, fartData.r);
      },
      onComplete: () => fartG.destroy(),
    });
  }

  private cleanupScene() {
    this.hud.setPrompt('');
    this.hud.setSniffMode(false);
    this.hud.setAbilityBar(0, false, false, false);
    this.player.cleanup();
    for (const npc of this.npcs) npc.cleanup();
    for (const item of this.items) item.cleanup();
    for (const rat of this.rats) rat.cleanup();
    for (const g of this.cars) g.destroy();
    this.cars = [];
    if (this.animalControl) {
      this.animalControl.cleanup();
      this.animalControl.destroy();
      this.animalControl = null;
    }
    if (this.acVanGfx) { this.acVanGfx.clear(); }
    this.acVan = null;
    if (this.acYogaText) { this.acYogaText.destroy(); this.acYogaText = null; }
  }
}
