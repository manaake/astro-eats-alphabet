# Astro Eats the Alphabet

## Overview
A 2D top-down Phaser 3 web game where you play as Astro the dog, eating letters of the alphabet across 4 scenes.

## Architecture
- **Framework**: Phaser 3 with Vite bundling
- **No backend needed**: Pure client-side game, but Express server serves the Vite build
- **State**: In-memory global store (`client/src/game/store.ts`)

## Project Structure
```
client/src/
  main.tsx          - Entry point, creates Phaser game
  game/
    config.ts       - Phaser game configuration
    store.ts        - Global persistent state
    entities/
      Player.ts     - Player character with controls
      NPC.ts        - NPC with wander/patrol/stun/vision
      Item.ts       - Collectible items/letters
      Rat.ts        - Rat minions for Rat King mode
    scenes/
      StreetScene.ts  - Main hub with items A,B,D,G,R,S
      SchoolScene.ts  - Stealth scene with P, Ruler
      VetScene.ts     - Vet with V, mouth full extraction
      BeachScene.ts   - Beach with J, O, lightning
      HudScene.ts     - Overlay HUD for letters/statuses
```

## Key Files
- `client/index.html` - Game HTML shell
- `client/src/main.tsx` - Phaser bootstrap (not React)
- `client/src/game/store.ts` - All game state
- `server/routes.ts` - No game routes needed
- `vite.config.ts` - DO NOT MODIFY

## Running
- Workflow: `npm run dev` starts Express + Vite
- Game renders in browser via Phaser canvas

## Dependencies
- phaser (game framework)
- All other deps from template (Express, Vite, etc.)
