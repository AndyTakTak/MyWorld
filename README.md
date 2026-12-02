# Drogi Pogranicza / MyWorld

0.4.2-preview • A small transport game set in a fictional Eastern European countryside, 1989.

Independent experimental adaptation of [The Golden Line](https://github.com/StarKnightt/golden-line) by Prasenjit Nayak (MIT). The original repository is not modified. MyWorld restores the original Golden Line terrain, structures, vegetation, water, sky, railway, train and effects. Roads and gameplay are overlays, not a replacement landscape.

## Controls

- Click Start and use the mouse to look.
- WASD: move in any direction.
- Shift: run.
- Space: jump.
- Escape: release mouse and pause movement.
- T: change time of day.
- R: reset to spawn.
- H: toggle HUD.
- Mouse sensitivity slider in the pause menu.

## 0.4.2: original landscape restored

User correction: the 0.4.x replacement models lost the original look. Restore the pinned Golden Line generator, original terrain renderer, trees, grass, towns, bridges, water, railway, train and steam/bird effects. No changes to upstream source. Two parallel meandering roads on the sun side of the railway and connecting roads every 600 m use the original terrain height. Only tree scale/grass density directly in the road strip is suppressed in streamed data. Decks rise above water and uneven ground; road grading and structures are preliminary. The improved 0.4.1 car physics, map, walking, flight and economy are retained. The original north/south corridor bounds are restored; a true unlimited 2D extension of the original engine is not implemented. Version-3 saves required. Old 0.4.1 code is recoverable via Git history. CPU tests and bundling do not confirm visual GPU quality.

## 0.4.1: polish and consistency (superseded landscape)

Keeps the 0.4.0 world and road coordinates and version-2 save format. Adds textured terrain and asphalt, consistent normals at tile seams, more clustered trees, shrubs and nearby grass, smoother road mesh sampling and crossing decks. Railway crossings have animated barriers, flashing warning lamps, a shared periodic train schedule, map markers and entry blocking while closed. Cars already on the crossing can leave; full vehicle/train impact physics are not simulated. Revised force model uses vehicle mass, gear ratios, torque curve, aerodynamic drag, rolling resistance and grip. Four terrain contact samples feed wheel offsets, pitch and roll springs. First-person cabin retains pillars and roof; windows are hidden in that mode for visibility. Added rail, road and vehicle tests. Graphics and physics remain approximations, not full Golden Line visual parity or a rigid-body simulator. Actual GPU playtest still required.

## 0.4.0: independent 2D world, railway and car dynamics

The old corridor generator is replaced by a deterministic X/Z terrain grid with 512 m square streamed tiles, connected curved north/south and east/west roads, forests, hills and water. The original Golden Line locomotive, tender and five coaches are retained through the original train module on an independent railway. Nearby northbound services move automatically at 14 m/s, selected from a periodic schedule. Railway crossings are not yet signalled or collision-protected. The original atmosphere, lighting and WebGPU pipeline are retained, but terrain/vegetation are new simplified geometry, not the original cinematic landscape.

The improved sedan has a chamfered body, separate trim, dashboard and cabin details, rolling/steering wheels and visual body pitch/roll. Force-inspired bicycle model: automatic gears, estimated RPM, speed-dependent steering, drag, grade, surface grip, braking and lateral slip. Trunk collision and deep water prevent driving through obstacles. Suspension is visual/approximate, no full rigid-body physics or actual gearbox simulation. M map draws the 2D road grid and separate rail line; orange line indicates destination direction (not pathfinding). Saves use version 2 due to different geography; old 0.3.x saves are rejected. The existing transport, trade and fuel loop remains. CI includes deterministic world, tile, road, rail and vehicle tests. GPU rendering and driving feel must be playtested.

## 0.3.1: world map

M opens a full-screen interactive map and pauses movement. Drag to pan, mouse wheel or +/− to zoom, My position to center, Full route to fit the service stops and player. M or Return resumes; Escape returns to pause menu. Terrain and water are coarse samples of the original deterministic generator; roads, player, car, detached camera and active delivery destination use absolute coordinates. The highlighted route follows the current road corridor, not a pathfinding algorithm. Three projection/zoom tests added; browser interaction still needs playtesting.

## 0.3.0: first playable transport loop

Based on the [Drogi Pogranicza concept](https://app.notion.com/p/4143f32794fb81f8ba03d47535dfab37). Brzeziny and Kamienica are two fixed service stops with a generated road on the former railway formation. The route retains legacy bridge/tunnel structures. Start with a used sedan and 40 fictional crowns. Stop within 20 m of a service point with the car nearby. J accepts/delivers a transport job, B buys fuel, N repairs, 1 buys a crate, 2 sells it. K saves locally; the pause menu can load local saves or export/import JSON. The seed and generator version are fixed; the save contains player, car and economy state. Fuel and wear change with travel. R resets position with emergency minimum fuel/condition only when stranded. F still enables free camera without moving the player.

This is an experimental web build, not a Unity port. Two service stops (not full autonomous settlements), one currency, a single procedural road corridor, simplified economy and vehicle physics. No NPC traffic, border checks, AI events, evolving towns, full collisions or road network yet. Six new economy tests plus existing vehicle and flight tests are part of CI. Browser playtesting required.

## 0.2.1 free camera

Press F to detach the camera from the player or car, F again to return to the original location and view. WASD flies along the view direction, Space rises, Ctrl descends. Shift boosts from 20 m/s (72 km/h) to 180 m/s (648 km/h). Movement is normalized and independent of frame rate; player/vehicle movement pauses while flying (the car stops on entry). World streaming and floating origin follow the camera, with terrain corridor and altitude limits (up to 1.8 km above terrain). No full infinite 2D world or teleportation of the player. Five CPU tests cover flight movement. GPU and high-speed streaming need playtesting.

## 0.2.0 vehicle preview

A small procedural sedan is parked next to spawn. Walk within 4.5 m and press E to enter. W accelerates, S brakes/reverses, A/D steer, Space brakes, C switches between chase and first-person camera. Stop to exit with E. R resets both player and vehicle. The model includes turning/rolling wheels, simple exterior and basic dashboard. The kinematic bicycle model has acceleration, braking, drag, forward/reverse speed caps (90 km/h / 22 km/h) and terrain/water restrictions. It is not a suspension or rigid-body simulation; full collisions with buildings and trees are still missing. Six CPU tests cover vehicle behavior. Browser rendering and driving feel require hardware testing.

## 0.1.1 camera fix

Raw pointer input when supported, independent yaw/pitch, bounded pitch, reduced adjustable sensitivity, time-based camera smoothing and small physics substeps to reduce view-dependent changes in perceived speed. Browser/GPU confirmation pending.

## Build locally

Requires Git, Node.js 22.12+ and npm, a current Chromium browser with hardware accelerated WebGPU, and internet for the first build.

```sh
npm run build
npm run serve
```

Open http://localhost:4173. The build downloads the pinned upstream snapshot, overlays MyWorld files and produces `dist/index.html`, a self-contained HTML page. You can also try opening that HTML file directly in Chrome/Edge. The GitHub Actions build uploads the same file as an artifact when the build succeeds.

## Architecture and limitations

As of 0.4.2 the original corridor generator is restored to preserve the visuals. Two-dimensional expansion of the original scenery remains future work; no generic replacement trees or terrain are rendered. Road network is a preliminary pair of connected lanes, not yet a full region-wide road hierarchy. Terrain following, water/slope limits and jumping are preliminary; building and tree collisions are not implemented. No claim is made that the graphics or FPS match the upstream camera benchmark from a pedestrian viewpoint.

The upstream renderer is retained instead of recreating its visual quality from scratch. Source is pinned in `scripts/build.mjs`, while MyWorld's source is under `walk/`. The build copies the original MIT license; see LICENSE. No runtime requests for textures/models are needed by the built page.

Status: initial prototype, browser/GPU validation still required. 
