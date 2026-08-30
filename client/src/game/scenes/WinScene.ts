import Phaser from 'phaser';
import { resetStore } from '../store';
import { ChipTune } from '../audio/chipTune';

// Pixel art dog painter — shared between WinScene dog and player preview
function drawPixelDog(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  P: number,                // px per "pixel"
  opts: {
    alpha?: number;
    mouthOpen?: boolean;
    armsUp?: boolean;
    facingLeft?: boolean;
  } = {},
) {
  const { alpha = 1, mouthOpen = false, armsUp = false } = opts;

  const TAN   = 0xE8933A;
  const DARK  = 0x7B3F10;
  const BLACK = 0x111111;
  const CREAM = 0xFFF0C0;
  const PINK  = 0xF4A0A0;
  const RED   = 0xDD2222;

  // grid origin: col 0 = cx - 4P, row 0 = cy - 5P
  const ox = cx - 4 * P;
  const oy = cy - 5 * P;

  const px = (col: number, row: number, w: number, h: number, color: number, a = alpha) => {
    g.fillStyle(color, a);
    g.fillRect(ox + col * P, oy + row * P, w * P, h * P);
  };

  // Tail (wag)
  const wagUp = Math.sin(Date.now() / 140) > 0;
  const tw = wagUp ? -1 : 0;
  px(0, 3 + tw, 1, 3, DARK);
  px(1, 2 + tw, 1, 1, DARK);

  // Body
  px(1, 3, 7, 4, TAN);
  // Belly
  px(2, 4, 2, 2, CREAM);

  // Head
  px(4, 0, 5, 4, TAN);
  // Ear
  px(5, -2, 2, 2, DARK);
  px(6, -2, 1, 1, PINK);

  // Eye
  px(7, 1, 1, 1, BLACK);
  // Eye shine
  g.fillStyle(0xffffff, alpha * 0.7);
  g.fillRect(ox + 7 * P, oy + 1 * P, Math.max(1, P / 3), Math.max(1, P / 3));

  // Snout
  px(8, 2, 2, 1, CREAM);
  // Nose
  px(9, 2, 1, 1, BLACK);

  // Mouth — closed by default, open when eating/celebrating
  if (mouthOpen) {
    px(8, 3, 2, 1, RED);
    // Teeth
    g.fillStyle(0xffffff, alpha);
    g.fillRect(ox + 8 * P, oy + 3 * P, P, Math.max(1, P / 2));
  }

  // Legs
  if (armsUp) {
    // Front leg raises in victory
    px(7, 5, 1, 2, TAN);
    px(8, 4, 1, 2, TAN);
    // Back legs normal
    px(2, 7, 2, 2, TAN);
    px(2, 8, 2, 1, DARK);
  } else {
    px(5, 7, 2, 2, TAN);
    px(5, 8, 2, 1, DARK);
    px(2, 7, 2, 2, TAN);
    px(2, 8, 2, 1, DARK);
  }
}

// Pixel-art style trophy (squares grid)
function drawTrophy(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  scale: number,
) {
  if (scale <= 0) return;
  const P = Math.max(1, Math.round(6 * scale)); // 6px per block at full scale
  const GOLD   = 0xFFD700;
  const AMBER  = 0xFFAA00;
  const DARK_G = 0xCC8800;
  const WHITE  = 0xFFFFFF;

  const block = (col: number, row: number, w: number, h: number, color: number, a = 1.0) => {
    g.fillStyle(color, a);
    g.fillRect(cx + col * P, cy + row * P, w * P, h * P);
  };

  // Pixel art trophy grid — origin: center of cup mouth
  // Total: 14 wide, 18 tall at scale 1

  // Rim / mouth of cup
  block(-7, -12, 14, 1, AMBER);
  block(-6, -11, 12, 1, GOLD);

  // Cup body (trapezoid: narrower at bottom)
  block(-6, -10, 12, 2, GOLD);
  block(-5, -8,  10, 2, GOLD);
  block(-4, -6,   8, 2, GOLD);
  block(-3, -4,   6, 2, GOLD);

  // Cup shine
  block(-5, -10, 2, 6, WHITE, 0.35 * scale);

  // Star on cup
  block(-1, -8, 2, 2, WHITE, 0.9 * scale);
  block(-2, -7, 4, 1, WHITE, 0.6 * scale);
  block(-1, -6, 2, 1, WHITE, 0.6 * scale);

  // Handles
  block(-7, -9, 1, 4, DARK_G);
  block(-8, -8, 1, 2, DARK_G);
  block(6,  -9, 1, 4, DARK_G);
  block(7,  -8, 1, 2, DARK_G);
  // Handle inner (dark hole effect)
  block(-7, -8, 1, 2, 0x1a1a3a, 0.7 * scale);
  block(6,  -8, 1, 2, 0x1a1a3a, 0.7 * scale);

  // Stem
  block(-1, -2, 2, 3, DARK_G);
  block(-2, -2, 4, 1, GOLD);

  // Base
  block(-4, 1, 8, 2, GOLD);
  block(-3, 3, 6, 1, AMBER);
}

// ─────────────────────────────────────────────────────────────────────────────

type WinPhase = 'fanfare' | 'approach' | 'eat' | 'celebrate';

export class WinScene extends Phaser.Scene {
  private chipTune: ChipTune | null = null;
  private dogX = -80;
  private trophyScale = 1.0;
  private phase: WinPhase = 'fanfare';
  private phaseTimer = 0;
  private dogGfx!: Phaser.GameObjects.Graphics;
  private trophyGfx!: Phaser.GameObjects.Graphics;
  private particles: { x: number; y: number; vx: number; vy: number; color: number; life: number; maxLife: number }[] = [];
  private celebText: Phaser.GameObjects.Text | null = null;
  private spaceKey!: Phaser.Input.Keyboard.Key;

