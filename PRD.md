# Space Invaders — Product Requirements and Development Specification

Version 3.0 | Full game | Prototype complete (reported by owner) | Status: Ready for incremental implementation

## 1. Product vision
Build a modern retro arcade shooter for iPhone and iPad browsers, with ten continuous levels, three difficulty modes, four destructible shields and an optional original brick-toy-inspired theme. The game must be playable over the internet without the developer's Mac being on. No account, backend or purchases are required.

## 2. Scope and decisions
- Phaser 3, TypeScript (strict), Vite, npm, Vitest; private GitHub repository; Cloudflare Pages static hosting.
- Touch-first, landscape gameplay; portrait displays a rotate prompt and pauses gameplay. Desktop mouse can operate touch buttons for testing; keyboard is not required.
- Three lives per run, ten sequential levels, final boss on level 10. No level selection or mid-run save.
- Classic modern pixel-art and original brick-toy themes. No LEGO logos or copied assets. Theme and difficulty selected before a run and locked during it. Default theme: Classic; default difficulty: Medium.

## 3. Core mechanics
Use a logical 960 × 540 canvas, scaled to fit without stretching. Reserve y=0–48 for HUD, y=460–540 for controls. Player starts at (480, 435), size 42 × 24, moves horizontally at 320 logical pixels/sec, clamped to playfield. Four shields centered at x=192,384,576,768 and y=365, size 76 × 36. Each shield starts with 100 HP; each projectile removes 25 HP; display four damage stages and remove at zero. Shields absorb both friendly and hostile shots. Shields fully reset each level.

Left/right/fire buttons support independent simultaneous touches. Holding fire shoots every 250 ms, upward at 480 px/sec. Opposite directions cancel. Release/cancel clears the corresponding input; pause/background/orientation changes clear all input. Controls at least 44 CSS pixels wide/high and respect safe areas.

Enemies move as a formation, reverse at the living formation's edge and descend 16 logical pixels. Increase horizontal speed as enemies die: base speed × (1 + 0.75 × destroyed fraction). Enemy shots originate from randomly selected bottommost living enemies in columns and travel downward. Basic enemies have 1 HP, advanced 1 HP, armored 2 HP. Remove projectiles on impact or leaving playfield. Enemy shots hit shields before player. Player shots hit one enemy only. Player hit costs one life, removes the projectile, and grants 1.5 seconds invulnerability. At zero lives, game over. Any invader reaching y=410 causes immediate game over. Lives carry between levels. No extra lives in MVP.

## 4. Difficulty and level configuration
All speeds are logical pixels/sec; intervals are seconds. Initial balancing values, adjustable centrally.

| Difficulty | Base columns | Base rows | Speed | Fire interval | Projectile speed | Score multiplier | Boss HP |
|---|---:|---:|---:|---:|---:|---:|---:|
| Easy | 6 | 2 | 60 | 3.5 | 150 | 1.0 | 30 |
| Medium | 10 | 2 | 85 | 2.5 | 190 | 1.25 | 45 |
| Hard | 10 | 3 | 115 | 1.6 | 240 | 1.5 | 60 |

| Level | Extra rows | Speed multiplier | Fire interval multiplier | Formation / enemy mix |
|---|---:|---:|---:|---|
| 1 | 0 | 1.00 | 1.00 | Basic grid |
| 2 | 1 | 1.05 | 0.95 | Basic grid |
| 3 | 1 | 1.15 | 0.90 | Basic grid |
| 4 | 1 | 1.20 | 0.80 | Top row advanced |
| 5 | 1 | 1.25 | 0.75 | Staggered rows, top row advanced |
| 6 | 2 | 1.30 | 0.70 | Top row advanced |
| 7 | 2 | 1.40 | 0.65 | Top two rows advanced |
| 8 | 2 | 1.45 | 0.60 | Top row armored, next advanced |
| 9 | 2 | 1.55 | 0.55 | Top two rows armored |
| 10 | — | — | — | Boss only |

Use 48 px column spacing and 30 px row spacing; center formation starting at y=85. Hard mode upgrades alternating enemies in the top row to armored from level 4 onward. Fire interval = difficulty interval × level multiplier, minimum 0.7 seconds. Clearing a wave freezes gameplay, removes remaining shots, shows score summary and automatically starts next level after 3 seconds (Continue can skip countdown). Reset player position and shields, retain score and lives. Pause freezes countdown. No level skipping.

## 5. Final boss
Boss starts near top center, size approximately 160 × 64; moves horizontally at 100 px/sec (easy), 130 (medium), 160 (hard). Show health bar. At above 50% HP, fire three downward spread shots; at or below 50%, alternate spread and aimed shots. Base attack interval 2.8/2.0/1.4 seconds by difficulty, multiplied by 0.75 in second phase. Use difficulty projectile speed. Each player shot removes 1 HP. Boss never descends into danger zone. Defeating boss awards points and triggers victory; no level 11. Player damage rules remain unchanged.

## 6. Scoring
Basic 10, advanced 20, armored 40, boss 500. Level clear bonus = 100 × level + 25 × surviving shields. Multiply each award by difficulty multiplier and round to nearest integer. Award once per kill or clear. Maintain separate local high scores for each difficulty; themes share scores. Update high score whenever exceeded. No online leaderboard.

