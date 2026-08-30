import Phaser from 'phaser';
import { Player } from '../entities/Player';
import { Item, ItemConfig } from '../entities/Item';
import { getStore, isStatusActive } from '../store';
import { HudScene } from './HudScene';
import { WORLD_W, WORLD_H } from '../constants';

const BEACH_ITEMS: ItemConfig[] = [
  { letter: 'I', name: 'Inflatable Pool', color: 0x3498db, x: 200, y: 200, shape: 'circle' },
  { letter: 'J', name: 'Jellyfish', color: 0x9b59b6, x: 300, y: 400, shape: 'triangle' },
  { letter: 'O', name: 'Octopus', color: 0xe91e63, x: 650, y: 300, shape: 'circle' },
];

export class BeachScene extends Phaser.Scene {
  private player!: Player;
  private items: Item[] = [];
  private sceneGraphics!: Phaser.GameObjects.Graphics;
  private hud!: HudScene;
  private lightningZone!: Phaser.GameObjects.Zone;
  private lightningGraphics!: Phaser.GameObjects.Graphics;
  private transitioning: boolean = false;

  constructor() {
    super({ key: 'BeachScene' });
  }

  create() {
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.transitioning = false;

    this.hud = this.scene.get('HudScene') as HudScene;
    this.hud.setSceneLabel('BEACH');
    this.scene.bringToTop('HudScene');

    this.sceneGraphics = this.add.graphics().setDepth(0);
    this.drawEnvironment();

    this.player = new Player(this, 100, 400);
    const store = getStore();
    this.items = [];
    for (const cfg of BEACH_ITEMS) {
      const item = new Item(this, cfg);
      if (store.collectedLetters.has(cfg.letter)) item.collected = true;
      this.items.push(item);
    }

    this.sceneGraphics.fillStyle(0x5d6d7e, 0.8);
    this.sceneGraphics.fillRoundedRect(590, 360, 120, 80, 10);
    this.add.text(650, 395, 'ROCK', {
      fontSize: '10px', fontFamily: 'monospace', color: '#999999',
    }).setOrigin(0.5).setDepth(2);

    this.lightningGraphics = this.add.graphics().setDepth(1);
    this.lightningZone = this.add.zone(500, 180, 60, 60);
    this.physics.add.existing(this.lightningZone, true);

    this.physics.add.overlap(this.player, this.lightningZone, () => {
      if (!isStatusActive(store.lightningUntil)) {
        store.lightningUntil = Date.now() + 20000;
        this.showEffect(500, 180, 'Lightning Power 20s!');
      }
    });

    const exitZone = this.add.zone(50, 550, 70, 50);
    this.physics.add.existing(exitZone, true);
    this.physics.add.overlap(this.player, exitZone, () => {
      if (this.transitioning) return;
      this.transitioning = true;
      getStore().streetEntryFrom = 'beach';
      this.cleanupScene();
      this.scene.start('StreetScene');
    });

    this.drawZoneMarker(50, 550, 'EXIT', 0xf39c12);
  }

