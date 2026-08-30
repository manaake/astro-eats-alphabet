import Phaser from 'phaser';
import { getStore, isStatusActive, statusTimeLeft } from '../store';

const TOTAL_LETTERS = 26;
const ASTRO_SEQ  = ['A', 'S', 'T', 'R', 'O'];
const YOGA_SEQ   = ['Y', 'O', 'G', 'A'];
const TRASH_SEQ  = ['T', 'R', 'A', 'S', 'H'];

export class HudScene extends Phaser.Scene {
  private collectedPanel!: Phaser.GameObjects.Text;
  private statusPanel!:    Phaser.GameObjects.Text;
  private promptText!:     Phaser.GameObjects.Text;
  private sceneLabel!:     Phaser.GameObjects.Text;
  private bonesText!:      Phaser.GameObjects.Text;
  private abilityBar!:     Phaser.GameObjects.Text;
  private sniffOverlay!:   Phaser.GameObjects.Rectangle;
  private sniffArrow!:     Phaser.GameObjects.Graphics;
  private winTriggered:    boolean = false;
  private magicTriggered:  boolean = false;
  private yogaTriggered:   boolean = false;
  private trashTriggered:  boolean = false;

  constructor() {
    super({ key: 'HudScene' });
  }

  create() {
    this.winTriggered   = false;
    this.magicTriggered = false;
    this.yogaTriggered  = false;
    this.trashTriggered = false;

    this.add.rectangle(0, 0, 800, 52, 0x0a0a1a, 0.88).setOrigin(0).setDepth(100);

    this.collectedPanel = this.add.text(8, 6, '', {
      fontSize: '11px', fontFamily: 'monospace',
      color: '#ffd700', stroke: '#000000', strokeThickness: 1,
      wordWrap: { width: 500 },
    }).setDepth(101);

    this.statusPanel = this.add.text(8, 28, '', {
      fontSize: '10px', fontFamily: 'monospace',
      color: '#88ccff', stroke: '#000000', strokeThickness: 1,
    }).setDepth(101);

    this.promptText = this.add.text(400, 570, '', {
      fontSize: '14px', fontFamily: 'monospace', color: '#ffffff',
      backgroundColor: '#000000aa', padding: { x: 12, y: 6 },
      stroke: '#000000', strokeThickness: 1,
    }).setOrigin(0.5).setDepth(101);

    this.sceneLabel = this.add.text(792, 6, '', {
      fontSize: '11px', fontFamily: 'monospace',
      color: '#aaaaaa', stroke: '#000000', strokeThickness: 1,
    }).setOrigin(1, 0).setDepth(101);

    this.bonesText = this.add.text(792, 20, '', {
      fontSize: '11px', fontFamily: 'monospace', fontStyle: 'bold',
      color: '#FFD700', stroke: '#000000', strokeThickness: 1,
    }).setOrigin(1, 0).setDepth(101);

    this.abilityBar = this.add.text(8, 547, '', {
      fontSize: '12px', fontFamily: 'monospace',
      color: '#ffffff', backgroundColor: '#00000099',
      padding: { x: 8, y: 4 },
    }).setDepth(101).setVisible(false);

    this.sniffOverlay = this.add.rectangle(400, 300, 800, 600, 0x000000, 0).setDepth(99);
    this.sniffArrow   = this.add.graphics().setDepth(102);
  }

  setPrompt(text: string) {
    if (this.promptText) this.promptText.setText(text);
  }

  setSceneLabel(text: string) {
    if (this.sceneLabel) this.sceneLabel.setText(text);
  }

  setAbilityBar(selected: number, hasInk: boolean, hasDog: boolean, hasFart: boolean) {
    if (!this.abilityBar) return;
    const any = hasInk || hasDog || hasFart;
    if (!any) { this.abilityBar.setVisible(false); return; }
    this.abilityBar.setVisible(true);

    const slot = (n: number, label: string, has: boolean) => {
      const tag = has ? label : '???';
      return n === selected ? `►${n}:${tag}◄` : ` ${n}:${tag} `;
    };
    this.abilityBar.setText(
      `Q→ ${slot(1, 'INK', hasInk)}  ${slot(2, 'DOG', hasDog)}  ${slot(3, 'FART', hasFart)}`
    );
  }

