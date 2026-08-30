import Phaser from 'phaser';
import { getStore } from '../store';

export interface ItemConfig {
  letter: string;
  name: string;
  color: number;
  x: number;
  y: number;
  shape: 'circle' | 'rect' | 'triangle';
  isTool?: boolean;
}

export class Item extends Phaser.Physics.Arcade.Sprite {
  letter: string;
  itemName: string;
  color: number;
  shape: 'circle' | 'rect' | 'triangle';
  isTool: boolean;
  isHidden: boolean = false;
  private graphics!: Phaser.GameObjects.Graphics;
  private letterText!: Phaser.GameObjects.Text;
  private nameText!: Phaser.GameObjects.Text;
  collected: boolean = false;
  delivered: boolean = false;

  constructor(scene: Phaser.Scene, config: ItemConfig) {
    super(scene, config.x, config.y, '');
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.letter   = config.letter;
    this.itemName = config.name;
    this.color    = config.color;
    this.shape    = config.shape;
    this.isTool   = config.isTool || false;

    this.setVisible(false);
    this.setSize(28, 28);
    this.setImmovable(true);

    const store = getStore();
    if (store.collectedLetters.has(this.letter) && !this.isTool) {
      this.collected = true;
    }

    this.graphics = scene.add.graphics().setDepth(3);

    this.letterText = scene.add.text(config.x, config.y - 14, config.letter, {
      fontSize: '11px',
      fontFamily: 'monospace',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 2,
    }).setOrigin(0.5).setDepth(4);

    this.nameText = scene.add.text(config.x, config.y + 18, config.name, {
      fontSize: '7px',
      fontFamily: 'monospace',
      color: '#cccccc',
      stroke: '#000000',
      strokeThickness: 1,
    }).setOrigin(0.5).setDepth(4);
  }

  setItemPosition(x: number, y: number): void {
    this.setPosition(x, y);
    this.letterText.setPosition(x, y - 14);
    this.nameText.setPosition(x, y + 18);
  }

  update() {
    if (this.collected) {
      this.graphics.clear();
      this.letterText.setVisible(false);
      this.nameText.setVisible(false);
      return;
    }

    if (this.isHidden) {
      this.graphics.clear();
      const pulse = Math.sin(Date.now() / 500) * 0.05 + 0.07;
      this.graphics.fillStyle(0x9b59b6, pulse);
      this.graphics.fillCircle(this.x, this.y, 16);
      this.graphics.lineStyle(1, 0x9b59b6, pulse * 1.5);
      this.graphics.strokeCircle(this.x, this.y, 18);
      this.letterText.setVisible(false);
      this.nameText.setVisible(false);
      return;
    }

    const bob = Math.sin(Date.now() / 600 + this.x) * 2;

    this.graphics.clear();
    this.drawArt(bob);

    this.letterText.setPosition(this.x, this.y - 14 + bob);
    this.nameText.setPosition(this.x, this.y + 18 + bob);
    this.letterText.setVisible(true);
    this.nameText.setVisible(true);
  }

