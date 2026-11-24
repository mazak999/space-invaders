# space-invaders

My first Space Invaders game, built with Phaser 3, TypeScript, and Vite.

## Run locally

You need Node.js and npm. In a terminal at the repository root, run:

```bash
npm install
npm run dev
```

Open the address printed by Vite, usually `http://localhost:5173/`. The game
uses landscape mode. In portrait mode on a phone or tablet, rotate the device.

## Test the prototype

- Use the on-screen **LEFT**, **RIGHT**, and **FIRE** buttons.
- Hold FIRE to shoot continuously.
- On a computer, you can also use A/D to move and Space to fire.
- Shoot all 12 enemies to win the prototype wave.
- If the formation reaches the danger line, the wave ends in game over.
- Tap the result message or hold FIRE to play the wave again.

To check the code and create a deployable build:

```bash
npm run typecheck
npm test
npm run build
```

The production files are written to `dist/`.