  setSniffMode(active: boolean, arrowAngle?: number, distracted?: boolean) {
    if (!this.sniffOverlay || !this.sniffArrow) return;
    this.sniffOverlay.setAlpha(active ? 0.3 : 0);
    this.sniffArrow.clear();

    if (active) {
      const cx = 400, cy = 300;
      const color = distracted ? 0xff0000 : 0x00ff88;
      const angle = arrowAngle ?? 0;

      if (arrowAngle !== undefined) {
        this.sniffArrow.lineStyle(3, color, 0.9);
        const ax = cx + Math.cos(angle) * 40;
        const ay = cy + Math.sin(angle) * 40;
        this.sniffArrow.beginPath();
        this.sniffArrow.moveTo(cx, cy);
        this.sniffArrow.lineTo(ax, ay);
        this.sniffArrow.strokePath();
        this.sniffArrow.fillStyle(color, 0.9);
        this.sniffArrow.fillTriangle(
          ax + Math.cos(angle) * 8,  ay + Math.sin(angle) * 8,
          ax + Math.cos(angle + 2.5) * 8, ay + Math.sin(angle + 2.5) * 8,
          ax + Math.cos(angle - 2.5) * 8, ay + Math.sin(angle - 2.5) * 8,
        );
      }
    }
  }

  update() {
    if (!this.collectedPanel || !this.statusPanel) return;
    const store = getStore();
    const now = Date.now();

    // ── Letters collected ──────────────────────────────────────────────────
    const letters = Array.from(store.collectedLetters).sort();
    this.collectedPanel.setText(`Letters: ${letters.length > 0 ? letters.join(' ') : '(none)'}`);

    // ── Bones ──────────────────────────────────────────────────────────────
    this.bonesText.setText(`Bones:${store.bones}`);

    // ── Status effects ─────────────────────────────────────────────────────
    const statuses: string[] = [];

    if (isStatusActive(store.stickyPawsUntil))   statuses.push(`StickyPaws:${statusTimeLeft(store.stickyPawsUntil)}s`);
    if (isStatusActive(store.ratKingUntil))        statuses.push(`RatKing:${statusTimeLeft(store.ratKingUntil)}s`);
    if (isStatusActive(store.squeakBarkUntil))     statuses.push(`SqueakBark:${statusTimeLeft(store.squeakBarkUntil)}s`);
    if (store.mouthFull)                           statuses.push('MOUTH FULL!');
    if (isStatusActive(store.lightningUntil))      statuses.push(`Lightning:${statusTimeLeft(store.lightningUntil)}s`);
    if (isStatusActive(store.invisibleUntil))      statuses.push(`Invisible:${statusTimeLeft(store.invisibleUntil)}s`);
    else if (isStatusActive(store.invisibilityCooldownUntil) && store.hasOctopusPower)
      statuses.push(`InkCD:${statusTimeLeft(store.invisibilityCooldownUntil)}s`);
    else if (store.hasOctopusPower)                statuses.push('Ink:READY(Q)');
    if (isStatusActive(store.extendedReachUntil))  statuses.push(`ExtReach:${statusTimeLeft(store.extendedReachUntil)}s`);
    if (isStatusActive(store.stinkUntil))          statuses.push(`Stink:${statusTimeLeft(store.stinkUntil)}s`);
    if (isStatusActive(store.speedBoostUntil))     statuses.push(`Speed:${statusTimeLeft(store.speedBoostUntil)}s`);
    if (store.superSmell)                          statuses.push('SuperSmell');
    if (isStatusActive(store.downwardDogUntil))    statuses.push(`DownDog:${statusTimeLeft(store.downwardDogUntil)}s`);
    else if (isStatusActive(store.downwardDogCooldownUntil) && store.hasDownwardDogPower)
      statuses.push(`DogCD:${statusTimeLeft(store.downwardDogCooldownUntil)}s`);
    else if (store.hasDownwardDogPower)            statuses.push('DownDog:READY(Q)');
    if (store.sparklyPoo)                          statuses.push('SparklyPoo');
    if (isStatusActive(store.zombieUntil))         statuses.push(`ZOMBIE:${statusTimeLeft(store.zombieUntil)}s`);
    if (store.jEatenAt > 0) {
      const elapsed = now - store.jEatenAt;
      if (elapsed < 10000) {
        statuses.push(`VET NOW!${Math.ceil((10000 - elapsed) / 1000)}s!`);
      } else {
        statuses.push('VOMITING!');
      }
    }
    if (isStatusActive(store.megaStenchUntil))     statuses.push(`MegaFart:${statusTimeLeft(store.megaStenchUntil)}s`);
    else if (isStatusActive(store.megaStenchCooldownUntil) && store.hasMegaStench)
      statuses.push(`FartCD:${statusTimeLeft(store.megaStenchCooldownUntil)}s`);
    else if (store.hasMegaStench)                  statuses.push('MegaFart:READY(Q)');

    // Poo mechanic status
    const isPooing = store.pooEndAt > 0 && now < store.pooEndAt;
    if (isPooing) {
      statuses.push(`POOING!(${Math.ceil((store.pooEndAt - now) / 1000)}s)`);
    } else if (store.pooAt > now && store.pooAt - now < 12000) {
      const flash = Math.sin(now / 200) > 0;
      if (flash) statuses.push('POO SOON!');
    }

    // ASTRO sequence indicator
    if (store.astroSeqNext > 0 && store.astroSeqNext < ASTRO_SEQ.length) {
      const done = ASTRO_SEQ.slice(0, store.astroSeqNext).join('');
      const next = ASTRO_SEQ[store.astroSeqNext];
      statuses.push(`ASTRO:${done}>>${next}`);
    }
    // YOGA sequence indicator
    if (store.yogaSeqNext > 0 && store.yogaSeqNext < YOGA_SEQ.length) {
      const done = YOGA_SEQ.slice(0, store.yogaSeqNext).join('');
      const next = YOGA_SEQ[store.yogaSeqNext];
      statuses.push(`YOGA:${done}>>${next}`);
    }
    // TRASH sequence indicator
    if (store.trashSeqNext > 0 && store.trashSeqNext < TRASH_SEQ.length) {
      const done = TRASH_SEQ.slice(0, store.trashSeqNext).join('');
      const next = TRASH_SEQ[store.trashSeqNext];
      statuses.push(`TRASH:${done}>>${next}`);
    }

    this.statusPanel.setText(statuses.length > 0 ? statuses.join(' | ') : '');

    // ── Win condition ──────────────────────────────────────────────────────
    if (!this.winTriggered && store.collectedLetters.size >= TOTAL_LETTERS) {
      this.winTriggered = true;
      this.triggerWin();
      return;
    }

    // ── Secret magic level ─────────────────────────────────────────────────
    if (!this.magicTriggered && store.astroSeqNext >= ASTRO_SEQ.length) {
      this.magicTriggered = true;
      this.triggerMagicLevel();
      return;
    }

    // ── Secret yoga level ──────────────────────────────────────────────────
    if (!this.yogaTriggered && store.yogaSeqNext >= YOGA_SEQ.length) {
      this.yogaTriggered = true;
      this.triggerYogaLevel();
      return;
    }

    // ── Secret trash level ─────────────────────────────────────────────────
    if (!this.trashTriggered && store.trashSeqNext >= TRASH_SEQ.length) {
      this.trashTriggered = true;
      this.triggerTrashLevel();
    }
  }

