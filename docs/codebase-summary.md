# Codebase Summary

Last updated: 2026-12-01. Branch `feat/agent-health-context-and-recap`. Every group in the totals was recounted with `wc` on this branch (health marks, session recap); the per-file counts are `wc -l` values.

## Totals

| Group | Files | LOC |
|---|---|---|
| Server (`server/`) | 27 | 2,216 |
| Browser entry and shared (`src/*.js`) | 3 | 460 |
| Worlds (`src/worlds/`) | 102 | 7,327 |
| Scene (`src/scene/`) | 36 | 4,251 |
| Audio (`src/audio/`) | 2 | 183 |
| Board (`src/board/`) | 22 | 1,709 |
| UI (`src/ui/`) | 36 | 2,539 |
| Styles (`src/styles/`) | 14 | 1,739 |
| Tests (`test/`) | 31 | 1,864 |
| HTML entry (`index.html`) | 1 | 64 |
| **Application code and tests** | **274** | **22,352** |

Nine tracked JS or CSS files exceed the 200-line guideline (`wc -l`, responsive layout pass): `src/styles/court-shell.css` (398), `src/main.js` (297), `src/styles/court-dock.css` (294), `server/agent-session-store.js` (307), `src/ui/terminal-panel.js` (298), `src/worlds/world-pack-contract.js` (235), `promo-video/record-promo-takes.js` (233), `src/scene/court-surroundings.js` (230) and `src/scene/desk-porter-crew.js` (227). Every file added on this branch is under 200 lines (the largest, `server/agent-health-marks.js` and `server/agent-health-monitor.js`, are 114 each).

## Repository tree

```
grand-secretariat/
├── index.html                     HTML shell: rail (title, tally, buttons, roster, foot), stage canvas, chip layer, dock
├── package.json                   Scripts: dev, build, start, install-app, update; ESM; dependencies
├── package-lock.json              npm lockfile
├── .gitignore                     node_modules, dist, .idea, .impeccable review and cache
├── README.md                      Overview, keyboard, worlds, run instructions, env vars, security
├── PRODUCT.md                     Product truth (users, purpose, principles)
├── DESIGN.md                      Design system (source of truth for visual design)
├── .impeccable/                   Design-tool state and design direction
├── scripts/                       Desktop-app install, update and launcher scripts; icon
├── server/                        Node backend
├── src/                           Browser frontend: engine (scene, ui, audio) and worlds (looks)
├── test/                          Unit tests for pure helpers (`node --test`, run by `npm test`)
└── docs/                          This documentation set
```

## Server (`server/`)

