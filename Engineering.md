# Implementation notes

From the DominoLab directory run `node helpers/check.mjs` and `node helpers/preview.mjs` with Node 24. No dependencies are needed for the kit. Import the MJS modules using allowJs or port them with tests to TypeScript. The kit supplies starting geometry and timing utilities. It does not contain a React app or a Rapier simulation.

## Geometry and units

```js
import {generate, size, overlap, orient, sample} from './helpers/presets.mjs'
import {pose, fallen, clock, resetProgress} from './helpers/playback.mjs'
const paths = generate('rainbow-spiral')
const bodies = paths.flat().map(tile => pose(tile, size))
const starters = paths.map(path => path[0].id)
```

- Keep editor paths in centimetres on XZ, +Y up. Local width is X and thickness Z. Yaw in radians rotates local +Z towards the next tile. pose returns the centre in metres, Euler angles, cuboid half extents and horizontal forward vector. Mesh dimensions are twice the half extents. Use one explicit collider per tile. Disable auto colliders.
- generate returns ordered arrays with unique IDs within the preset. Namespace IDs when inserting a second copy. Store source strokes independently. For open lines of length L use 1 + floor(L / (thickness + gap)) samples and reject short lines. For closed loops omit a duplicate endpoint and use at least three. Pass the same loop flag to sample and orient. For a single placement assign yaw explicitly. Scale the stroke before resampling. Check every pair after transformations with overlap for equal dimensions. Adapt the two projected radii separately for mixed sizes. Limit the combined canvas to 250 pieces.
- Infinity uses two separate lobes, avoiding intersecting colliders. Play gives the first tile of each path a simultaneous push. A manual push affects only the selected tile. Show the number of starts in multi-path layouts. Use real collisions for every subsequent fall.

## Simulation

1. Edit with one instanced bevelled mesh, shared geometry and per-instance colours. Render on demand. During play use dynamic bodies and a fixed floor. Calibrate solver tolerances for centimetre-scale bodies and test at rest before adding impulses. Keep visual and physics units consistent.
2. Apply a forward impulse above the centre of mass at around 80% height. Tune for mass and gravity. First validate 20 straight pieces. Measure whether the spiral reaches its inner end. Adjust physical parameters or path spacing if necessary. Never advance a scripted fall when a real chain stalls.
3. Use a single stepping owner. With manual Rapier stepping call clock().tick via a persistent clock instance using frame delta in seconds. Advance the world once per callback with that fixed dt. Disable automatic stepping in this case. Clamp long frames, clear the accumulator on reset, pause when hidden, and count elapsed physics steps. Do not multiply gravity to change speed.
4. Track unique IDs crossing the 60° tilt threshold using normalized quaternions and fallen(). Stop after a short quiet window across all bodies or a safety timeout with an honest partial score. Track actual fall order. Use resetProgress with vector lerp and quaternion slerp while physics is off. Snap to exact saved transforms before recreating bodies.
5. Keep per-frame movement in refs. Batch UI metrics at 5–10Hz. Debounce and cap Web Audio impact voices, create audio only after a gesture and keep muted initially. Clean up audio, observers and physics on navigation.

## Hardware budget

Target 60 FPS on an 8 GB M1 Air. Cap DPR at 1.5, share materials, allow sleeping, avoid postprocessing and keep only one active simulation. Use posters for inactive scenes. Lower DPR and shadow resolution before reducing physics accuracy. If WebGL fails, preserve the gallery, show plan views and explain why 3D is unavailable. Report measured devices separately from targets.
