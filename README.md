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
8. Shots from either side damage and are absorbed by shields. A player hit
   costs one life; the ship briefly flashes while protected from another hit.
9. Clear nine waves to reach the level 10 boss. Its attack pattern changes
   halfway through the fight. Defeat it to win the run.

The local server is available only while it is running. For internet play,
use https://mazak999.github.io/space-invaders/.

## Run checks and make a production build

```bash
npm run typecheck
npm test
npm run build
```

The production files are written to `dist/`.

## Shared leaderboard deployment

The game stays on GitHub Pages. Its shared leaderboard uses a hosted Supabase
project for production and a separate local Supabase stack for development.
The game uses browser-local rankings when no API URL is configured.

1. Sign in with the Supabase CLI and create or select a production project.
   Link the project with `supabase link --project-ref <project-ref>` and run
   `supabase db push --remote`. Keep the database password out of Git.
2. Set a random secret of at least 32 bytes as `LEADERBOARD_RATE_SECRET` in the
   production project's Edge Function secrets. The function expects
   `https://mazak999.github.io` by default. Set `LEADERBOARD_ORIGIN` if the
   production game origin changes.
3. Run `supabase functions deploy leaderboard --project-ref <project-ref>`.
   This function accepts guest submissions. Its service-role key comes from
   the Supabase runtime and is never sent to the game.
4. Set the GitHub Actions repository variable `LEADERBOARD_URL` to
   `https://<project-ref>.supabase.co/functions/v1/leaderboard`. Run the
   GitHub Pages deployment, then verify that a score submitted in one
   browser appears in another.

For local integration tests, start the local Supabase stack with
`supabase start`, then run `supabase db reset --local` to apply migrations to
the local database. Set a development-only `LEADERBOARD_RATE_SECRET` and
`LEADERBOARD_ORIGIN=http://localhost:5173` in `supabase/functions/.env`, then
serve the function with `supabase functions serve leaderboard`. Set
`VITE_LEADERBOARD_URL=http://127.0.0.1:54321/functions/v1/leaderboard` in
`.env.development.local`. Keep the production URL out of development builds.
Database migrations are independent of game deploys and retain existing rows.

The shared table publishes display names and scores. Existing browser-local
scores stay in that browser. Guest scores are submitted by the game client
and are suitable for casual rankings.
