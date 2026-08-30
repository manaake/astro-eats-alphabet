import Phaser from 'phaser';
import { HomeScene }   from './scenes/HomeScene';
import { StreetScene } from './scenes/StreetScene';
import { SchoolScene } from './scenes/SchoolScene';
import { VetScene }    from './scenes/VetScene';
import { BeachScene }  from './scenes/BeachScene';
import { HudScene }    from './scenes/HudScene';
import { WinScene }    from './scenes/WinScene';
import { PoundScene }  from './scenes/PoundScene';
import { ShopScene }   from './scenes/ShopScene';
import { MagicScene }  from './scenes/MagicScene';
import { YogaScene }   from './scenes/YogaScene';
import { EasterScene } from './scenes/EasterScene';
import { TrashScene }  from './scenes/TrashScene';
import { GAME_WIDTH, GAME_HEIGHT } from './constants';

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
  // HomeScene is first → auto-started
  scene: [
    HomeScene,
    StreetScene,
    SchoolScene,
    VetScene,
    BeachScene,
    HudScene,
    WinScene,
    PoundScene,
    ShopScene,
    MagicScene,
    YogaScene,
    EasterScene,
    TrashScene,
  ],
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    pixelArt: false,
    antialias: true,
  },
};
