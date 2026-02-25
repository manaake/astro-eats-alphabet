import Phaser from 'phaser';
import { StreetScene } from './scenes/StreetScene';
import { SchoolScene } from './scenes/SchoolScene';
import { VetScene } from './scenes/VetScene';
import { BeachScene } from './scenes/BeachScene';
import { HudScene } from './scenes/HudScene';

export const GAME_WIDTH = 800;
export const GAME_HEIGHT = 600;

export const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  parent: 'game-container',
  backgroundColor: '#1a1a2e',
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { x: 0, y: 0 },
      debug: false,
    },
  },
  scene: [StreetScene, SchoolScene, VetScene, BeachScene, HudScene],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    pixelArt: false,
    antialias: true,
  },
};