  // ── 8-bit pixel art per item ───────────────────────────────────────────────
  private drawArt(bob: number) {
    const g  = this.graphics;
    const P  = 3;                   // game-pixels per art-pixel
    const ox = this.x - 4 * P;     // col 0 left edge  (8-col grid → ±12 px)
    const oy = this.y + bob - 4 * P; // row 0 top edge

    // fill a block of (w×h) art-pixels at (col, row)
    const f = (col: number, row: number, w: number, h: number, color: number, a = 1.0) => {
      g.fillStyle(color, a);
      g.fillRect(ox + col * P, oy + row * P, w * P, h * P);
    };

    switch (this.letter) {

      // ── A  Avocado Stone ────────────────────────────────────────────────
      case 'A': {
        f(1,0, 6,1, 0x4E342E);
        f(0,1, 8,5, 0x6D4C41);
        f(1,6, 6,1, 0x4E342E);
        f(2,2, 4,3, 0xA1887F); // inner pit
        f(3,3, 2,1, 0xD7CCC8); // pit highlight
        break;
      }

      // ── B  BBQ Grill ────────────────────────────────────────────────────
      case 'B': {
        f(1,0, 6,2, 0x757575); // dome lid
        f(0,2, 8,1, 0x424242); // grill rim
        for (let i = 1; i < 7; i += 2) f(i,3, 1,2, 0x424242); // bars
        f(0,5, 8,1, 0x616161); // base ring
        f(1,6, 1,2, 0x424242); f(6,6, 1,2, 0x424242); // legs
        f(0,7, 3,1, 0x424242); f(5,7, 3,1, 0x424242); // feet
        break;
      }

      // ── C  Couch ────────────────────────────────────────────────────────
      case 'C': {
        f(0,1, 2,5, 0x8D6E63); // left arm
        f(6,1, 2,5, 0x8D6E63); // right arm
        f(2,0, 4,3, 0xA1887F); // back cushion
        f(2,3, 4,3, 0x8D6E63); // seat
        f(2,6, 1,2, 0x6D4C41); f(5,6, 1,2, 0x6D4C41); // legs
        break;
      }

      // ── D  Dirty Diaper ─────────────────────────────────────────────────
      case 'D': {
        f(0,0, 2,2, 0xDDDDD0); f(6,0, 2,2, 0xDDDDD0); // tabs
        f(1,0, 6,7, 0xF5F5F0); // body
        f(2,2, 4,3, 0xB8A000); // dirty zone
        f(3,3, 2,1, 0xD4B800); // highlight
        break;
      }

      // ── E  Extension Cord ───────────────────────────────────────────────
      case 'E': {
        f(2,0, 4,4, 0xFF8F00); // coiled body
        f(1,1, 6,2, 0xE65100); // cord band
        f(0,2, 2,2, 0xBDBDBD); // left prong housing
        f(3,4, 1,3, 0xBDBDBD); f(4,4, 1,3, 0xBDBDBD); // prongs
        break;
      }

      // ── F  Fish Head ────────────────────────────────────────────────────
      case 'F': {
        f(1,1, 5,5, 0x90A4AE); // head body
        f(6,2, 2,3, 0x78909C); // snout
        f(2,2, 1,1, 0x111111); // eye
        g.fillStyle(0xffffff, 0.8);
        g.fillRect(ox + 2*P, oy + 2*P, 1, 1); // eye shine
        f(5,4, 2,1, 0x546E7A); // mouth
        f(4,2, 1,1, 0x78909C); // scale
        f(4,3, 1,1, 0x78909C);
        break;
      }

      // ── G  Glue Stick ───────────────────────────────────────────────────
      case 'G': {
        f(2,0, 4,2, 0x1565C0); // blue cap
        f(2,2, 4,5, 0xF5F5F5); // white body
        f(2,3, 4,1, 0x42A5F5); // label band
        f(1,1, 1,6, 0xBBBBBB, 0.4); // left shadow
        f(6,2, 1,5, 0xDDDDDD, 0.5); // right highlight
        break;
      }

      // ── H  Half-eaten Hotdog ────────────────────────────────────────────
      case 'H': {
        f(0,0, 7,2, 0xE8B84B); // top bun
        f(0,2, 6,2, 0xC62828); // sausage (bite from right)
        f(1,3, 5,1, 0xFDD835); // mustard
        f(0,4, 7,2, 0xE8B84B); // bottom bun
        f(5,0, 3,6, 0x0a0a1a, 0.7); // bite missing (dark gap)
        break;
      }

      // ── I  Inflatable Pool ──────────────────────────────────────────────
      case 'I': {
        f(0,2, 8,4, 0x1E88E5); // outer ring
        f(2,3, 4,2, 0x0D47A1); // inner water (dark)
        f(1,2, 1,1, 0x64B5F6, 0.7); // shine
        f(0,3, 1,2, 0xBBDEFB, 0.5);
        break;
      }

      // ── J  Jellyfish ────────────────────────────────────────────────────
      case 'J': {
        f(2,0, 4,1, 0x9C27B0); // bell top
        f(1,1, 6,3, 0xCE93D8); // bell body
        f(0,4, 8,1, 0x9C27B0); // bell rim
        for (let i = 0; i < 4; i++) { // tentacles
          f(i*2, 5, 1, 2, 0xBA68C8);
          f(i*2+1, 6, 1, 1, 0x9C27B0);
        }
        break;
      }

      // ── K  Ketchup Bottle ───────────────────────────────────────────────
      case 'K': {
        f(3,0, 2,1, 0xB71C1C); // cap
        f(3,1, 2,2, 0xE53935); // neck
        f(1,3, 6,4, 0xE53935); // body
        f(2,4, 4,1, 0xFFFFFF); // label
        f(0,6, 8,1, 0xB71C1C); // base
        break;
      }

      // ── L  Litter Box ───────────────────────────────────────────────────
      case 'L': {
        f(0,0, 8,1, 0xA1887F); // rim
        f(0,1, 8,6, 0xD7CCC8); // box interior
        f(0,7, 8,1, 0xA1887F); // base
        // litter clumps
        f(1,3, 2,1, 0xBCAAA4); f(4,2, 2,1, 0xBCAAA4);
        f(2,5, 1,1, 0x8D6E63); f(5,4, 1,1, 0xA1887F);
        f(6,3, 1,1, 0x8D6E63);
        break;
      }

      // ── M  Mouldy Meat Pie ──────────────────────────────────────────────
      case 'M': {
        f(1,0, 6,1, 0x8D6E63); // crust top
        f(0,1, 8,5, 0xA1887F); // pie body
        f(1,6, 6,1, 0x8D6E63); // crust bottom
        f(2,2, 4,3, 0xBCAAA4); // filling lighter centre
        // mould spots
        f(2,2, 1,1, 0x558B2F); f(5,3, 1,1, 0x558B2F);
        f(3,5, 1,1, 0x7CB342); f(6,2, 1,1, 0x558B2F);
        break;
      }

      // ── N  Nasty Nappy Bin ──────────────────────────────────────────────
      case 'N': {
        f(1,0, 6,1, 0x78909C); // lid
        f(2,0, 4,1, 0x546E7A); // lid centre
        f(1,1, 6,6, 0x90A4AE); // body
        // biohazard-ish X marks
        f(2,2, 1,1, 0x37474F); f(4,2, 1,1, 0x37474F);
        f(3,3, 1,1, 0x37474F);
        f(2,4, 1,1, 0x37474F); f(4,4, 1,1, 0x37474F);
        break;
      }

      // ── O  Octopus ──────────────────────────────────────────────────────
      case 'O': {
        f(2,0, 4,1, 0xE91E63); // head top
        f(1,1, 6,3, 0xE91E63); // head
        f(2,1, 1,1, 0xFFFFFF); f(5,1, 1,1, 0xFFFFFF); // eyes
        f(2,2, 1,1, 0x880E4F); f(5,2, 1,1, 0x880E4F); // pupils
        // tentacles
        for (let i = 0; i < 8; i++) {
          f(i, 4, 1, 3, i % 2 === 0 ? 0xF06292 : 0xE91E63);
        }
        break;
      }

      // ── P  Pencil Case ──────────────────────────────────────────────────
      case 'P': {
        f(0,1, 8,5, 0x1565C0); // body
        f(0,3, 8,1, 0xBDBDBD); // zipper track
        f(3,2, 2,2, 0xFFD700); // zipper pull
        f(0,1, 1,5, 0x0D47A1); f(7,1, 1,5, 0x0D47A1); // sides
        break;
      }

      // ── Q  Questionable Quiche ──────────────────────────────────────────
      case 'Q': {
        f(1,0, 6,1, 0xD4A04A); // crust
        f(0,1, 8,5, 0xD4A04A);
        f(1,6, 6,1, 0xD4A04A);
        f(2,2, 4,3, 0xFFF176); // egg filling
        // question mark
        f(3,2, 2,1, 0xAA8800);
        f(4,3, 1,1, 0xAA8800);
        f(3,4, 1,1, 0xAA8800);
        f(3,5, 1,1, 0xAA8800); // dot
        break;
      }

      // ── R  Rat Poison ───────────────────────────────────────────────────
      case 'R': {
        f(3,0, 2,1, 0x4A148C); // cap
        f(2,1, 4,1, 0x6A1B9A); // neck
        f(1,2, 6,5, 0x8E24AA); // body
        // skull
        f(3,2, 2,2, 0xF5F5F5);
        f(2,3, 1,1, 0xF5F5F5); f(5,3, 1,1, 0xF5F5F5);
        f(3,3, 1,1, 0x8E24AA); f(4,3, 1,1, 0x8E24AA); // eye sockets
        f(2,4, 1,1, 0xF5F5F5); f(4,4, 1,1, 0xF5F5F5); // teeth hint
        f(1,5, 6,1, 0xFFFFFF, 0.6); // label stripe
        break;
      }

      // ── S  Squeaky Toy ──────────────────────────────────────────────────
      case 'S': {
        f(1,1, 6,6, 0xFFD600); // main ball
        f(0,2, 8,4, 0xFFD600);
        // star points
        f(3,0, 2,1, 0xFFFF00); f(3,7, 2,1, 0xFFFF00);
        f(0,3, 1,2, 0xFFFF00); f(7,3, 1,2, 0xFFFF00);
        f(3,3, 2,2, 0xFFC107); // centre squeak hole
        f(4,4, 1,1, 0xFF8F00); // dot
        break;
      }

      // ── T  Traffic Cone ─────────────────────────────────────────────────
      case 'T': {
        f(3,0, 2,1, 0xFF6600); // tip
        f(2,1, 4,1, 0xFF6600);
        f(2,2, 4,1, 0xFFFFFF); // stripe 1
        f(1,3, 6,1, 0xFF6600);
        f(1,4, 6,1, 0xFFFFFF); // stripe 2
        f(0,5, 8,1, 0xFF6600);
        f(0,6, 8,2, 0xFF8C00); // base
        break;
      }

      // ── U  Used Tissue ──────────────────────────────────────────────────
      case 'U': {
        f(0,1, 8,6, 0xF5F5F5); // body
        // crumple lines
        f(1,1, 1,6, 0xCCCCCC);
        f(3,2, 1,5, 0xCCCCCC);
        f(5,1, 1,5, 0xCCCCCC);
        f(7,3, 1,3, 0xCCCCCC);
        f(2,6, 4,1, 0xBBBBBB);
        break;
      }

      // ── V  Vet Badge ────────────────────────────────────────────────────
      case 'V': {
        f(3,0, 2,8, 0xE53935); // vertical bar
        f(0,3, 8,2, 0xE53935); // horizontal bar
        f(0,0, 2,2, 0xFFFFFF, 0.2); // corner decorations
        f(6,0, 2,2, 0xFFFFFF, 0.2);
        f(0,6, 2,2, 0xFFFFFF, 0.2);
        f(6,6, 2,2, 0xFFFFFF, 0.2);
        break;
      }

      // ── W  Wallet ───────────────────────────────────────────────────────
      case 'W': {
        f(0,1, 8,6, 0x8B6914); // wallet body
        f(0,1, 8,1, 0x6D4C00); // top edge
        f(0,6, 8,1, 0x6D4C00); // bottom edge
        f(6,2, 2,4, 0x7A5C10); // clasp area
        f(6,3, 2,2, 0xFFD700); // gold clasp
        // Card slots
        f(1,2, 4,1, 0x7A5C10);
        f(1,4, 4,1, 0x7A5C10);
        // Bone symbol (currency)
        g.fillStyle(0xFFFFFF, 0.8);
        g.fillCircle(ox + 2*P, oy + 3*P, P*0.8);
        g.fillCircle(ox + 4*P, oy + 3*P, P*0.8);
        g.fillRect(ox + 2*P, oy + 2*P + 2, 2*P, P);
        break;
      }

      // ── X  Xylophone ────────────────────────────────────────────────────
      case 'X': {
        const barColors = [0xE53935, 0xFF8C00, 0xFFD600, 0x43A047, 0x1E88E5, 0x8E24AA, 0xE91E63];
        for (let i = 0; i < 7; i++) {
          const h = 7 - i;
          f(i, 8 - h, 1, h, barColors[i]);
        }
        // mallet bars
        f(1,0, 1,1, 0xD4A04A); f(5,0, 1,1, 0xD4A04A);
        break;
      }

      // ── Y  Yoghurt Lid ──────────────────────────────────────────────────
      case 'Y': {
        f(1,0, 6,1, 0xCFD8DC); // foil
        f(0,1, 8,5, 0xCFD8DC);
        f(1,6, 6,1, 0xCFD8DC);
        f(1,1, 3,2, 0xFFFFFF, 0.7); // shine
        f(6,2, 2,2, 0xB0BEC5); // pull tab
        break;
      }

      // ── Z  Zombie Possum ────────────────────────────────────────────────
      case 'Z': {
        f(1,1, 6,5, 0x9E9E9E); // body
        f(0,2, 8,3, 0x9E9E9E);
        // X eyes
        f(2,2, 1,1, 0x212121); f(3,1, 1,1, 0x212121);
        f(5,2, 1,1, 0x212121); f(6,1, 1,1, 0x212121);
        f(2,4, 4,1, 0x212121); // grin
        f(3,4, 1,1, 0xFFFFFF); f(5,4, 1,1, 0xFFFFFF); // teeth
        f(6,3, 2,1, 0xBDBDBD); // tail stump
        break;
      }

      // ── RULER tool ──────────────────────────────────────────────────────
      case 'RULER': {
        f(0,2, 8,4, 0xF5DEB3); // ruler body
        f(0,2, 8,1, 0xDDCCAA); // top edge
        for (let i = 1; i < 8; i += 2) f(i,3, 1,1, 0x8B4513); // tick marks
        f(7,2, 1,4, 0xDDCCAA); // right edge
        break;
      }

      // ── Fallback ────────────────────────────────────────────────────────
      default: {
        g.fillStyle(this.color, 0.9);
        g.fillRoundedRect(this.x - 12, this.y - 12 + (this.y - (this.y + 4 * P - 4 * P)), 24, 24, 3);
      }
    }
  }

  collect(): void {
    this.collected = true;
    const store = getStore();
    if (!this.isTool) {
      store.collectedLetters.add(this.letter);
      const ASTRO = ['A', 'S', 'T', 'R', 'O'];
      if (store.astroSeqNext < ASTRO.length && this.letter === ASTRO[store.astroSeqNext]) {
        store.astroSeqNext++;
      }
      // Track Y→O→G→A sequence for the secret yoga level
      const YOGA = ['Y', 'O', 'G', 'A'];
      if (store.yogaSeqNext < YOGA.length && this.letter === YOGA[store.yogaSeqNext]) {
        store.yogaSeqNext++;
      }
      // Track T→R→A→S→H sequence for the secret trash level
      const TRASH = ['T', 'R', 'A', 'S', 'H'];
      if (store.trashSeqNext < TRASH.length && this.letter === TRASH[store.trashSeqNext]) {
        store.trashSeqNext++;
      }
    }
  }

  uncollect(): void {
    this.collected = false;
    this.delivered = false;
  }

  cleanup(): void {
    this.graphics.destroy();
    this.letterText.destroy();
    this.nameText.destroy();
  }
}
