import Phaser from 'phaser';
import { gameConfig } from './game/config';
import { setupTouchControls } from './touchControls';

const container = document.getElementById('root')!;
container.innerHTML = `
  <div style="
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    background: #0a0a1a;
    font-family: monospace;
    color: #ffffff;
    margin: 0;
    padding: 20px;
    box-sizing: border-box;
  ">
    <h1 style="
      font-size: 28px;
      margin-bottom: 4px;
      color: #f5a623;
      text-shadow: 0 0 20px rgba(245, 166, 35, 0.4);
      letter-spacing: 2px;
    ">ASTRO EATS THE ALPHABET</h1>
    <p style="
      font-size: 12px;
      color: #888;
      margin-bottom: 16px;
      letter-spacing: 1px;
    ">A dog on a mission to eat every letter</p>
    <div id="game-container" style="
      border: 2px solid #333;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 0 30px rgba(245, 166, 35, 0.15);
    "></div>
    <div style="
      display: flex;
      gap: 24px;
      margin-top: 12px;
      font-size: 11px;
      color: #666;
    ">
      <span><b style="color:#f5a623">WASD</b> Move</span>
      <span><b style="color:#f5a623">E</b> Eat/Interact</span>
      <span><b style="color:#f5a623">SPACE</b> Bark</span>
      <span><b style="color:#f5a623">SHIFT</b> Sniff</span>
      <span><b style="color:#f5a623">Q</b> Ink Vanish</span>
    </div>
  </div>
`;

new Phaser.Game(gameConfig);

// On touch devices, add an on-screen control pad (no-op on desktop).
setupTouchControls();