| File | Role | LOC |
|---|---|---|
| `index.js` | Entry point. Creates the access token, mounts Vite (dev) or `sirv` over `dist/` (prod), routes requests, starts the store on listen, handles shutdown signals | 83 |
| `config.js` | Reads every `GRAND_SECRETARIAT_*` variable; host, port, launcher, profiles, flags, state dir, scrollback size, cookie and header names, allowed Host and Origin values | 60 |
| `agent-launcher-detection.js` | `isOnPath()`; with nothing configured, finds `ccs` and its account profiles when installed, else plain `claude` | 41 |
| `agent-session-store.js` | `AgentSessionStore` (EventEmitter). Spawns and owns agent PTYs, scrollback (400 000 characters), status, activity, `question` (set by `setQuestion()`, cleared when the agent leaves `asking`), resume bookkeeping, the state file, restore; `annotate(id, patch)` merges observer data (such as `ink`) into the feed; emits `left` when a scribe leaves | 306 |
| `claude-hooks-settings.js` | Writes `agent-hooks-settings.json`; maps hook payloads to status (`statusFromHookEvent`); `hookTokenFor()`. Nine hooks, including `PostToolUseFailure`; an Esc interrupt (`is_interrupt`) gives no status | 84 |
| `hook-activity-description.js` | Turns hook events into the words shown: the order (`orderFromHookEvent`, 56 characters), the current step (`activityFromHookEvent`, 48 characters) and the question (`questionFromHookEvent`, 80 characters) | 106 |
| `subagent-soldier-tracker.js` | Tracks an agent's sub-agents from hook events: mustered on the Agent tool, dismissed when they report back | 112 |
| `hook-event-intake.js` | `handleHookEvent()`: applies one hook event to the store (status, question, activity, soldiers), then hands it to the observers, ink, annals and health. Their work is fire-and-forget, so the hook's reply never waits on a transcript read. A hook from a scribe that already left is not recorded or read | 50 |
| `agent-health-monitor.js` | `AgentHealthMonitor`: each agent's health state; publishes `health` through `annotate()` only when the marks change; sweeps every 10 s; writes the `turn` records of finished working spells (`flush()` when a scribe leaves) | 114 |
| `agent-health-marks.js` | Pure. `applyHealthHook()` and `healthMarks()`: long step (60 s), quiet (180 s), repeat and failures (from 3); the thresholds are its constants. No clock or file access inside | 114 |
| `agent-health-repeat-detector.js` | Pure. `callKey()` (tool name and a hash of its input), a ring of the last 12 calls per actor, `strongestRepeat()` (5 or more) | 36 |
| `agent-health-turn-rollup.js` | Pure. `turnEntry()` for one working spell (calls, failed calls, sub-agents, time at work) and `resultFromHook()` (the first line of a main agent's final answer, 160 characters) | 27 |
| `transcript-usage-parse.js` | Pure. Reads transcript JSONL lines: the last main-chain assistant `message.usage` (context used), token totals with each streamed message counted once, and `contextLimitFor()` (200k, latched to 1M once more than 200k was seen, or the env override) | 62 |
| `transcript-usage-reader.js` | `TranscriptUsageReader`: per scribe, reads the transcript from its last offset in 1 MB chunks that yield to the event loop. Throttled to one read per 2 s, immediate on `Stop`. Accepts only an absolute `.jsonl` under the Claude Code `projects` folder (`$CLAUDE_CONFIG_DIR`, `~/.claude` or a ccs profile in `~/.ccs/instances/<profile>`). Writes `ink` through `annotate()` (cleared with `null` on `/clear`), with its window `basis`, and reports token deltas at `Stop`. A conversation started in this server's life (`SessionStart` with source `startup` or `clear`) counts its tokens from zero; a resumed one is baselined | 137 |
| `transcript-path-guard.js` | Which transcript files may be read: the real path must be a `.jsonl` regular file inside `$CLAUDE_CONFIG_DIR/projects`, `~/.claude/projects` or `~/.ccs/instances/<profile>/projects`; the reader then opens that real path | 51 |
| `court-annals-events.js` | Pure. Which annals entries a hook event is worth: the order (first 200 characters), file edits, commits (from the `git commit` output or its `-m` message), and throne enter and leave | 66 |
| `court-annals-log.js` | `CourtAnnalsLog`: append-only JSONL, one file per local day in `<state>/annals/`. Writes are queued in order; the folder is 0700 and the files 0600. `prune()` removes days older than `GRAND_SECRETARIAT_ANNALS_DAYS`, once at start and then daily. `dayKey()` gives the local day | 65 |
| `court-annals-summary.js` | Pure. Turns one day's lines into a per-scribe chronicle: orders, files and commits (capped), throne waits, tokens and when a scribe left. Broken lines are skipped | 76 |
| `court-annals-reader.js` | `annalsResponse()` for `GET /api/annals?day=`: strict `YYYY-MM-DD` check (400); without `day`, today or else the latest earlier day with records. Answers the day's chronicle, `prevDay` (a day with records), `nextDay` (a day with records, or today) and `today`. A day file over 5 MB answers 413 | 54 |
| `http-api-routes.js` | `createApiHandler(store, token, observers)`: `/api/*` routes, SSE feed, summon validation, `GET /api/annals`, and the hook route (which calls `hook-event-intake.js`); `isTrustedRequest()` and `hasAccessToken()` | 164 |
| `terminal-websocket-bridge.js` | Upgrades `/ws/term/<id>` after the trust checks and connects the socket to the agent's PTY | 48 |
| `app-maintenance.js` | `maintenanceInfo()` / `startMaintenance()`: restart the systemd service, or run `scripts/update-app.sh` (optionally `--pull`) as a transient unit | 62 |
| `dismissed-scribe-history.js` | `DismissedScribeHistory`: `history.json` (newest first, max 50, deduped by conversation); `record()`, `get()`, `remove()`, `list()` | 71 |
| `repository-scanner.js` | `listRepositories()`: finds `.git` folders up to 4 levels under the workspace root; skips hidden and build folders; 30 s cache | 51 |
| `tailnet-serve-access-guard.js` | `isAllowedTailnetCaller()`: a request that came through `tailscale serve` passes only under the tailnet Host and from the configured Tailscale login; called by `isTrustedRequest()` | 20 |
| `folder-browser.js` | `listFolder()` (one level of sub-folders, home by default, hidden ones left out) and `resolveFolder()` (validates a chosen path) behind `GET /api/folders`, so an agent can start in any folder | 39 |

Changed on this branch: `http-api-routes.js` (hook intake moved to `hook-event-intake.js`; `GET /api/annals` added), `agent-session-store.js` (`annotate()`, the `left` event), `config.js` (`GRAND_SECRETARIAT_CONTEXT_LIMIT`, `GRAND_SECRETARIAT_ANNALS_DAYS`) and `index.js` (creates the annals log and the ink reader, passes them to the API).

## Browser entry and shared (`src/`)

| File | Role | LOC |
|---|---|---|
| `main.js` | Composition root. Loads the chosen world (`loadWorld`), imports its stage driver (court or board), subscribes to the feed, owns `state` (selection, hover, pending open), opens and closes the dock, the Alt shortcuts, the power saver switch; `window.court` exposes `world`, `state`, `audio`, `stage` and the driver's `debug` (court: `population`, `porters`, `legion`, `king`, `edicts`, `camera`, `controls`, `cost()`, `THREE`, `saver()`; board: `board`, `dockets`) | 277 |
| `api-client.js` | `subscribeToSessions()` (EventSource), `fetchSummonOptions()`, `summonAgent()`, `dismissAgent()`, `fetchAppInfo()`, `runAppAction()`, `terminalSocketUrl()` | 45 |
| `status-vocabulary.js` | `STATUS` table (label, icon, `atThrone`), `ICONS` (16-unit SVGs, including `world` and `leaf` for the rail foot), `statusOf()`, `waitingFirst()`, `formatElapsed()`, `escapeHtml()`, `tailOfPath()` | 94 |

## Worlds (`src/worlds/`)

A world is the look of one court: lights, buildings, costumes, figure bodies and background life. The engine (`src/scene/`, `src/ui/`) owns behaviour: walking, queueing, bowing, desks carried out, the king's walks. The stage plan (desks, throne, petition spots, paths, drum pavilion) is shared in `src/scene/court-layout.js`, so every world puts things in the same places. See [system-architecture.md](./system-architecture.md#world-packs-and-boot) for the boot flow and the pack contract.

| File | Role | LOC |
|---|---|---|
| `world-pack-contract.js` | Typedefs for `WorldPack`, `WorldEnvironment`, the two camera specs, the body interfaces and the stage. `assertWorldPack()` (checked in dev at boot, names every missing member) and `assertWorldStage()` (every boot) | 195 |
| `world-registry.js` | `WORLDS` (id, label, description, lazy `load`), `DEFAULT_WORLD = 'standup-call'`. `selectedWorldId()` reads `?world=`, then the saved choice; `chooseWorld()`, `forgetWorld()`, `resetToDefaultWorld()`; `loadWorld()` falls back to the default when a non-default pack fails to import | 91 |
| `zoo/*` (26 files, under 200 lines each) | The Zoo world: `zoo-world-pack.js` (environment, palette, bodies), `zoo-stage.js` (lawn, paths, fence, lookout hut on the dais, entrance arch and ticket booth as the summon target, duck pond, trees), ambient life with `settle` (ducks, butterflies, balloons, birds), animal bodies (`zoo-animal-body-factory.js` + three `zoo-species-*.js`, painted faces, sign and medal props, cubs) on the shared humanoid pose maths, keepers, feeding trough, thrown treat, synthesized audio (`zoo-instruments.js`, `zoo-audio-cues.js`, `zoo-ambience.js`) and vocabulary; ink gauge: a feed bucket whose grain sinks (`zoo-feed-bucket-gauge.js`) | 1,689 |
| `office/*` (25 files, under 200 lines each) | The Modern office world: `office-world-pack.js` (environment without shadows, palette, bodies), `office-stage.js` (floor and glass window walls, the manager's glass corner office with east steps, reception desk and elevator doors as the summon target, coffee counter, lounge, water cooler, skyline and clouds), ambient life with `settle` through `office-ambient-gate.js` (clouds, swaying plants, fans, cooler bubbles, dust motes, notification pings), people from one builder (`office-person-parts.js`: employee with an own chair and held ticket and laptop, manager, contractor, movers) on the shared humanoid pose maths, desk with sticky notes, paper plane, synthesized audio (`office-instruments.js`, `office-audio-cues.js`, `office-ambience.js`) and vocabulary; ink gauge: a level strip on the desk (`office-context-gauge.js`) | 1,570 |
| `space-station/*` (20 files, under 200 lines each) | The Space station world: `space-station-world-pack.js` (environment, palette, bodies), `space-station-stage.js` (deck, command bridge on the dais, teleporter pad as the summon target, star-map table, airlock, beacon), ambient life with `settle` (starfield dome and planet, floor light strips, status lights, shuttle, holo globe), crew bodies (`space-station-crew-body.js`) on the shared humanoid pose maths, captain, hover and cargo drones (own `animate`), console with holo panels, data packet, synthesized audio (`space-station-instruments.js`, `space-station-audio-cues.js`, `space-station-ambience.js`) and vocabulary; ink gauge: a fuel cell tube (`space-station-fuel-cell-gauge.js`) | 1,454 |
| `standup-call/standup-call-world-pack.js` | The Standup call (Sync Room), the default world, `kind: 'board'`: office instruments rescored for a call (join chime, hand-raised ping, message whoosh), `loadBoard()` naming `board/standup-call-board.js` | 29 |
| `standup-call/standup-call-vocabulary.js` | Call words (teammate, guest, Hand raised, Has an update, Meeting notes) and the board's own words (header, role pills, "Sharing screen") | 93 |
| `order-rail/*` (2 files) | The Order rail board world (`kind: 'board'`): `order-rail-world-pack.js` (office instruments rescored: pass bell, ticket stamp) and `order-rail-vocabulary.js` (kitchen words + the board's station words) | 109 |
| `world-vocabulary.js` | `words`: the shell's words for the active world, installed once by `main.js`; UI modules read its fields when they render | 19 |
| `world-audio-and-vocabulary-contract.js` | What a pack supplies for sound (`audio`) and words (`vocabulary`, including the ink and annals words), and the dev-time check of both | 82 |
| `hue-court/hue-court-audio.js` | The Huế court's sound in the pack's `audio` shape: instruments, hall reverb, one score per cue, background music, typing whisper | 62 |
| `hue-pixel/hue-pixel-desk-layout.js` | The pixel court's own desk slots, spaced so neighbours do not stack on screen in the isometric view | 15 |
| `hue-court/hue-court-world-pack.js` | The original 3D world: the Huế court's environment (haze, lights, shadows, perspective camera), palette and body factories | 48 |
| `hue-court/hue-court-stage.js` | The 3D stage: throne hall, yard, drum pavilion, gardens, river, sky (calls the scene builders in `src/scene/`) | 42 |
| `hue-court/hue-agent-body.js` | The scribe's costume: mandarin cap, dyed robe, brush, scroll and tablet; `buildHueAgentBody()` | 84 |
| `hue-court/hue-ruler-body.js` | The king's costume: yellow bào with clouds, dragon, red hem, crown, beard; `buildHueRulerBody()` | 83 |
| `hue-court/hue-guard-body.js` | Body of a palace guard, shared by soldiers (with spear) and porters (without). Moved here from `src/scene/guard-figure-body.js` | 52 |
| `hue-court/hue-helper-porter-and-edict-bodies.js` | `buildHueHelperBody()` (soldier), `buildHuePorterBody()`, `buildHueEdictProjectile()` (the flying order) | 43 |
| `hue-pixel/hue-pixel-world-pack.js` | The pixel 2D world: isometric orthographic camera (`zoom` 0.8 to 2.6, `pixelScale: 3`, `fps` active 30, moving 12, ambient 8, petition 6), palette, bodies as sprites | 55 |
| `hue-pixel/hue-pixel-stage.js` | The pixel stage: painted ground, one merged mesh of walls, throne hall, bridge and pavilion; returns the summon target and ambient life | 83 |
| `hue-pixel/hue-pixel-stage-textures.js` | Patterns and upright props of the pixel stage, painted at boot into one atlas | 132 |
| `hue-pixel/hue-pixel-ground-painter.js` | The ground, painted once at boot as one flat texture | 88 |
| `hue-pixel/hue-pixel-hall-and-pavilion.js` | The throne hall and the drum pavilion as textured blocks | 62 |
| `hue-pixel/hue-pixel-iso-mesh-builder.js` | Builds static scenery into very few meshes; `ART_PIXEL = 1/9` (one art pixel in world units) | 125 |
| `hue-pixel/hue-pixel-sprite-painter.js` | Pixel painter on canvases: `dot`, `rect`, `line`, palette-indexed `rows`; a cell has its own origin | 69 |
| `hue-pixel/hue-pixel-humanoid-painter.js` | Paints one frame of a person into a 24 x 32 cell, in the Huế costumes | 154 |
| `hue-pixel/hue-pixel-figure-sheets.js` | Sprite sheets for the scribe (one per robe dye), the king, the soldier and the porter | 86 |
| `hue-pixel/hue-pixel-desk-and-edict-sprites.js` | The desk and the flying edict as sprites; the desk sheet has a frame per pile height and ink-pot level (24 frames); the edict owns its geometry and disposes it when its flight ends | 81 |
| `hue-pixel/hue-pixel-ambient.js` | Background life of the pixel court: egrets that circle and land on the roof ridges, petals, glints and koi, as one sprite batch (one mesh, one draw call) | 137 |

## Board (`src/board/`)

| File | Role | LOC |
|---|---|---|
| `standup-call-board.js` | `createStandupCallBoard()`: the default board world's `StageDriver`; the call grid (You, one tile per agent in join order, Invite), tiles kept per agent; `sync()` on every feed for joins, leaves and poses, `render()` for text (throttled); `focus`/`release` hand the shared screen on; sets `--call-cols` | 167 |
| `standup-call-participant-tile.js` | One participant tile: a real button, name, role, ticket, context and guest-count pills, status chip, caption strip with the step or question; `data-deferred` marks a lowered hand; text only through `textContent` | 89 |
| `standup-call-guest-tiles.js` | Guests (sub-agents) under their lead: up to four mini tiles, then "+N more"; reconciled by sub-agent id | 71 |
| `standup-call-meeting-header.js` | Meeting header: app name, "your turn" pill with the oldest raised hand, updates waiting, in-call count, call clock (paused while hidden, hh:mm every 15 s under the power saver) | 90 |
| `standup-call-meeting-text.js` | Pure numbers and words of the header and You tile (who waits, the longest wait); `createCallStartMemory()` (the clock never runs backwards), `updatesLine()` (one or many updates waiting), `columnsFor()` (tile columns by count) | 77 |
| `standup-call-you-tile.js` | The You tile (the waiting caption, opens the longest wait) and the Invite tile (starts a new agent) | 48 |
| `standup-call-shared-screen.js` | Shared screen: keeps `.is-sharing-screen` on `#shell`, the presenter's "Sharing screen" chip and the header line; the re-grid itself is CSS, a short crossfade on the swap | 67 |
| `standup-call-shared-screen-view.js` | Pure. `callViewFor()` picks `grid`, `film-strip`, `film-compact` or `film-side` from the main area's size; `measureMainArea()` reads it (the shell minus an open side rail). Thresholds come from `layout-breakpoints.js` | 40 |
| `standup-call-layout-observer.js` | `watchCallView()`: keeps `data-call-view` on `#shell` in step with the window; one measurement per frame, written only when it changes; `refresh()` for callers that flip the shared screen | 45 |
| `standup-call-focus-heir.js` | `createFocusHeir()`: where keyboard focus goes when its tile leaves (dismissed, or the presenter returns to the grid): the nearest visible enabled button in a seat that is not leaving, else the header's turn pill; `remember()` is called before the seat goes | 39 |
| `standup-call-tile-motion.js` | WAAPI motion: join and leave (fade and scale), sent-message flash and laptop ping; crossfades under reduced motion | 32 |
| `standup-call-seeded-appearance.js` | One id always draws the same person in the same room: body colour, hair, head shape, accessory, backdrop; avoids the status hues | 97 |
| `standup-call-character-svg.js` | Assembles the SVG character once per agent with every pose inside it | 47 |
| `standup-call-character-expressions.js` | The seven poses (`POSES`, `poseOf()`: starting, idle, working, asking, parked, done, exited) and the faces | 58 |
| `standup-call-character-head.js`, `-limbs.js`, `-props.js`, `-rooms.js` | Head and headgear; arms and hands per pose family; chair, desk, laptop, mug, bubbles, camera-off badge; six room backdrops | 81, 39, 60, 82 |
| `order-rail-board.js` | `createOrderRailBoard()`: the order rail board world's `StageDriver`; stations, docket placement and FLIP, focus kept on re-insert and handed on when a focused docket leaves, station heads (count, oldest wait) | 182 |
| `order-rail-station-heads.js` | Station bookkeeping: `stationOf()` (which station a session stands at), the grouping of a session list by station, and the station head's count, glaze when someone asks, and oldest wait | 35 |
| `order-rail-docket-card.js` | One docket: markup, in-place patching (status band, step, order, prep cooks, context gauge), the per-agent dye of its clip | 110 |
| `order-rail-docket-motion.js` | WAAPI motion: station-to-station flight by a clone plus the landing swing, print, spike, step roll, order stamp; reduced motion from `ui/reduced-motion.js` | 142 |

## Scene (`src/scene/`)

| File | Role | LOC |
|---|---|---|
| `court-layout.js` | Shared stage plan: desks, throne, drum pavilion, petition spots, king seat, east stair and outings, lotus pond, bird perches; the palette and robe dyes | 132 |
| `court-stage-driver.js` | `createCourtStageDriver({world, audio, handlers})`: the `StageDriver` of a scene world. Builds the court, figures, porters, soldiers, chips, the king and edicts; pointer picking; the frame loop and chip placement gating | 138 |
| `court-scene.js` | `createCourtScene(canvas, stage, environment)`: renderer, the world's lights, fog and shadows, the camera from `court-camera-rig.js`, pixel ratio and `is-pixelated` for 2D worlds, `setPowerSaver()`, `start()` frame loop with real `dt`, `cost()` readout | 135 |
| `court-camera-rig.js` | `createCameraRig()`: `perspective` (orbit, left pan, middle turn, right zoom) or `orthographic` with `view: 'isometric'` (yaw 45°, pitch 30°, pan and zoom only, frustum fits the whole yard at zoom 1 for any aspect); both keep the look-at point over the court | 138 |
| `render-cost-governor.js` | `RenderCostGovernor`: frame-rate tiers (active 60, moving 30, ambient 20, petition 12, still 0: the loop sleeps), a world's own rates, the power saver table (`setSaver()`), `markActive()`, `markMoving()`, `setPetition()`, `sleepUntilNeeded()`, `frameDue()` (keeps only the lateness of a frame, so rates average out on any display), `shadowsDue()` | 167 |
| `static-scenery-merge.js` | `mergeStatic(group)`: one mesh per material and shadow flag; `mergeAsVertexColours()` for vertex-coloured merges | 103 |
| `camera-focus-ease.js` | `CameraFocusEase`: glides to an opened scribe (0.6 s, at most 17 units away) and back; a drag or scroll cancels it; it respects `maxZoom` in 2D; reduced motion is a cut | 77 |
| `scene-pointer-picking.js` | Raycast hover and click on figures and the drum pavilion; separates clicks from drags | 43 |
| `court-architecture.js` | Static 3D court: paved yard, throne hall, east stair, drum pavilion (merged, kept pickable); calls `addHallDetails(hall)` | 153 |
| `throne-hall-details.js` | `addHallDetails(hall)`: column bases, name board over the central bay, lanterns, ridge sun disc and finials, balustrade; on the dais armrests, footstool, canopy and fans | 105 |
| `court-surroundings.js` | River and bridge, trees, far hills, garden pieces (rockery, bonsai, lanterns), grass patches, reeds, sandy bank (`buildSurroundings()`); exports `seeded()` and `lotus()` | 230 |
| `sky-dome-and-clouds.js` | Mist-to-blue dome and four drifting clouds; backdrop only, casts no shadow | 58 |
| `river-water-and-sampan.js` | Scrolling water texture (one material) and one sampan on the southern reach; the sampan rests while a petition waits | 82 |
| `south-gate-and-banners.js` | Three-bay south gate beyond the bridge head; two yard banners that hang still while a petition waits | 69 |
| `ground-grab-panning.js` | Drag-to-pan that keeps the paving under the cursor at any tilt, with either camera; no easing or coasting | 55 |
| `court-mesh-helpers.js` | Shared builders: cached materials, boxes, columns, hip roof, glazed tile and paving textures | 113 |
| `court-population.js` | `CourtPopulation`: diffs the session list into figures; petition placement; desk placement and removal through the crew; sheet pile per step; ink gauge per desk through `setInk` (only when the 5 % step or the desk changes); pool of light under the open scribe | 182 |
| `agent-figure-motion.js` | `AgentFigureMotion`: one agent's group, walk, pose choice, `bow()`, ground ring; calls the world's `AgentBody.animate()` after each move. Replaces the behaviour half of `courtier-figure.js` | 138 |
| `humanoid-pose-animator.js` | Poses of a two-armed figure and the easing of torso and arms into them (3D bodies) | 36 |
| `ruler-figure-motion.js` | `RulerFigureMotion`: the king's movement and poses (seated, standing, gazing, walking), the walk down the east stair, `point()`. Replaces the behaviour half of `king-figure.js` | 120 |
| `sprite-figure-body.js` | `SpriteFigure`: one textured plane that always faces the isometric camera, so a figure is one draw call; heading picks front, back or the mirrored side view; picking ignores transparent cells (alpha read once per sheet) | 165 |
| `sprite-body-animators.js` | `spriteAgentBody`, `spriteRulerBody`, `spriteHelperBody`, `spritePorterBody`: the body interfaces over a sprite sheet; the clip follows the engine's state; the name chip follows the clip actually playing | 82 |
| `soldier-figure.js` | One sub-agent as a soldier: smaller than its master, rises and sinks with its seal, drills and bows (behaviour only; costume from the world) | 103 |
| `soldier-legion.js` | Keeps soldiers in step with the feed: summoned from a seal, ranked behind the master's desk | 101 |
| `desk-porter-crew.js` | `DeskPorterCrew`: two porters carry a desk out on summon and away on dismiss; one `desk` knock; `place()` for page load, reduced motion, a hidden tab or a queue of two; a bring joins one already under way | 227 |
| `writing-desk.js` | `WritingDesk`: low table, mat, the inkstone gauge and a sheet pile (up to 6 sheets); fixed parts in one vertex-coloured mesh | 66 |
| `inkstone-ink-gauge.js` | The Huế desk's ink gauge: a pale inkstone with a pool of ink that shrinks with `setInk(left)`; owns its geometry | 39 |
| `ink-left-steps.js` | Pure. `inkLeftSteps(ink)`: ink left 0..1 in 5 % steps from `session.ink.pct`; 1 when there is no reading | 15 |
| `king-stroll-routine.js` | `KingStrollRoutine`: decides when he strolls, runs back on a petition, walks back on a report or typing, stays seated while anyone waits; `setLeisure(false)` (power saver) stops the walks | 148 |
| `royal-edict-flight.js` | `RoyalEdictFlight`: a glaze scroll arcs from the king's hand to a scribe, trailing sparks; the scribe bows on landing | 106 |
| `ambient-bird-flock.js` | `AmbientBirdFlock`: seven egrets circle, land on roof perches and chirp; `settle()` holds them while a petition waits | 175 |
| `ambient-particles.js` | `createAmbientParticles()`: incense smoke over the urns, petals from the garden trees, dragonflies over the pond; hidden under reduced motion | 174 |
| `lotus-pond-with-koi.js` | `buildLotusPond()`: hollow basin (merged), transparent water, lotus, koi, rising ripples | 158 |
| `summoning-portal-effect.js` | One-shot seal ring with rising light and sparks (golden on muster, jade on dismissal); exports `sparkTexture` | 136 |
| `figure-toon-style.js` | Shared 3D figure look: `toon()` materials, `part()`, `faceMaterial()`, `bakeRigid()` (one mesh per rigid part) | 101 |
| `court-costume-parts.js` | Nguyễn court dress pieces for the 3D bodies: `mandarinHat`, `kingCrown`, `crossedCollar`, `belt`, `rankBadge`, `boots`, `sleevedArm`, `dragonRobeMaterial`, `beard`, `guardHat`, `guardEmblem` | 176 |

Removed on this branch: `courtier-figure.js` (201 lines) and `king-figure.js` (173 lines). Their behaviour moved to `agent-figure-motion.js` and `ruler-figure-motion.js`; their costumes moved to `src/worlds/hue-court/`.

## Audio (`src/audio/`)

| File | Role | LOC |
|---|---|---|
| `court-audio.js` | `CourtAudio`: the engine. Which status change calls which cue, `murmur()` for typing (70 ms throttle), cue gap, resting the engine, Sounds and Music toggles. Sounds come from the world's `audio` | 154 |
| `web-audio-primitives.js` | Shared `noise()`, `envelope()` and `play()` helpers | 29 |

The Huế sound moved into the world: `src/worlds/hue-court/hue-court-audio.js` (cue scores), `court-sound-synth.js` (instruments, hall reverb), `court-ambience.js` (music), `court-whisper-voice.js`. Words: `src/worlds/world-vocabulary.js` (live `words`) and `hue-court/hue-court-vocabulary.js`. UI colours per world: `src/styles/world-themes.css`.

The sounds and music are the Huế court's own. A new world reuses them (see [code-standards.md](./code-standards.md#how-to-add-a-world)).

## UI (`src/ui/`)

| File | Role | LOC |
|---|---|---|
| `activity-text.js` | `activityText()`: the step an agent is on, worded by the current world (the server sends the Huế text plus the delegation task) | 6 |
| `apply-vocabulary-to-page.js` | Replaces the neutral placeholders `index.html` carries before boot (empty title and hint) with the active world's words | 14 |
| `reduced-motion.js` | `still()`: the one `prefers-reduced-motion` reading, shared by the order rail, the standup call and the dock popup | 6 |
| `dock-popup-close-on-outside-click.js` | Popup mode: a real click outside the popup hides it; a press that becomes a drag, or a click that opens another scribe, does not | 36 |
| `world-picker.js` | `WorldPicker`: globe button in the rail foot; a popover of radio options (label and one-line note); click, Enter or Space chooses (arrow keys only move); a different world calls `chooseWorld()` and reloads | 88 |
| `world-picker-placement.js` | Pure. Where the world popover goes: above its button when it fits, else on the side with more room, its height capped to that room (it scrolls) | 23 |
| `power-saver-toggle.js` | `PowerSaverToggle`: leaf button in the rail foot; `aria-pressed`; remembers the choice in `localStorage` (`grand-secretariat:saver`); calls `onChange` at once and once at start | 49 |
| `roster-rail.js` | `RosterRail`: tally, Summon, History and Annals buttons, roster grouped "Before the throne" and "At their desks" with counts; each row has a live step line (working) or question (before the throne), and the scribe's ink (`~62% ink`) at the end of its meta line | 97 |
| `overhead-chips.js` | `OverheadChips`: one button per agent plus the summon chip; toast (step and question at rest; order and soldiers on hover or open); per-frame placement without overlap, called only when something moved or every 200 ms | 157 |
| `dock-agent-tabs.js` | `DockAgentTabs`: one pill per agent, waiting ones first; `SHORTCUT_HINT` as its tooltip | 35 |
| `dock-popup-drag-to-move.js` | Popup mode: drag by header or tab strip to move, offset clamped on screen and remembered, double-click recentres | 76 |
| `dock-popup-resize-by-edges.js` | Popup mode: resize from any edge or corner (opposite edge stays put), size remembered, double-click an edge resets | 108 |
| `dock-popup-or-docked-presentation.js` | Dock mode: docked right or centred popup (remembered); popup grows from the last click and shrinks on close; `dockModeToggleHtml()` header button | 102 |
| `dock-activity-strip.js` | `DockActivityStrip`: one line under the header: order › step, soldiers roll, ink (`~62%`, the word in its tooltip), elapsed time; the question on a glaze strip while asking | 56 |
| `dock-shortcuts.js` | `dockShortcut()` and `attachDockShortcuts()`: Alt+↓ / Alt+↑ (next, previous), Alt+W (longest waiting), Alt+` (close or reopen); capture phase on `window` | 29 |
| `terminal-panel.js` | `TerminalPanel`: dock with tabs, header (name, meta, two-press Dismiss, close), activity strip, xterm.js bound to one agent's WebSocket. Reports `onTyping` and `onOrder` (Enter after at least three typed characters) | 253 |
| `terminal-touch-scroll.js` | `enableTerminalTouchScroll(host, term)`: xterm.js 6 has no touch scrolling, so a one-finger vertical drag on the terminal host becomes `term.scrollLines()` (normal buffer, no mouse tracking) or a wheel event xterm reports to a full-screen program; a flick glides. Returns its own remover; a sideways drag is left to the browser (pans a zoomed-in page); `.terminal-host` has `touch-action: pan-x pinch-zoom` |
| `terminal-touch-key-row.js` | Keys an on-screen keyboard lacks, in a row under the terminal: Esc, Tab, Shift+Tab, the four arrows, Ctrl+C (`TOUCH_KEYS`). `touchKeySequence(id, {applicationCursor})` gives the bytes (arrows follow the cursor key mode); `wireTerminalTouchKeyRow(row, term)` types them with `term.input(…, true)`, so they take the same road as a real key, and cancels `mousedown` so the terminal keeps focus and the keyboard stays up (focus that moved anyway is put back). Shown under `(pointer: coarse)` only |
| `collapsible-rail-and-resizable-dock.js` | Shell layout controls: hide and show the rail (hidden at load at 900px and below until the user chooses); drag the dock's left edge to resize it (remembered in `localStorage`) | 100 |
| `rail-collapsed-decision.js` | Pure. `railCollapsedAtLoad()`: with no stored choice the rail starts hidden at 900px and below; a stored `'1'` is hidden, any other stored value is shown | 10 |
| `visual-viewport-height.js` | Sets `--app-height` on `<html>` while the on-screen keyboard is up (iOS Safari ignores `interactive-widget`); pinch zoom is ignored; removes the property when the keyboard closes | 48 |
| `layout-breakpoints.js` | The one registry of layout breakpoints in px, by group (`shell`, `standupCall`, `orderRail`); the stylesheets repeat the values and `test/layout-breakpoints-parity.test.js` keeps them equal | 28 |
| `history-panel.js` | `HistoryPanel`: dock list of dismissed agents with Recall and Forget | 95 |
| `deferred-petitions.js` | "Not now": waiting agents (asking, done) the user sent back to their desk. Per-browser keys `id:status:statusSince`, so a deferral lasts one wait; `withDeferrals()` marks the feed with `deferred: true` (then `waitsAtThrone()` is false), `setDeferred()`, `canDefer()` | 46 |
| `court-annals-panel.js` | `CourtAnnalsPanel`: dock view of one day of the annals, grouped by scribe (dismissed ones included); day arrows; each day is fetched when shown, reopen the panel to refresh; Copy as Markdown per scribe and for the day | 108 |
| `court-annals-text.js` | Pure. `annalsCounts()` ("3 orders · 12 files · 2 commits · waited 1h 05m · 1.4M tokens"), `formatWaited()`, `clockTime()`, `dayLabel()` ("Today · Sat 14 Nov") | 42 |
| `ink-level-text.js` | Pure. `inkText()` ("~62% ink", the low wording from 85%, never a colour), `inkDetail()` (the tooltip, with `(window size assumed)` or `(set by you)` by `basis`) and `formatTokens()` (950, 12k, 1.4M) | 32 |
| `health-mark-text.js` | Pure. Marks from `session.health`: icon, short word, value and sentence per kind (`healthMarks()`); `compactMarks()` keeps them only while working; `marksTitle()` and `marksSpoken()` | 48 |
| `health-marks-inline-html.js` | `marksInlineHtml()` and `setMarksInline()`: the marks as markup for the rail row and the docket, text only through `textContent` | 27 |
| `dock-health-marks.js` | `DockHealthMarks`: the dock header's mark buttons, each with a tip shown on hover, focus or tap; Escape hides them | 66 |
| `session-recap-markdown.js` | Pure. `scribeRecap()` and `dayRecap()`: the annals as plain-English Markdown; repo-relative paths only, home directories and absolute paths cut | 103 |
| `copy-text-to-clipboard.js` | `copyText()`: clipboard, then `execCommand('copy')`, then a dialog with the text selected | 64 |
| `dock-recap-button.js` | `wireDockRecap()`: the dock header's Copy as Markdown button (today's recap of the agent in the dock) | 47 |
| `summon-panel.js` | `SummonPanel`: the summon form (repository, profile, session mode, permissions, ticket, first order); remembers the last repo, profile and permissions choice in `localStorage` | 141 |
| `app-maintenance-controls.js` | Rail-foot "App" disclosure: Pull & update, Update and Restart; shown only under the systemd service; polls `GET /api/app` | 122 |
| `folder-browser.js` | `mountFolderBrowser()`: the **Browse** panel of the summon form; walk folders or type a path, then use it as the working folder | 57 |

## Styles (`src/styles/`)

| File | Role | LOC |
|---|---|---|
| `court-shell.css` | `:root` tokens, three-column shell, rail (19rem), roster rows with step line, chips, toast (ink material, petition question), petition animation, toast dots, sound toggles and rail-foot buttons, reduced-motion and 820 px rules | 398 |
| `court-dock.css` | Dock: tab strip, header, activity strip (asking strip is glaze), form controls, segments, terminal well, the touch key row (`.terminal-keys`, hidden unless the pointer is coarse, lower under 26rem of height), the annals panel (`.annals-*`), 1100 px rule. The `.status-pill` rules are no longer used by the markup | 306 |
| `world-themes.css` | Per-world shell colours: one block per world that sets its own rail and ink tokens over `court-shell.css`'s `:root`; the Huế worlds have none, the Standup call has a dark one | 83 |
| `standup-call-board.css` | The Standup call board: dark call-stage tokens, 4:3 camera tiles with name and role pills and the caption strip, status chips, the raised-hand ring, lowered-hand tiles at rest, filmstrip tiles (imports the header and guests file) | 194 |
| `standup-call-header-and-guests.css` | Meeting header and the guest strip | 66 |
| `standup-call-characters.css` | Pose visibility and the few cheap loops (blink, sway, typing, cursor); calm under the power saver and reduced motion | 72 |
| `standup-call-shared-screen.css` | Shared screen: re-places the existing dock on the main stage and the call as a filmstrip, docked mode, main area at least 700 x 480 (`data-call-view`); filmstrip height and icon-only status; 44px touch boxes under a coarse pointer | 118 |
| `order-rail-board.css` | The Order rail board: paper/steel tokens, the board and its stations with a graphite rail (dockets are in `order-rail-docket-card.css`), the petition ring (`::after`), the ticket slot, stacking under a 44rem stage (container query) | 105 |
| `order-rail-docket-card.css` | One docket: paper, steel clip, status band, tear line, gauge, petition ring, empty ticket slot; phone density under a 30rem stage. Imported by `order-rail-board.css` | 156 |
| `standup-call-responsive-grid.css` | The call grid on a narrow stage (`@container stage`, every rule scoped to `[data-call-view="grid"]`): compact two columns under 900px, slim header under 640px, list mode under 480px | 81 |
| `court-shell-touch-and-safe-area.css` | Touch sizes under `(pointer: coarse)` only: 44px targets for the shell and dock; shows the terminal key row. Loads after `court-dock.css` | 23 |
| `court-health-marks.css` | Health marks: the rail's quiet line, the dock's outlined mark buttons and tips, the call tile's pill, the docket line; neutral text colours only, no animation; 44px hit box on a coarse pointer | 61 |
| `court-recap-dialog-and-buttons.css` | Recap buttons in the dock header and the annals panel, and the recap dialog used when the clipboard is unavailable | 32 |
| `court-dock-narrow-and-safe-area.css` | Dock on narrow windows and notched phones: safe-area padding, `--app-height`, wrapping header under 1100px, Remove label hidden under 480px | 33 |

Fonts are imported in `src/main.js` from `@fontsource` packages (Be Vietnam Pro 400, 500, 600; JetBrains Mono 400, 700).

## Config and documentation files

| File | Role | LOC |
|---|---|---|
| `index.html` | Single screen: rail, stage canvas, chip layer, dock container | 64 |
| `package.json` | Scripts and dependencies | 32 |
| `package-lock.json` | npm lockfile | 1055 |
| `scripts/install-app.sh`, `open-app.sh`, `update-app.sh` | Desktop-app install, launcher and update scripts | 113, 24, 29 |
| `README.md` | Overview, keyboard, worlds, run, env vars, security | 113 |
| `PRODUCT.md` | Product truth: platform, users, purpose, constraints, principles | 50 |
| `DESIGN.md` | Design system: tokens (YAML front matter), rules and components, the Worlds section | 500 |
| `docs/*.md` | This documentation set | see `wc -l docs/*.md` |

## Tests (`test/`)

`npm test` runs `node --test "test/*.test.js"` (Node's built-in runner, no dependencies). The tests cover pure functions and the text of the stylesheets; nothing starts the server or a browser.

| File | Covers | LOC |
|---|---|---|
| `deferred-petitions.test.js` | Only asking/done can be deferred; a deferral lasts one wait; calling up again restores the throne | 33 |
| `order-rail-board-world.test.js` | The board pack passes `assertWorldPack`; missing vocabulary, a missing `loadBoard`, empty board words or an unknown `kind` are refused; `index.html`'s pre-paint id list matches `WORLDS` and its `fallback` is `DEFAULT_WORLD` | 35 |
| `standup-call-world-pack.test.js` | The pack passes `assertWorldPack`, names its driver, brings every board word; registered first; its icons are valid | 38 |
| `standup-call-characters.test.js` | Seeded looks are stable and varied, pose mapping, loops off for reduced motion, power saver and petitions, safe SVG markup | 130 |
| `standup-call-meeting-text.test.js` | Header numbers, the call clock's memory, the update plural, tile columns and the You tile's pick | 85 |
| `standup-call-filmstrip-fit.test.js` | The filmstrip's budget, read from `standup-call-board.css`: header, 4:3 seat, padding for the rings, a scrollbar; the compact and side strips too | 58 |
| `layout-breakpoints-parity.test.js` | Every width in every stylesheet under `src/styles/` is a registry value of its group, with the same inclusiveness; a width form the parser cannot read fails | 128 |
| `standup-call-css-scope.test.js` | Grid rules name the grid view; shared-shell selectors are scoped to the world or the call view; list mode orders raised hands by CSS only; touch boxes reach 44px under a coarse pointer only | 81 |
| `standup-call-shared-screen-view.test.js` | `callViewFor()` matrix and thresholds (equal to the registry values); popup mode and a top-strip rail never leave the grid | 47 |
| `order-rail-responsive.test.js` | A flight only when both ends are on screen; station grouping keeps list order; order rail files stay under 200 lines | 57 |
| `visual-viewport-height.test.js` | `--app-height` while the keyboard is up; none without it; pinch zoom ignored; bad input falls back; tracking sets and removes the property | 50 |
| `world-picker-placement.test.js` | Popover above or below its button, capped to the room; left edge kept inside the window; never a negative cap | 45 |
| `rail-collapsed-decision.test.js` | No stored choice: hidden at 900px and below, shown above; legacy stored values read as shown | 24 |
| `ink-left-steps.test.js` | `inkLeftSteps()`: no reading is full, 100 - pct in 5 % steps, clamping, no churn within a step | 26 |
| `ink-level-text.test.js` | `inkText()`, `inkDetail()` (including the window basis note), `formatTokens()` | 36 |
| `transcript-usage-parse.test.js` | Context and totals per message id, ignored lines, compaction, partial lines, the 1M latch and the env override | 60 |
| `transcript-usage-reader.test.js` | Resume baseline, only observed spend reported, path and sub-agent checks, rewritten file, `/clear` | 83 |
| `court-annals-events.test.js` | Which entries a hook event gives: orders, file edits, commits, throne enter and leave, the throne question | 66 |
| `court-annals-summary.test.js` | Per-scribe counts, throne waits, rename and recall, broken lines, `endOfDay()`, the `annalsResponse()` answers, `turn` counts and `last` | 111 |
| `court-annals-text.test.js` | `formatWaited()`, `annalsCounts()`, `dayLabel()` | 28 |
| `agent-health-marks.test.js` | `applyHealthHook()` and `healthMarks()`: each mark and its threshold, the permission-wait rule, Esc clean-up, sub-agents, the repeat window, bounds | 131 |
| `agent-health-monitor.test.js` | `AgentHealthMonitor`: publishing only on change, the sweep and its transcript check, turn records split by a question, `flush()` | 101 |
| `agent-health-turn-rollup.test.js` | `turnEntry()` and `resultFromHook()` | 22 |
| `agent-health-hook-paths.test.js` | A failed call keeps the agent working; an Esc abort changes nothing; a failed `Agent` call dismisses its foreground sub-agent | 20 |
| `health-mark-text.test.js` | Mark words, icons, values and sentences in feed order; no marks for missing or malformed health; compact surfaces only while working; spoken text and title | 42 |
| `session-recap-markdown.test.js` | `scribeRecap()` and `dayRecap()`: facts, capped lists, no absolute or home paths, Markdown-safe free text, legacy summaries | 101 |
| `world-vocabulary-health-and-recap-words.test.js` | Every world has short, distinct mark words and recap words | 36 |

## Local-only (not tracked, not documented in detail)

| Path | Notes |
|---|---|
| `node_modules/` | npm install output |
| `dist/` | Production build output (gitignored; produced by `npm run build`) |
| `.idea/` | IDE project files (gitignored) |
| `.impeccable/review/`, `.impeccable/questions/`, `.impeccable/hook.cache.json` | Local design-tool state (gitignored) |
| `plans/` | Planning folder for this work; not part of the application |

## Not present

No linter or formatter configuration, no `vite.config.*`, no CI workflow, no TypeScript, no UI or end-to-end tests. There is no `docs/project-changelog.md`. See [code-standards.md](./code-standards.md) and [project-roadmap.md](./project-roadmap.md).
