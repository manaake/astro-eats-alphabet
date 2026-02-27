import Phaser from 'phaser';
import { getStore, isStatusActive } from '../store';
import { WORLD_W, WORLD_H } from '../constants';

const PLAYER_SPEED = 160;
const PLAYER_SIZE = 20;
const INTERACT_RADIUS = 50;
const EXTENDED_INTERACT_RADIUS = 75;
const BARK_RADIUS = 80;
const BARK_PUSHBACK = 200;

export class Player extends Phaser.Physics.Arcade.Sprite {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private wasd!: { W: Phaser.Input.Keyboard.Key; A: Phaser.Input.Keyboard.Key; S: Phaser.Input.Keyboard.Key; D: Phaser.Input.Keyboard.Key };
  private eKey!: Phaser.Input.Keyboard.Key;
  private qKey!: Phaser.Input.Keyboard.Key;
  private spaceKey!: Phaser.Input.Keyboard.Key;
  private shiftKey!: Phaser.Input.Keyboard.Key;
  private stinkEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private stinkUntil: number = 0;
  private playerGraphics!: Phaser.GameObjects.Graphics;
  private nameText!: Phaser.GameObjects.Text;
  isSniffing: boolean = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, 'playerDot');
    scene.add.existing(this);
    scene.physics.add.existing(this);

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

    if (scene.input.keyboard) {
      this.cursors = scene.input.keyboard.createCursorKeys();
      this.wasd = {
        W: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W),
        A: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A),
        S: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S),
        D: scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      };
      this.eKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
      this.qKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.Q);
      this.spaceKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);
      this.shiftKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT);

      const resetKeys = () => {
        if (scene.input.keyboard) {
          scene.input.keyboard.resetKeys();
        }
      };
      window.addEventListener('blur', resetKeys);
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) resetKeys();
      });
      scene.game.canvas.addEventListener('mouseout', resetKeys);
    }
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

    if (this.cursors.left.isDown || this.wasd.A.isDown) vx = -PLAYER_SPEED;
    else if (this.cursors.right.isDown || this.wasd.D.isDown) vx = PLAYER_SPEED;

    if (this.cursors.up.isDown || this.wasd.W.isDown) vy = -PLAYER_SPEED;
    else if (this.cursors.down.isDown || this.wasd.S.isDown) vy = PLAYER_SPEED;

    if (vx !== 0 && vy !== 0) {
      vx *= 0.707;
      vy *= 0.707;
    }

    if (this.body) {
      const body = this.body as Phaser.Physics.Arcade.Body;
      body.setVelocity(vx, vy);

      const margin = PLAYER_SIZE + 5;
      const nudge = PLAYER_SPEED;
      const nearLeft = this.x < margin;
      const nearRight = this.x > WORLD_W - margin;
      const nearTop = this.y < margin;
      const nearBottom = this.y > WORLD_H - margin;

      if (nearLeft && nearTop) {
        if (vx === 0 && vy === 0) { body.setVelocity(nudge, nudge); }
        else if (vx <= 0 && vy <= 0) { body.setVelocity(Math.max(vx, nudge), Math.max(vy, nudge)); }
      } else if (nearRight && nearTop) {
        if (vx === 0 && vy === 0) { body.setVelocity(-nudge, nudge); }
        else if (vx >= 0 && vy <= 0) { body.setVelocity(Math.min(vx, -nudge), Math.max(vy, nudge)); }
      } else if (nearLeft && nearBottom) {
        if (vx === 0 && vy === 0) { body.setVelocity(nudge, -nudge); }
        else if (vx <= 0 && vy >= 0) { body.setVelocity(Math.max(vx, nudge), Math.min(vy, -nudge)); }
      } else if (nearRight && nearBottom) {
        if (vx === 0 && vy === 0) { body.setVelocity(-nudge, -nudge); }
        else if (vx >= 0 && vy >= 0) { body.setVelocity(Math.min(vx, -nudge), Math.min(vy, -nudge)); }
      }
    }
    this.isSniffing = this.shiftKey.isDown;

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
    return Phaser.Input.Keyboard.JustDown(this.eKey);
  }

  isQPressed(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.qKey);
  }

  isSpacePressed(): boolean {
    return Phaser.Input.Keyboard.JustDown(this.spaceKey);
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