  private triggerWin() {
    (['StreetScene', 'SchoolScene', 'VetScene', 'BeachScene',
      'HomeScene', 'ShopScene'] as const).forEach(key => {
      if (this.scene.isActive(key)) this.scene.stop(key);
    });
    this.scene.start('WinScene');
  }

  private triggerMagicLevel() {
    getStore().astroSeqNext = 0;
    (['StreetScene', 'SchoolScene', 'VetScene', 'BeachScene',
      'HomeScene', 'ShopScene'] as const).forEach(key => {
      if (this.scene.isActive(key)) this.scene.stop(key);
    });
    this.scene.start('MagicScene');
  }

  private triggerYogaLevel() {
    getStore().yogaSeqNext = 0;
    (['StreetScene', 'SchoolScene', 'VetScene', 'BeachScene',
      'HomeScene', 'ShopScene'] as const).forEach(key => {
      if (this.scene.isActive(key)) this.scene.stop(key);
    });
    this.scene.start('YogaScene');
  }

  private triggerTrashLevel() {
    getStore().trashSeqNext = 0;
    (['StreetScene', 'SchoolScene', 'VetScene', 'BeachScene',
      'HomeScene', 'ShopScene'] as const).forEach(key => {
      if (this.scene.isActive(key)) this.scene.stop(key);
    });
    this.scene.start('TrashScene');
  }
}
