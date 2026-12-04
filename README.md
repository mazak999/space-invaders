# Space Invaders

A touch-first arcade game built with Phaser 3, TypeScript, and Vite.

## Run the game on your computer

Install Node.js and npm, then open a terminal in the repository folder and run:

```bash
npm install
npm run dev
```

Open the local address printed by Vite, usually `http://localhost:5173/`.
Choose Easy, Medium, or Hard, then tap **Start Game**.

## Test on an iPhone or iPad

1. Connect the phone or tablet and the development computer to the same Wi-Fi.
2. Start the server with `npm run dev`. Vite prints a **Network** URL, often
   similar to `http://192.168.1.20:5173/`.
3. Open that Network URL in Safari on the device. If it does not load, check
   that both devices are on the same Wi-Fi and that the computer's firewall
   allows local connections.
4. Hold the device in landscape orientation. Portrait shows a rotate prompt.
5. Choose a difficulty and start. Hold LEFT or RIGHT to move and FIRE to shoot.
   You can hold a direction and FIRE at the same time.
6. Tap PAUSE, then RESUME. Use QUIT TO MENU to return to the difficulty picker.
7. Shoot each formation to clear a level. CONTINUE skips the three-second
   transition countdown; otherwise the next level starts automatically.
8. Incoming shots damage shields before they can hit the player. A player hit
   costs one life; the ship briefly flashes while protected from another hit.

The local server is available only while it is running and normally only on
the local Wi-Fi network. Cellular testing requires a hosted URL; deployment
has not been configured or approved.

## Run checks and make a production build

```bash
npm run typecheck
npm test
npm run build
```

The production files are written to `dist/`. The current milestone covers
levels 1–9; the level 10 boss, theme switch/artwork, and hosting are later work.
