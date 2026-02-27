import Phaser from 'phaser';
import { getStore, isStatusActive } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

const PLAYER_SPEED = 160;
const PLAYER_SIZE = 20;
const INTERACT_RADIUS = 50;
const EXTENDED_INTERACT_RADIUS = 75;
const BARK_RADIUS = 80;
const BARK_PUSHBACK = 200;

const activeKeys = new Set<string>();

function setupGlobalKeyTracking() {
  if ((setupGlobalKeyTracking as any)._done) return;
  (setupGlobalKeyTracking as any)._done = true;

  window.addEventListener('keydown', (e) => {
    activeKeys.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    activeKeys.delete(e.code);
  });
  const clearAll = () => { activeKeys.clear(); };
  window.addEventListener('blur', clearAll);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearAll();
  });
  window.addEventListener('mouseout', (e) => {
    if (e.relatedTarget === null) clearAll();
  });
}

function isKeyDown(code: string): boolean {
  return activeKeys.has(code);
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  private stinkEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private stinkUntil: number = 0;
  private playerGraphics!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private lastE: boolean = false;
  private lastQ: boolean = false;
  private lastSpace: boolean = false;
  isSniffing: boolean = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'playerDot');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    setupGlobalKeyTracking();

    this.setDepth(10);
    this.setDisplaySize(PLAYER_SIZE * 2, PLAYER_SIZE * 2);
    this.setVisible(true);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(PLAYER_SIZE - 2);
    body.setOffset(2, 2);
    body.setCollideWorldBounds(true);
    body.setBounce(0, 0);
    body.setMaxVelocity(PLAYER_SPEED, PLAYER_SPEED);
    body.setDrag(1000, 1000);

    this.playerGraphics = scene.add.graphics();
    this.nameText = scene.add.text(x, y - 24, 'ASTRO', {
      fontSize: '10px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5).setDepth(11);
  }

  getInteractRadius(): number {
    const store = getStore();
    if (isStatusActive(store.extendedReachUntil)) {
      return EXTENDED_INTERACT_RADIUS;
    }
    return INTERACT_RADIUS;
  }

  update() {
    const store = getStore();
    let vx = 0;
    let vy = 0;

    const left = isKeyDown('ArrowLeft') || isKeyDown('KeyA');
    const right = isKeyDown('ArrowRight') || isKeyDown('KeyD');
    const up = isKeyDown('ArrowUp') || isKeyDown('KeyW');
    const down = isKeyDown('ArrowDown') || isKeyDown('KeyS');

    if (left) vx = -PLAYER_SPEED;
    else if (right) vx = PLAYER_SPEED;

    if (up) vy = -PLAYER_SPEED;
    else if (down) vy = PLAYER_SPEED;

    if (vx !== 0 && vy !== 0) {
      vx *= 0.707;
      vy *= 0.707;
    }

    if (this.body) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(vx, vy);
    }

    this.isSniffing = isKeyDown('ShiftLeft') || isKeyDown('ShiftRight');

    const isInvisible = isStatusActive(store.invisibleUntil);
    const alpha = isInvisible ? 0.3 : 1;

    this.playerGraphics.clear();
    this.playerGraphics.setDepth(10);

    this.playerGraphics.fillStyle(0xf5a623, alpha);
    this.playerGraphics.fillCircle(this.x, this.y, PLAYER_SIZE);

    this.playerGraphics.fillStyle(0x8B4513, alpha);
    this.playerGraphics.fillCircle(this.x, this.y - 8, 6);

    this.playerGraphics.fillStyle(0x000000, alpha);
    this.playerGraphics.fillCircle(this.x - 4, this.y - 10, 2);
    this.playerGraphics.fillCircle(this.x + 4, this.y - 10, 2);

    if (isStatusActive(this.stinkUntil)) {
      this.playerGraphics.lineStyle(1, 0x00ff00, 0.6);
      for (let i = 0; i < 5; i++) {
        const angle = (Date.now() / 500 + i * 1.2) % (Math.PI * 2);
        const r = PLAYER_SIZE + 5 + Math.sin(Date.now() / 300 + i) * 5;
        const sx = this.x + Math.cos(angle) * r;
        const sy = this.y + Math.sin(angle) * r;
        this.playerGraphics.strokeCircle(sx, sy, 3);
      }
    }

    this.nameText.setPosition(this.x, this.y - 28);
  }

  isEPressed(): boolean {
    const cur = isKeyDown('KeyE');
    const just = cur && !this.lastE;
    this.lastE = cur;
    return just;
  }

  isQPressed(): boolean {
    const cur = isKeyDown('KeyQ');
    const just = cur && !this.lastQ;
    this.lastQ = cur;
    return just;
  }

  isSpacePressed(): boolean {
    const cur = isKeyDown('Space');
    const just = cur && !this.lastSpace;
    this.lastSpace = cur;
    return just;
  }

  activateStink(): void {
    this.stinkUntil = Date.now() + 6000;
  }

  bark(scene: Phaser.Scene, npcs: Phaser.Physics.Arcade.Sprite[]): void {
    const store = getStore();
    const isSqueakBark = isStatusActive(store.squeakBarkUntil);

    const barkText = scene.add.text(this.x, this.y - 40, isSqueakBark ? 'SQUEAK!' : 'BARK!', {
      fontSize: '16px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: isSqueakBark ? '#ff69b4' : '#ffaa00',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);

    scene.tweens.add({
      targets: barkText,
      y: barkText.y - 30,
      alpha: 0,
      duration: 800,
      onComplete: () => barkText.destroy(),
    });

    const barkCircle = scene.add.graphics();
    barkCircle.lineStyle(2, isSqueakBark ? 0xff69b4 : 0xffaa00, 0.6);
    barkCircle.strokeCircle(this.x, this.y, 10);
    barkCircle.setDepth(9);

    scene.tweens.add({
      targets: barkCircle,
      alpha: 0,
      scaleX: BARK_RADIUS / 10,
      scaleY: BARK_RADIUS / 10,
      duration: 300,
      onComplete: () => barkCircle.destroy(),
    });

    for (const npc of npcs) {
      const dist = Phaser.Math.Distance.Between(this.x, this.y, npc.x, npc.y);
      if (dist < BARK_RADIUS) {
        const angle = Phaser.Math.Angle.Between(this.x, this.y, npc.x, npc.y);
        (npc.body as Phaser.Physics.Arcade.Body).setVelocity(
          Math.cos(angle) * BARK_PUSHBACK,
          Math.sin(angle) * BARK_PUSHBACK
        );

        if (isSqueakBark && (npc as any).stun) {
          (npc as any).stun(2000);
        }
      }
    }
  }

  cleanup(): void {
    this.playerGraphics.destroy();
    this.nameText.destroy();
  }
}
