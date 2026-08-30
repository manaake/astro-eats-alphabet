import Phaser from 'phaser';
import { getStore, isStatusActive } from '../store';
import { WORLD_W, WORLD_H } from '../constants';
import { playBark, playSqueakBark } from '../audio/soundFX';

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

  window.addEventListener('keydown', (e) => { activeKeys.add(e.code); });
  window.addEventListener('keyup', (e) => { activeKeys.delete(e.code); });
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
  private playerGraphics!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  private pooGraphics!: Phaser.GameObjects.Graphics;
  private lastE: boolean = false;
  private lastQ: boolean = false;
  private lastSpace: boolean = false;
  private lastNum1: boolean = false;
  private lastNum2: boolean = false;
  private lastNum3: boolean = false;
  isSniffing: boolean = false;
  private zombieDirLastChange: number = 0;
  private zombieVx: number = 0;
  private zombieVy: number = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'playerDot');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    setupGlobalKeyTracking();

    this.setDepth(10);
    this.setDisplaySize(PLAYER_SIZE * 2, PLAYER_SIZE * 2);
    this.setVisible(false);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setCircle(PLAYER_SIZE - 2);
    body.setOffset(2, 2);
    body.setCollideWorldBounds(true);
    body.setBounce(0, 0);
    body.setMaxVelocity(PLAYER_SPEED * 1.6, PLAYER_SPEED * 1.6);
    body.setDrag(1000, 1000);

    this.playerGraphics = scene.add.graphics();
    this.pooGraphics = scene.add.graphics().setDepth(8);
    this.nameText = scene.add.text(x, y - 24, 'ASTRO', {
      fontSize: '10px',
      fontFamily: 'monospace',
      color: '#cccccc',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5).setDepth(11);
  }

  getInteractRadius(): number {
    const store = getStore();
    return isStatusActive(store.extendedReachUntil)
      ? EXTENDED_INTERACT_RADIUS
      : INTERACT_RADIUS;
  }

  hasStink(): boolean {
    return isStatusActive(getStore().stinkUntil);
  }

  update() {
    const store = getStore();
    const now = Date.now();

    // ── Poo mechanic ──────────────────────────────────────────────────────
    const currentlyPooing = store.pooEndAt > 0 && now < store.pooEndAt;

    if (!currentlyPooing && store.pooEndAt === 0 && now >= store.pooAt) {
      store.pooEndAt = now + 5000;
    }
    if (store.pooEndAt > 0 && now >= store.pooEndAt) {
      store.pooEndAt = 0;
      store.pooAt = now + 60000 + Math.random() * 60000;
    }

    const isPooing = store.pooEndAt > 0 && now < store.pooEndAt;

    // ── Movement ──────────────────────────────────────────────────────────
    let vx = 0;
    let vy = 0;

    if (!isPooing) {
      if (isStatusActive(store.zombieUntil)) {
        // Zombie mode: slow wandering in random directions
        const nowZ = Date.now();
        if (nowZ - this.zombieDirLastChange > 1400) {
          const angle = Math.random() * Math.PI * 2;
          this.zombieVx = Math.cos(angle) * 48;
          this.zombieVy = Math.sin(angle) * 48;
          this.zombieDirLastChange = nowZ;
        }
        vx = this.zombieVx;
        vy = this.zombieVy;
      } else {
        const speed = isStatusActive(store.speedBoostUntil) ? PLAYER_SPEED * 1.5 : PLAYER_SPEED;
        const left  = isKeyDown('ArrowLeft')  || isKeyDown('KeyA');
        const right = isKeyDown('ArrowRight') || isKeyDown('KeyD');
        const up    = isKeyDown('ArrowUp')    || isKeyDown('KeyW');
        const down  = isKeyDown('ArrowDown')  || isKeyDown('KeyS');

        if (left)  vx = -speed;
        else if (right) vx = speed;
        if (up)    vy = -speed;
        else if (down)  vy = speed;

        if (vx !== 0 && vy !== 0) { vx *= 0.707; vy *= 0.707; }
      }
    }

    if (this.body) {
      (this.body as Phaser.Physics.Arcade.Body).setVelocity(vx, vy);
    }

    this.isSniffing = isKeyDown('ShiftLeft') || isKeyDown('ShiftRight');

    // ── Draw ──────────────────────────────────────────────────────────────
    const isInvisible = isStatusActive(store.invisibleUntil);
    const alpha = isInvisible ? 0.3 : 1;

    this.playerGraphics.clear();
    this.playerGraphics.setDepth(10);
    this.pooGraphics.clear();

    this.drawEightBitDog(alpha, isPooing, isStatusActive(store.zombieUntil));

    // Stink halo
    if (isStatusActive(store.stinkUntil)) {
      this.playerGraphics.lineStyle(1, 0x66ff66, 0.6);
      for (let i = 0; i < 5; i++) {
        const angle = (Date.now() / 500 + i * 1.2) % (Math.PI * 2);
        const r = PLAYER_SIZE + 5 + Math.sin(Date.now() / 300 + i) * 5;
        this.playerGraphics.strokeCircle(
          this.x + Math.cos(angle) * r,
          this.y + Math.sin(angle) * r,
          3
        );
      }
    }

    // Speed boost trail
    if (isStatusActive(store.speedBoostUntil)) {
      this.playerGraphics.fillStyle(0xffaa00, 0.15);
      this.playerGraphics.fillCircle(this.x - 6, this.y, 8);
      this.playerGraphics.fillStyle(0xffaa00, 0.08);
      this.playerGraphics.fillCircle(this.x - 12, this.y, 5);
    }

    // Poo visual (squatting + pile — sparkly if easter egg found)
    if (isPooing) {
      if (store.sparklyPoo) {
        const t = Date.now() / 250;
        const sparkCols = [0xFF1744, 0xE040FB, 0xFF6D00, 0xFFD700, 0x76FF03, 0xFF4081];
        for (let i = 0; i < 3; i++) {
          const pulse = Math.sin(t + i * 1.05) * 0.25 + 0.75;
          this.pooGraphics.fillStyle(sparkCols[i * 2], pulse);
          this.pooGraphics.fillEllipse(this.x + (i - 1) * 6, this.y + 20 + Math.abs(i - 1) * 3, 12 - Math.abs(i-1)*2, 9 - Math.abs(i-1)*2);
        }
        // Sparkle dots orbiting the pile
        for (let i = 0; i < 5; i++) {
          const a = t + i * (Math.PI * 2 / 5);
          const alpha = Math.sin(t * 2 + i) * 0.35 + 0.65;
          this.pooGraphics.fillStyle(sparkCols[i % sparkCols.length], alpha);
          this.pooGraphics.fillCircle(this.x + Math.cos(a) * 13, this.y + 20 + Math.sin(a) * 7, 2);
        }
        // Silver shimmer
        this.pooGraphics.fillStyle(0xFFFFFF, Math.sin(t * 3) * 0.2 + 0.3);
        this.pooGraphics.fillEllipse(this.x - 3, this.y + 18, 6, 4);
      } else {
        this.pooGraphics.fillStyle(0x6D4C41, 0.9);
        this.pooGraphics.fillEllipse(this.x, this.y + 22, 18, 10);
        this.pooGraphics.fillStyle(0x4E342E, 0.9);
        this.pooGraphics.fillEllipse(this.x + 3, this.y + 19, 12, 8);
        this.pooGraphics.fillStyle(0x6D4C41, 0.9);
        this.pooGraphics.fillEllipse(this.x - 2, this.y + 17, 8, 6);
        this.pooGraphics.lineStyle(1, 0x5D4037, 0.8);
        this.pooGraphics.strokeCircle(this.x + 1, this.y + 20, 4);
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

  // Returns 1, 2, or 3 if that digit was just pressed; 0 otherwise
  justPressedAbilitySlot(): number {
    const n1 = isKeyDown('Digit1') || isKeyDown('Numpad1');
    const n2 = isKeyDown('Digit2') || isKeyDown('Numpad2');
    const n3 = isKeyDown('Digit3') || isKeyDown('Numpad3');
    let result = 0;
    if (n1 && !this.lastNum1) result = 1;
    else if (n2 && !this.lastNum2) result = 2;
    else if (n3 && !this.lastNum3) result = 3;
    this.lastNum1 = n1;
    this.lastNum2 = n2;
    this.lastNum3 = n3;
    return result;
  }

  private drawEightBitDog(alpha: number, squatting: boolean, zombie: boolean = false) {
    const P  = 3;
    const g  = this.playerGraphics;
    const cx = Math.floor(this.x);
    // Squat shifts body down slightly
    const cy = Math.floor(this.y) + (squatting ? 3 : 0);

    // Dark grey/black colour palette
    const GREY   = 0x555555;
    const DARK   = 0x2A2A2A;
    const BLACK  = 0x111111;
    const SILVER = 0x999999;
    const PINK   = 0xF4A0A0;

    const ox = cx - 4 * P;
    const oy = cy - 5 * P;

    const px = (col: number, row: number, w: number, h: number, color: number) => {
      g.fillStyle(color, alpha);
      g.fillRect(ox + col * P, oy + row * P, w * P, h * P);
    };

    // Tail (wagging — wags faster when pooing)
    const wagSpeed = squatting ? 80 : 140;
    const wagUp = Math.sin(Date.now() / wagSpeed) > 0;
    const tw = wagUp ? -1 : 0;
    px(0, 3 + tw, 1, 3, DARK);
    px(1, 2 + tw, 1, 1, DARK);

    // Body
    px(1, 3, 7, 4, GREY);
    // Belly patch (lighter grey)
    px(2, 4, 2, 2, SILVER);

    // Legs — slightly bent when squatting
    if (squatting) {
      px(5, 6, 2, 3, GREY);
      px(5, 8, 2, 1, DARK);
      px(2, 6, 2, 3, GREY);
      px(2, 8, 2, 1, DARK);
    } else {
      px(5, 7, 2, 2, GREY);
      px(5, 8, 2, 1, DARK);
      px(2, 7, 2, 2, GREY);
      px(2, 8, 2, 1, DARK);
    }

    // Head
    px(4, 0, 5, 4, GREY);
    // Ear
    px(5, -2, 2, 2, DARK);
    px(6, -2, 1, 1, PINK);

    // Eye — glows red in zombie mode
    if (zombie) {
      const glow = Math.sin(Date.now() / 220) * 0.35 + 0.65;
      g.fillStyle(0xFF1744, glow);
      g.fillCircle(ox + 7 * P + P * 0.5, oy + 1 * P + P * 0.5, P * 1.3);
      g.fillStyle(0xFF6D00, glow * 0.7);
      g.fillCircle(ox + 7 * P + P * 0.5, oy + 1 * P + P * 0.5, P * 0.6);
    } else {
      px(7, 1, 1, 1, BLACK);
      g.fillStyle(0xffffff, alpha * 0.8);
      g.fillRect(ox + 7 * P, oy + 1 * P, 1, 1);
    }

    // Snout
    px(8, 2, 2, 1, SILVER);
    // Nose
    px(9, 2, 1, 1, BLACK);
  }

  activateStink(): void {
    getStore().stinkUntil = Date.now() + 6000;
  }

  bark(scene: Phaser.Scene, npcs: Phaser.Physics.Arcade.Sprite[]): void {
    const store = getStore();
    const isSqueakBark = isStatusActive(store.squeakBarkUntil);
    try { isSqueakBark ? playSqueakBark() : playBark(); } catch { /* audio blocked */ }

    const barkText = scene.add.text(this.x, this.y - 40, isSqueakBark ? 'SQUEAK!' : 'WOOF!', {
      fontSize: '16px', fontFamily: 'monospace', fontStyle: 'bold',
      color: isSqueakBark ? '#ff69b4' : '#ffaa00',
      stroke: '#000000', strokeThickness: 3,
    }).setOrigin(0.5).setDepth(20);

    scene.tweens.add({
      targets: barkText, y: barkText.y - 30, alpha: 0, duration: 800,
      onComplete: () => barkText.destroy(),
    });

    const barkCircle = scene.add.graphics();
    barkCircle.lineStyle(2, isSqueakBark ? 0xff69b4 : 0xffaa00, 0.6);
    barkCircle.strokeCircle(this.x, this.y, 10);
    barkCircle.setDepth(9);

    scene.tweens.add({
      targets: barkCircle, alpha: 0, scaleX: BARK_RADIUS / 10, scaleY: BARK_RADIUS / 10,
      duration: 300, onComplete: () => barkCircle.destroy(),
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
    this.pooGraphics.destroy();
    this.nameText.destroy();
  }
}
