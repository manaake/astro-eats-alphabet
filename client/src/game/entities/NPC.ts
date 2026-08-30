import Phaser from 'phaser';

export type NPCType = 'cat' | 'kid' | 'teacher' | 'janitor' | 'animalControl' | 'dog';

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
  private tailWag: number = 0;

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
      cat:           0x9b59b6,
      kid:           0x3498db,
      teacher:       0xe74c3c,
      janitor:       0x2ecc71,
      animalControl: 0x1565C0,
      dog:           0xC08040,
    };
    this.npcColor = colors[type];

    const labels: Record<NPCType, string> = {
      cat:           'Cat',
      kid:           'Kid',
      teacher:       'Teacher',
      janitor:       'Janitor',
      animalControl: 'CTRL',
      dog:           'Buddy',
    };

    this.graphics = scene.add.graphics().setDepth(5);
    this.label = scene.add.text(x, y - 20, labels[type], {
      fontSize: '9px',
      fontFamily: 'monospace',
      color: type === 'animalControl' ? '#ff4444' : '#ffffff',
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
    this.tailWag += delta;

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

      const wanderSpeed = this.npcType === 'animalControl' ? 55 : 40;
      this.setVelocity(this.wanderDir.x * wanderSpeed, this.wanderDir.y * wanderSpeed);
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
      // Eyes
      this.graphics.fillStyle(0xffffff, alpha);
      this.graphics.fillCircle(this.x - 3, this.y - 1, 2);
      this.graphics.fillCircle(this.x + 3, this.y - 1, 2);
    } else if (this.npcType === 'kid') {
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillCircle(this.x, this.y - 4, 8);
      this.graphics.fillRect(this.x - 6, this.y + 4, 12, 12);
      // Face
      this.graphics.fillStyle(0xFFDAB9, alpha);
      this.graphics.fillCircle(this.x, this.y - 4, 6);
    } else if (this.npcType === 'animalControl') {
      // Navy uniform body
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillCircle(this.x, this.y - 4, 10);
      this.graphics.fillRect(this.x - 8, this.y + 6, 16, 14);
      // Face
      this.graphics.fillStyle(0xFFDAB9, alpha);
      this.graphics.fillCircle(this.x, this.y - 4, 7);
      // Hat
      this.graphics.fillStyle(0x0D3A80, alpha);
      this.graphics.fillRect(this.x - 9, this.y - 14, 18, 5);
      this.graphics.fillRect(this.x - 6, this.y - 20, 12, 8);
      // Badge
      this.graphics.fillStyle(0xFFD700, alpha);
      this.graphics.fillRect(this.x - 4, this.y + 8, 8, 5);
      // Net (raised)
      this.graphics.lineStyle(1, 0xCCCCCC, alpha * 0.8);
      this.graphics.beginPath();
      this.graphics.moveTo(this.x + 8, this.y + 8);
      this.graphics.lineTo(this.x + 18, this.y - 8);
      this.graphics.strokePath();
      // Net head
      this.graphics.strokeCircle(this.x + 18, this.y - 8, 6);
    } else if (this.npcType === 'dog') {
      // Friendly neighbour dog
      const wag = Math.sin(this.tailWag / 140) > 0;
      const tw = wag ? -1 : 1;
      // Tail
      this.graphics.fillStyle(0x8B5E2A, alpha);
      this.graphics.fillRect(this.x - 14, this.y - 3 + tw, 4, 8);
      // Body
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillRoundedRect(this.x - 10, this.y - 4, 20, 12, 4);
      // Head
      this.graphics.fillRoundedRect(this.x + 6, this.y - 10, 14, 12, 4);
      // Ear
      this.graphics.fillStyle(0x8B5E2A, alpha);
      this.graphics.fillRect(this.x + 16, this.y - 14, 5, 7);
      // Eye
      this.graphics.fillStyle(0x111111, alpha);
      this.graphics.fillCircle(this.x + 17, this.y - 6, 2);
      // Nose
      this.graphics.fillStyle(0x222222, alpha);
      this.graphics.fillCircle(this.x + 20, this.y - 3, 2);
      // Legs
      this.graphics.fillStyle(this.npcColor, alpha);
      this.graphics.fillRect(this.x - 8, this.y + 8, 5, 8);
      this.graphics.fillRect(this.x + 2, this.y + 8, 5, 8);
    } else {
      // teacher / janitor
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

    if (this.npcType === 'animalControl' && !stunned) {
      // Detection range indicator (faint)
      this.graphics.lineStyle(1, 0xff4444, 0.08);
      this.graphics.strokeCircle(this.x, this.y, 80);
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

    this.label.setPosition(this.x, this.y - 26);
  }

  cleanup(): void {
    this.graphics.destroy();
    this.label.destroy();
  }
}