  constructor() {
    super({ key: 'WinScene' });
  }

  create() {
    this.dogX = -80;
    this.trophyScale = 1.0;
    this.phase = 'fanfare';
    this.phaseTimer = 0;
    this.particles = [];
    this.celebText = null;

    // ── Background ──────────────────────────────────────────────────────────
    this.add.rectangle(400, 300, 800, 600, 0x080818).setOrigin(0.5);

    // Starfield
    for (let i = 0; i < 80; i++) {
      const bri = Phaser.Math.Between(100, 255);
      const col = Phaser.Display.Color.GetColor(bri, bri, bri);
      this.add.rectangle(
        Math.random() * 800, Math.random() * 600,
        Math.random() < 0.3 ? 2 : 1, Math.random() < 0.3 ? 2 : 1,
        col, Math.random() * 0.7 + 0.3,
      );
    }

    // ── Text ────────────────────────────────────────────────────────────────
    this.add.text(400, 42, 'CONGRATULATIONS!', {
      fontSize: '30px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 5,
    }).setOrigin(0.5).setDepth(5);

    this.add.text(400, 82, 'ASTRO ATE ALL 26 LETTERS!', {
      fontSize: '15px', fontFamily: 'monospace',
      color: '#ffffff', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(5);

    // ── Graphics layers ──────────────────────────────────────────────────────
    this.trophyGfx = this.add.graphics().setDepth(4);
    this.dogGfx    = this.add.graphics().setDepth(6);

    // ── Controls ─────────────────────────────────────────────────────────────
    this.spaceKey = this.input.keyboard!.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
    this.add.text(400, 568, 'SPACE to play again', {
      fontSize: '12px', fontFamily: 'monospace', color: '#555555',
    }).setOrigin(0.5).setDepth(5);

    // ── Music ────────────────────────────────────────────────────────────────
    try {
      this.chipTune = new ChipTune();
      this.chipTune.playVictory();
    } catch {
      // Audio unavailable (e.g. browser restriction) — silent fail
    }
  }

  update(_time: number, delta: number) {
    const dt = delta / 1000;
    this.phaseTimer += delta;

    // ── Phase machine ────────────────────────────────────────────────────────
    if (this.phase === 'fanfare' && this.phaseTimer > 800) {
      this.phase = 'approach';
    }

    if (this.phase === 'approach') {
      this.dogX = Math.min(240, this.dogX + 140 * dt);
      if (this.dogX >= 240) {
        this.phase = 'eat';
        this.phaseTimer = 0;
      }
    }

    if (this.phase === 'eat') {
      this.trophyScale = Math.max(0, 1 - this.phaseTimer / 1200);
      if (this.trophyScale <= 0) {
        this.phase = 'celebrate';
        this.phaseTimer = 0;
        this.spawnConfetti();
        this.celebText = this.add.text(400, 400, 'ASTRO WINS!', {
          fontSize: '40px', fontFamily: 'monospace', fontStyle: 'bold',
          color: '#FFD700', stroke: '#000000', strokeThickness: 6,
        }).setOrigin(0.5).setDepth(10);
        this.tweens.add({
          targets: this.celebText, scaleX: 1.15, scaleY: 1.15,
          yoyo: true, repeat: -1, duration: 400,
        });
      }
    }

    // ── Particle update ──────────────────────────────────────────────────────
    const alive: typeof this.particles = [];
    for (const p of this.particles) {
      p.x  += p.vx * dt;
      p.y  += p.vy * dt;
      p.vy += 200 * dt;  // gravity
      p.life -= delta;
      if (p.life > 0) alive.push(p);
    }
    this.particles = alive;

    // ── Draw ─────────────────────────────────────────────────────────────────
    this.trophyGfx.clear();
    if (this.trophyScale > 0) {
      drawTrophy(this.trophyGfx, 440, 300, this.trophyScale);
    }

    this.dogGfx.clear();

    // Confetti
    for (const p of this.particles) {
      const a = Math.min(1, p.life / (p.maxLife * 0.4));
      this.dogGfx.fillStyle(p.color, a);
      this.dogGfx.fillRect(p.x - 4, p.y - 4, 8, 8);
    }

    // Dog bounce when celebrating
    const bounceY = this.phase === 'celebrate'
      ? 300 + Math.abs(Math.sin(Date.now() / 220)) * -14
      : 300;

    drawPixelDog(this.dogGfx, this.dogX, bounceY, 5, {
      mouthOpen: this.phase === 'eat' || this.phase === 'celebrate',
      armsUp:    this.phase === 'celebrate',
    });

    // ── Restart ──────────────────────────────────────────────────────────────
    if (this.phase === 'celebrate' && Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      this.restartGame();
    }
  }

  private spawnConfetti() {
    const COLORS = [0xFF4444, 0xFFD700, 0x44FF44, 0x44AAFF, 0xFF44FF, 0xFF8800, 0x00FFCC];
    for (let i = 0; i < 55; i++) {
      const life = 2000 + Math.random() * 1500;
      this.particles.push({
        x: 200 + Math.random() * 400,
        y: 150 + Math.random() * 150,
        vx: (Math.random() - 0.5) * 220,
        vy: -80 - Math.random() * 140,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        life,
        maxLife: life,
      });
    }
  }

  private restartGame() {
    if (this.chipTune) { this.chipTune.stop(); this.chipTune = null; }
    resetStore();
    this.scene.start('HomeScene');
  }

  shutdown() {
    if (this.chipTune) { this.chipTune.stop(); this.chipTune = null; }
  }
}