## 7. Screens and state
MENU: Play, difficulty selector, LEGO-inspired theme on/off switch, sound toggle, high score. READY: 2-second countdown. PLAYING: HUD with score, high score, level, three life indicators, pause, touch controls; boss health bar on level 10. PAUSED: Resume, Quit to menu (confirm). LEVEL_COMPLETE: summary, countdown and Continue. GAME_OVER: final score, levels cleared, Play Again, Menu. VICTORY: final score, congratulations, Play Again, Menu. Play Again starts level 1 with three lives and zero score. Backgrounding pauses active gameplay; explicit resume required. Game over takes precedence if player loses final life in same update as wave clear. All timers and inputs cleaned up on scene exit.

## 8. Visuals and audio
### Theme switch (mandatory)
Place a labeled, accessible switch on the main menu: “LEGO-inspired theme”. OFF = Classic; ON = Brick. Show the current theme immediately in the menu preview and background. Persist the setting locally; apply it to every gameplay and result scene on the next run. Allow changes when back at the main menu only. Both themes must use the same logical sizes, hitboxes, timers, scoring and enemy configuration. Implement a theme asset registry keyed by semantic roles (player, basic, advanced, armored, shield damage stages, projectile, boss, background, explosion). No duplicated gameplay scenes or logic. Test switching OFF → ON → OFF and reloading with each setting. Bundle original brick-style artwork; do not use LEGO logos or copied assets.

### Art and sound
Classic: dark starfield, colorful pixel sprites, readable modern HUD, pixel explosions. Brick theme: original studded spacecraft, block aliens, brick shields, energy bricks and brick fragments. Identical collision boxes, mechanics and difficulty across themes. Use placeholder shapes for prototype, original locally bundled assets for final release. Add optional looping background music and firing, hit, explosion, level clear and victory sounds; start audio only after user gesture; mute setting persists. Avoid rapid full-screen flashing. Use readable contrast and labels on controls.

## 9. Architecture
Keep gameplay rules separate from rendering and input. Suggested files:
- src/main.ts, src/style.css
- src/config/{gameConfig,difficultyConfig,levelConfig}.ts
- src/scenes/{MenuScene,GameScene,ResultScene}.ts
- src/entities/{Player,EnemyFormation,Shield,Boss,Projectile}.ts
- src/systems/{Scoring,LevelManager,ThemeManager}.ts
- src/controls/TouchControls.ts
- src/storage/LocalStorageManager.ts
- src/types/gameTypes.ts
- public/assets/{classic,brick,audio}/
- tests/; README.md; PRD.md

Use Phaser Arcade Physics or consistent custom collision logic, not competing systems. Use delta-time movement and bounded projectile counts. Keep dependencies minimal. Persist versioned settings and per-difficulty scores in localStorage; validate data and fall back to defaults if missing, corrupt or unavailable. Do not persist unfinished runs. No secrets in frontend or repository.

## 10. Internet deployment
Use Cloudflare Pages connected to private GitHub repository, production branch main. Build command `npm run build`; output directory `dist`; Vite base `/` for root hosting. Configure automatic deployment on approved pushes to main. Public HTTPS URL (anyone with link can play); private source repository does not make the published client code secret. No Mac or local network dependency. No backend or paid domain required for MVP. Offline reload/PWA and access restrictions are future features. Document deployment and local testing in README. Verify URL from iPhone using cellular data with Mac off.

## 11. Quality and acceptance
- `npm run build`, `npm run typecheck`, `npm test` succeed; no uncaught runtime errors.
- All three difficulty modes and both themes work across all ten levels.
- Touch movement and firing work together; no stuck inputs after touch cancel or backgrounding.
- Exactly four shields absorb four hits each; reset each wave. Three lives, invulnerability, loss conditions and scoring follow specification.
- All nine waves advance sequentially; boss phases and victory work; no duplicate awards or timers.
- Pause freezes movement, firing and countdown; resume does not cause accumulated shots.
- High scores and preferences persist on reload; invalid storage does not crash game.
- Test iPhone and iPad Safari in landscape, rotation, safe areas, backgrounding and cellular access. Target 60 FPS on target devices; avoid noticeable input lag.
- Unit tests cover scoring, difficulty/level configuration, shield damage, lives, transitions and storage fallback. Manual device tests cover multitouch, visual themes and performance.

## 12. Implementation milestones
1. Prototype: completed according to owner. Inspect existing implementation, run its build and tests, and record a baseline. Preserve working controls, layout and gameplay; do not reinitialize or replace the project. Reconcile any differences with this PRD before changing working behavior.
2. Core game: enemy fire, four shields, three lives, pause, scoring, difficulty, nine waves and sequential progression. Add tests.
3. Boss and presentation: level 10, victory/game over, menu, both complete visual themes, mandatory on/off switch, sound and persistence. Replace placeholders with original polished assets.
4. Device testing and deployment: balance, regression tests, production build, Cloudflare Pages and cellular test.

At each milestone: explain changes in beginner-friendly language, run tests/build, provide manual test steps, review changes with user, commit only after review and do not push or deploy without approval. Preserve existing Git repository. Do not implement future milestones prematurely.

## 13. Out of scope
Multiplayer, accounts, cloud saves, online leaderboards, power-ups, extra lives, level selection, native App Store app, offline PWA, monetization and additional levels.

## 14. Implementation handoff
Start with milestone 2 after checking the prototype baseline. Inspect existing files and reuse their architecture where practical; suggested paths are not a reason to rewrite working code. Report discrepancies and ask before destructive changes. Implement and test one milestone at a time. Do not publish, push, or change hosting settings without owner approval. Theme switching is a release-blocking requirement, not a future enhancement. The numerical balancing values are initial defaults; tune after device playtesting. The existing repository has not been inspected by the PRD author; prototype completion is based on the owner’s report.
