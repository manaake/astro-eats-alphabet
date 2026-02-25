# Astro Eats the Alphabet

A 2D top-down web game built with Phaser 3 where you play as Astro, a dog on a mission to eat every letter of the alphabet across multiple scenes.

## Controls

| Key | Action |
|-----|--------|
| WASD / Arrow Keys | Move Astro |
| E | Eat/Interact (contextual) |
| SPACE | Bark (pushes NPCs, squeaks if Squeak Bark active) |
| SHIFT (hold) | Sniff Mode (shows arrow to nearest item) |
| Q | Ink Vanish (requires Octopus collected) |

## How to Run

```bash
npm install
npm run dev
```

Open the Replit web preview to play.

## Scenes

### Street (Main Hub)
- Collect: A (Avocado), B (BBQ - 3 bites), D (Dirty Diaper), G (Glue Stick), R (Rat Poison), S (Squeaky Toy)
- NPCs: Cats (distract sniff), Kids (cosmetic suspicion)
- Cars cross the road - getting hit sends you to the Vet
- Entrances to School, Beach, and Vet

### School
- Collect: P (Pencil Case), Ruler (tool - Extended Reach 15s)
- Stealth: Teacher and Janitor patrol with vision cones
- Getting caught sends you back to Street
- Sticky Paws (G) lets you pass through low obstacles

### Vet
- Collect: V (Vet Badge)
- Arriving with Mouth Full triggers automatic extraction
- Car hits also send you here

### Beach
- Collect: J (Jellyfish - vomit hazard!), O (Octopus - unlocks Ink Vanish)
- Lightning Spot: Grants Lightning Power 20s (makes J safe)
- Vomit removes 2 random collected letters and respawns them in Street

## Systems Implemented

- **Global Store**: Persistent state across scene transitions
- **HUD**: Collected letters, active status timers, interaction prompts
- **Sniff Mode**: Directional arrow to nearest item, cat distraction
- **BBQ Multi-bite**: 3 bites required to collect B
- **Sticky Paws (G)**: Pass through low obstacles for 12s
- **Rat King (R)**: Spawns rats that fetch uneaten items to Astro
- **Squeak Bark (S)**: Bark stuns NPCs for 2s during 15s duration, then causes Mouth Full
- **Mouth Full**: Blocks eating until Vet extraction
- **Jellyfish Vomit (J)**: Removes 2 random letters unless Lightning active
- **Ink Vanish (O+Q)**: 6s invisibility, 25s cooldown
- **Extended Reach (Ruler)**: +50% interact radius for 15s
- **Lightning Power**: Makes Jellyfish safe for 20s
- **Vision Cone Detection**: School NPCs detect player by facing direction

## Known Notes

- All visuals use primitive shapes (rectangles, circles, text) as placeholder art
- No sound effects (text-based feedback instead)
- Dog Ranger escape corridor is not implemented (stubbed)
- Suspicion meter is cosmetic only
