import Phaser from 'phaser';

export type NPCType = 'cat' | 'kid' | 'teacher' | 'janitor';

interface WaypointConfig {
  points: { x: number; y: number }[];
  speed: number;
}

export class NPC extends Phaser.Physics.Arcade.Sprite {
  npcType: NPCType;
  private graphics!: Phaser.GameObjects.Graphics;
  private label!: Phaser.GameObjects.Text;
  private stunUntil: number = 0;
  private wanderTimer: number = 0;
  private wanderDir: { x: number; y: number } = { x: 0, y: 0 };
  private waypoints: { x: number; y: number }[] | null = null;
  private waypointIndex: number = 0;
  private waypointSpeed: number = 60;
  private facingAngle: number = 0;
  private visionRange: number = 120;
  private visionAngle: number = Math.PI / 3;
  private npcColor: number;

  constructor(scene: Phaser.Scene, x: number, y: number, type: NPCType, waypoint?: WaypointConfig) {
    super(scene, x, y, '');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.npcType = type;
    this.setVisible(false);
    this.setSize(24, 24);
    this.setCollideWorldBounds(true);

    if (waypoint) {
      this.waypoints = waypoint.points;
      this.waypointSpeed = waypoint.speed;
    }

    const colors: Record<NPCType, number> = {
      cat: 0x9b59b6,
      kid: 0x3498db,
      teacher: 0xe74c3c,
      janitor: 0x2ecc71,
    };
    this.npcColor = colors[type];

    const labels: Record<NPCType, string> = {
      cat: 'Cat',
      kid: 'Kid',
      teacher: 'Teacher',
      janitor: 'Janitor',
    };

    this.graphics = scene.add.graphics().setDepth(5);
    this.label = scene.add.text(x, y - 20, labels[type], {
      fontSize: '9px',
      fontFamily: 'monospace',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5).setDepth(6);
  }

  stun(duration: number): void {
    this.stunUntil = Date.now() + duration;
    this.setVelocity(0, 0);
  }

  isStunned(): boolean {
    return Date.now() < this.stunUntil;
  }

  canSeePoint(px: number, py: number): boolean {
    if (this.npcType !== 'teacher' && this.npcType !== 'janitor') return false;

    const dist = Phaser.Math.Distance.Between(this.x, this.y, px, py);
    if (dist > this.visionRange) return false;

    const angleToPoint = Phaser.Math.Angle.Between(this.x, this.y, px, py);
    let diff = Phaser.Math.Angle.Wrap(angleToPoint - this.facingAngle);
    return Math.abs(diff) < this.visionAngle;
  }

  update(_time: number, delta: number) {
    if (this.isStunned()) {
      this.setVelocity(0, 0);
      this.drawNPC(true);
      return;
    }

    if (this.waypoints && this.waypoints.length > 0) {
      const target = this.waypoints[this.waypointIndex];
      const dist = Phaser.Math.Distance.Between(this.x, this.y, target.x, target.y);

      if (dist < 5) {
        this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
      } else {
        const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
        this.facingAngle = angle;
        this.setVelocity(
          Math.cos(angle) * this.waypointSpeed,
          Math.sin(angle) * this.waypointSpeed
        );
      }
    } else {
      this.wanderTimer -= delta;
      if (this.wanderTimer <= 0) {
        this.wanderTimer = 1000 + Math.random() * 2000;
        if (Math.random() < 0.3) {
          this.wanderDir = { x: 0, y: 0 };
        } else {
          const angle = Math.random() * Math.PI * 2;
          this.wanderDir = { x: Math.cos(angle), y: Math.sin(angle) };
          this.facingAngle = angle;
        }
      }

      this.setVelocity(this.wanderDir.x * 40, this.wanderDir.y * 40);
    }

    this.drawNPC(false);
  }

  private drawNPC(stunned: boolean) {
    this.graphics.clear();

    const alpha = stunned ? 0.4 : 1;

    if (this.npcType === 'cat') {
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillCircle(this.x, this.y, 10);
      this.graphics.fillTriangle(
        this.x - 8, this.y - 8,
        this.x - 4, this.y - 16,
        this.x, this.y - 8
      );
      this.graphics.fillTriangle(
        this.x + 8, this.y - 8,
        this.x + 4, this.y - 16,
        this.x, this.y - 8
      );
    } else if (this.npcType === 'kid') {
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillCircle(this.x, this.y - 4, 8);
      this.graphics.fillRect(this.x - 6, this.y + 4, 12, 12);
    } else {
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillCircle(this.x, this.y - 4, 10);
      this.graphics.fillRect(this.x - 8, this.y + 6, 16, 14);
    }

    if ((this.npcType === 'teacher' || this.npcType === 'janitor') && !stunned) {
      this.graphics.fillStyle(this.npcColor, 0.15);
      const startAngle = this.facingAngle - this.visionAngle;
      const endAngle = this.facingAngle + this.visionAngle;
      this.graphics.slice(this.x, this.y, this.visionRange, startAngle, endAngle, false);
      this.graphics.fillPath();
    }

    if (stunned) {
      this.graphics.lineStyle(2, 0xffff00, 0.8);
      const t = Date.now() / 200;
      for (let i = 0; i < 3; i++) {
        const a = t + (i * Math.PI * 2) / 3;
        this.graphics.strokeCircle(
          this.x + Math.cos(a) * 14,
          this.y - 12 + Math.sin(a) * 4,
          2
        );
      }
    }

    this.label.setPosition(this.x, this.y - 22);
  }

  cleanup(): void {
    this.graphics.destroy();
    this.label.destroy();
  }
}
