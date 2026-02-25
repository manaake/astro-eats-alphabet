import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Item, ItemConfig } from '../entities/Item';
import { getStore, isStatusActive } from '../store';
import { HudScene } from './HudScene';
import { WORLD_W, WORLD_H } from '../constants';

const VET_ITEM: ItemConfig = {
  letter: 'V', name: 'Vet Badge', color: 0xe74c3c, x: 500, y: 250, shape: 'rect',
};

export class VetScene extends Phaser.Scene {
  private player!: Player;
  private items: Item[] = [];
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private hud!: HudScene;
  private extractionDone: boolean = false;
  private transitioning: boolean = false;

  constructor() {
    super({ key: 'VetScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.extractionDone = false;
    this.transitioning = false;

    this.hud = this.scene.get('HudScene') as HudScene;
    this.hud.setSceneLabel('VET');
    this.scene.bringToTop('HudScene');

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.drawEnvironment();

    this.player = new Player(this, 400, 500);
    this.addCornerBlockers();

    const store = getStore();
    this.items = [];
    const v = new Item(this, VET_ITEM);
    if (store.collectedLetters.has('V')) v.collected = true;
    this.items.push(v);

    const exitZone = this.add.zone(400, 560, 90, 50);
    this.physics.add.existing(exitZone, true);
    this.physics.add.overlap(this.player, exitZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      this.cleanupScene();
      this.scene.start('StreetScene');
    });

    this.drawZoneMarker(400, 560, 'EXIT', 0xf39c12);

    if (store.mouthFull) {
      this.runExtraction();
    }
  }

  private drawEnvironment() {
    this.sceneGraphics.clear();

    this.sceneGraphics.fillStyle(0xecf0f1, 1);
    this.sceneGraphics.fillRect(0, 0, WORLD_W, WORLD_H);

    this.sceneGraphics.fillStyle(0xbdc3c7, 0.5);
    for (let x = 0; x < 800; x += 60) {
      for (let y = 52; y < 600; y += 60) {
        this.sceneGraphics.fillRect(x, y, 58, 58);
      }
    }

    this.sceneGraphics.fillStyle(0x7f8c8d, 1);
    this.sceneGraphics.fillRoundedRect(420, 200, 160, 100, 6);
    this.sceneGraphics.fillStyle(0xbdc3c7, 1);
    this.sceneGraphics.fillRoundedRect(425, 205, 150, 90, 4);

    this.add.text(500, 240, 'VET DESK', {
      fontSize: '12px', fontFamily: 'monospace', color: '#2c3e50',
    }).setOrigin(0.5).setDepth(2);

    this.add.text(400, 80, 'VETERINARY CLINIC', {
      fontSize: '18px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#2c3e50', stroke: '#ffffff', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(2);

    this.sceneGraphics.fillStyle(0xe74c3c, 0.2);
    this.sceneGraphics.fillRect(350, 140, 100, 40);
    this.add.text(400, 160, '+', {
      fontSize: '28px', fontFamily: 'monospace', fontStyle: 'bold', color: '#e74c3c',
    }).setOrigin(0.5).setDepth(2);
  }

  private addCornerBlockers() {
    const sz = 30;
    const blockers = this.physics.add.staticGroup();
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
      blockers.add(blocker);
    }
    this.physics.add.collider(this.player, blockers);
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

  private runExtraction() {
    const store = getStore();

    const extractText = this.add.text(400, 350, 'Extracting toy...', {
      fontSize: '16px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#e74c3c', stroke: '#000000', strokeThickness: 2,
    }).setOrigin(0.5).setDepth(20);

    this.time.delayedCall(1500, () => {
      store.mouthFull = false;
      extractText.setText('Toy removed!');
      extractText.setColor('#00ff88');

      this.tweens.add({
        targets: extractText,
        y: extractText.y - 30,
        alpha: 0,
        duration: 1500,
        onComplete: () => extractText.destroy(),
      });

      this.extractionDone = true;
    });
  }

  update(time: number, delta: number) {
    if (this.transitioning) return;
    const store = getStore();
    this.player.update();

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
      if (store.mouthFull && !this.extractionDone) {
        promptText = 'Extraction in progress...';
      } else {
        promptText = `Press E to collect ${nearestItem.itemName}`;
      }

      if (this.player.isEPressed() && (!store.mouthFull || this.extractionDone)) {
        nearestItem.collect();
        this.showEffect(nearestItem.x, nearestItem.y, `${nearestItem.letter} collected!`);
      }
    }

    this.hud.setPrompt(promptText);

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
    for (const item of this.items) item.cleanup();
  }
}