  private drawEnvironment() {
    this.sceneGraphics.clear();

    this.sceneGraphics.fillStyle(0xf5deb3, 1);
    this.sceneGraphics.fillRect(0, 0, WORLD_W, 300);

    this.sceneGraphics.fillStyle(0x3498db, 1);
    this.sceneGraphics.fillRect(0, 352, 800, 248);

    for (let x = 0; x < 800; x += 30) {
      const waveY = 350 + Math.sin(x * 0.05) * 4;
      this.sceneGraphics.fillStyle(0x2980b9, 0.6);
      this.sceneGraphics.fillEllipse(x + 15, waveY, 30, 10);
    }

    this.sceneGraphics.fillStyle(0xf1c40f, 0.15);
    this.sceneGraphics.fillCircle(500, 180, 35);
    this.sceneGraphics.lineStyle(2, 0xf1c40f, 0.5);
    this.sceneGraphics.strokeCircle(500, 180, 35);

    this.add.text(500, 200, 'LIGHTNING', {
      fontSize: '8px', fontFamily: 'monospace', color: '#f1c40f',
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(2);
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

  update(time: number, delta: number) {
    if (this.transitioning) return;
    const store = getStore();
    this.player.update();

    // Octopus (O) is hidden until Astro has super-smell
    const oItem = this.items.find(i => i.letter === 'O');
    if (oItem && !oItem.collected) {
      oItem.isHidden = !store.superSmell;
    }

    for (const item of this.items) {
      item.update();
    }

    this.lightningGraphics.clear();
    if (isStatusActive(store.lightningUntil)) {
      const pulse = 0.3 + Math.sin(Date.now() / 200) * 0.2;
      this.lightningGraphics.fillStyle(0xf1c40f, pulse);
      this.lightningGraphics.fillCircle(500, 180, 35);
    }

    let promptText = '';
    let nearestItem: Item | null = null;
    let nearestDist = Infinity;

    for (const item of this.items) {
      if (item.collected || item.isHidden) continue;
      const dist = Phaser.Math.Distance.Between(this.player.x, this.player.y, item.x, item.y);
      if (dist < this.player.getInteractRadius() && dist < nearestDist) {
        nearestDist = dist;
        nearestItem = item;
      }
    }

    // Hint when near hidden O without super-smell
    if (!store.superSmell) {
      const oItem = this.items.find(i => i.letter === 'O' && !i.collected);
      if (oItem) {
        const oDist = Phaser.Math.Distance.Between(this.player.x, this.player.y, oItem.x, oItem.y);
        if (oDist < 80 && !nearestItem) {
          promptText = 'Something smells here... find Buddy the dog and sniff!';
        }
      }
    }

    if (nearestItem) {
      if (store.mouthFull) {
        promptText = 'Mouth Full! Visit Vet first';
      } else if (isStatusActive(store.invisibleUntil)) {
        promptText = 'Cannot eat while invisible';
      } else if (nearestItem.letter === 'J' && !isStatusActive(store.lightningUntil)) {
        promptText = 'Press E to eat Jellyfish (DANGER!)';
      } else {
        promptText = `Press E to eat ${nearestItem.itemName}`;
      }

      if (this.player.isEPressed() && !store.mouthFull && !isStatusActive(store.invisibleUntil)) {
        this.eatItem(nearestItem);
      }
    }

    this.hud.setPrompt(promptText);

    if (this.player.isSpacePressed()) {
      this.player.bark(this, []);
    }

    if (this.player.isQPressed()) {
      this.tryInkVanish();
    }

    if (this.player.isSniffing) {
      let nearest: Item | null = null;
      let nDist = Infinity;
      for (const item of this.items) {
        if (item.collected || item.isHidden) continue;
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

  private eatItem(item: Item) {
    const store = getStore();

    if (item.letter === 'J') {
      item.collect();

      if (isStatusActive(store.lightningUntil)) {
        this.showEffect(item.x, item.y, 'Laser Vision!');
        const flash = this.add.rectangle(400, 300, 800, 600, 0xf1c40f, 0.3).setDepth(50);
        this.tweens.add({
          targets: flash, alpha: 0, duration: 600,
          onComplete: () => flash.destroy(),
        });
      } else {
        this.triggerVomit(item.x, item.y);
      }
    } else if (item.letter === 'O') {
      item.collect();
      store.hasOctopusPower = true;
      this.showEffect(item.x, item.y, 'O! Octopus! Ink Vanish (Q)');
    } else if (item.letter === 'I') {
      item.collect();
      this.showEffect(item.x, item.y, 'I! Inflatable pool chaos!');
    }
  }

  private triggerVomit(x: number, y: number) {
    const store = getStore();
    const collected = Array.from(store.collectedLetters);

    const toRemove: string[] = [];
    const shuffled = [...collected].sort(() => Math.random() - 0.5);
    for (let i = 0; i < Math.min(2, shuffled.length); i++) {
      if (shuffled[i] !== 'J') {
        toRemove.push(shuffled[i]);
      }
    }

    for (const letter of toRemove) {
      store.collectedLetters.delete(letter);
      store.streetRespawnItems.push(letter);
    }

    const vomitText = toRemove.length > 0
      ? `VOMIT! Lost: ${toRemove.join(', ')}`
      : 'VOMIT! (nothing to lose)';

    this.showEffect(x, y, vomitText);

    const flash = this.add.rectangle(400, 300, 800, 600, 0x9b59b6, 0.3).setDepth(50);
    this.tweens.add({
      targets: flash, alpha: 0, duration: 800,
      onComplete: () => flash.destroy(),
    });
  }

  private tryInkVanish() {
    const store = getStore();
    if (!store.hasOctopusPower) return;
    if (isStatusActive(store.invisibleUntil)) return;
    if (isStatusActive(store.invisibilityCooldownUntil)) {
      this.showEffect(this.player.x, this.player.y, 'Ink on cooldown!');
      return;
    }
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
    for (const item of this.items) item.cleanup();
    this.lightningGraphics.destroy();
  }
}
