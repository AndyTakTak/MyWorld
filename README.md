# MyWorld

0.2.1-preview • A first-person walk and drive through an endless European countryside.

Independent experimental adaptation of [The Golden Line](https://github.com/StarKnightt/golden-line) by Prasenjit Nayak (MIT). The original repository is not modified. MyWorld retains its WebGPU terrain, atmosphere, vegetation, water and landscape structures, but replaces the train, cinematic camera, train audio and steam with a player-controlled camera.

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

The original procedural terrain is an endless northward corridor, not an unrestricted infinite 2D world. This preview lets you explore laterally within the generated terrain corridor, and walk back to a safe lower boundary. Original tracks and railway buildings remain as part of the landscape; no locomotive is rendered. Vegetation detail is optimized for the original railway corridor. Terrain following, water/slope limits and jumping are preliminary; building and tree collisions are not implemented. No claim is made that the graphics or FPS match the upstream camera benchmark from a pedestrian viewpoint.

The upstream renderer is retained instead of recreating its visual quality from scratch. Source is pinned in `scripts/build.mjs`, while MyWorld's source is under `walk/`. The build copies the original MIT license; see LICENSE. No runtime requests for textures/models are needed by the built page.

Status: initial prototype, browser/GPU validation still required. 
