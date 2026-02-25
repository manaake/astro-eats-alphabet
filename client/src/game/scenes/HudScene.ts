import Phaser from 'phaser';
import { getStore, isStatusActive, statusTimeLeft } from '../store';

export class HudScene extends Phaser.Scene {
  private collectedPanel!: Phaser.GameObjects.Text;
  private statusPanel!: Phaser.GameObjects.Text;
  private promptText!: Phaser.GameObjects.Text;
  private sceneLabel!: Phaser.GameObjects.Text;
  private sniffOverlay!: Phaser.GameObjects.Rectangle;
  private sniffArrow!: Phaser.GameObjects.Graphics;

  constructor() {
    super({ key: 'HudScene' });
  }

  create() {
    const bg = this.add.rectangle(0, 0, 800, 52, 0x0a0a1a, 0.85).setOrigin(0).setDepth(100);

    this.collectedPanel = this.add.text(8, 6, '', {
      fontSize: '11px',
      fontFamily: 'monospace',
      color: '#ffd700',
      stroke: '#000000',
      strokeThickness: 1,
      wordWrap: { width: 500 },
    }).setDepth(101);

    this.statusPanel = this.add.text(8, 28, '', {
      fontSize: '10px',
      fontFamily: 'monospace',
      color: '#88ccff',
      stroke: '#000000',
      strokeThickness: 1,
    }).setDepth(101);

    this.promptText = this.add.text(400, 570, '', {
      fontSize: '14px',
      fontFamily: 'monospace',
      color: '#ffffff',
      backgroundColor: '#000000aa',
      padding: { x: 12, y: 6 },
      stroke: '#000000',
      strokeThickness: 1,
    }).setOrigin(0.5).setDepth(101);

    this.sceneLabel = this.add.text(780, 6, '', {
      fontSize: '11px',
      fontFamily: 'monospace',
      color: '#aaaaaa',
      stroke: '#000000',
      strokeThickness: 1,
    }).setOrigin(1, 0).setDepth(101);

    this.sniffOverlay = this.add.rectangle(400, 300, 800, 600, 0x000000, 0).setDepth(99);
    this.sniffArrow = this.add.graphics().setDepth(102);
  }

  setPrompt(text: string) {
    if (this.promptText) this.promptText.setText(text);
  }

  setSceneLabel(text: string) {
    if (this.sceneLabel) this.sceneLabel.setText(text);
  }

  setSniffMode(active: boolean, arrowAngle?: number, distracted?: boolean) {
    if (!this.sniffOverlay || !this.sniffArrow) return;
    this.sniffOverlay.setAlpha(active ? 0.3 : 0);
    this.sniffArrow.clear();

    if (active) {
      const cx = 400;
      const cy = 300;

      if (distracted) {
        this.sniffArrow.lineStyle(3, 0xff0000, 0.8);
        const randAngle = arrowAngle || 0;
        const ax = cx + Math.cos(randAngle) * 40;
        const ay = cy + Math.sin(randAngle) * 40;
        this.sniffArrow.beginPath();
        this.sniffArrow.moveTo(cx, cy);
        this.sniffArrow.lineTo(ax, ay);
        this.sniffArrow.strokePath();

        this.sniffArrow.fillStyle(0xff0000, 0.8);
        this.sniffArrow.fillTriangle(
          ax + Math.cos(randAngle) * 8,
          ay + Math.sin(randAngle) * 8,
          ax + Math.cos(randAngle + 2.5) * 8,
          ay + Math.sin(randAngle + 2.5) * 8,
          ax + Math.cos(randAngle - 2.5) * 8,
          ay + Math.sin(randAngle - 2.5) * 8,
        );
      } else if (arrowAngle !== undefined) {
        this.sniffArrow.lineStyle(3, 0x00ff88, 0.9);
        const ax = cx + Math.cos(arrowAngle) * 40;
        const ay = cy + Math.sin(arrowAngle) * 40;
        this.sniffArrow.beginPath();
        this.sniffArrow.moveTo(cx, cy);
        this.sniffArrow.lineTo(ax, ay);
        this.sniffArrow.strokePath();

        this.sniffArrow.fillStyle(0x00ff88, 0.9);
        this.sniffArrow.fillTriangle(
          ax + Math.cos(arrowAngle) * 8,
          ay + Math.sin(arrowAngle) * 8,
          ax + Math.cos(arrowAngle + 2.5) * 8,
          ay + Math.sin(arrowAngle + 2.5) * 8,
          ax + Math.cos(arrowAngle - 2.5) * 8,
          ay + Math.sin(arrowAngle - 2.5) * 8,
        );
      }
    }
  }

  update() {
    if (!this.collectedPanel || !this.statusPanel) return;
    const store = getStore();

    const letters = Array.from(store.collectedLetters).sort();
    this.collectedPanel.setText(`Letters: ${letters.length > 0 ? letters.join(' ') : '(none)'}`);

    const statuses: string[] = [];

    if (isStatusActive(store.stickyPawsUntil)) {
      statuses.push(`StickyPaws:${statusTimeLeft(store.stickyPawsUntil)}s`);
    }
    if (isStatusActive(store.ratKingUntil)) {
      statuses.push(`RatKing:${statusTimeLeft(store.ratKingUntil)}s`);
    }
    if (isStatusActive(store.squeakBarkUntil)) {
      statuses.push(`SqueakBark:${statusTimeLeft(store.squeakBarkUntil)}s`);
    }
    if (store.mouthFull) {
      statuses.push('MOUTH FULL!');
    }
    if (isStatusActive(store.lightningUntil)) {
      statuses.push(`Lightning:${statusTimeLeft(store.lightningUntil)}s`);
    }
    if (isStatusActive(store.invisibleUntil)) {
      statuses.push(`Invisible:${statusTimeLeft(store.invisibleUntil)}s`);
    } else if (isStatusActive(store.invisibilityCooldownUntil) && store.hasOctopusPower) {
      statuses.push(`InkCD:${statusTimeLeft(store.invisibilityCooldownUntil)}s`);
    } else if (store.hasOctopusPower) {
      statuses.push('Ink:READY(Q)');
    }
    if (isStatusActive(store.extendedReachUntil)) {
      statuses.push(`ExtReach:${statusTimeLeft(store.extendedReachUntil)}s`);
    }

    this.statusPanel.setText(statuses.length > 0 ? statuses.join(' | ') : '');
  }
}
