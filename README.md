# DominoLab

![Node.js 22](https://img.shields.io/badge/Node.js-22-43853D?logo=nodedotjs&logoColor=white)
![Next.js 15](https://img.shields.io/badge/Next.js-15-111827?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)
![TypeScript 5](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Three.js & R3F](https://img.shields.io/badge/Three.js-R3F-000000?logo=threedotjs&logoColor=white)
![Rapier 3D](https://img.shields.io/badge/Rapier_3D-WASM-E85D04)
![Zustand 5](https://img.shields.io/badge/Zustand-5-443E38)
[![Next.js CI](https://github.com/BasuGM/Domino-Lab/actions/workflows/nextjs.yml/badge.svg)](https://github.com/BasuGM/Domino-Lab/actions/workflows/nextjs.yml)
[![Live Demo](https://img.shields.io/badge/Live-GitHub_Pages-151515)](https://basugm.github.io/Domino-Lab/)

**One little push. A spectacular mess.** DominoLab is a frontend-only, account-free 3D domino physics playground powered by real rigid-body collisions in WebAssembly.

- **Push and watch.** Topple a 120-piece Rainbow Spiral right on the landing page, click any standing tile to start a chain reaction, scrub between `0.25×` and `2×` playback speed, and watch a staggered reverse reset stand every domino back up.
- **Draw and sculpt.** Sketch freehand curves, snap straight lines, drop six procedural shapes, erase segments with automatic path splitting, recolour across eight curated matte palettes, and tune tile geometry and physics live.
- **Experiment and remix.** Test tipping distances in a 15-piece side-on Rapier spacing lab, preview colour waves across an arc of 30 bevelled tiles, and remix any of twelve physics-validated arrangements from the Gallery.

![DominoLab home page showing the interactive 120-piece Rainbow Spiral hero in a seamless matte studio](docs/images/hero.jpg)

**Home.** The studio hero opens directly into an interactive 120-piece Rainbow Spiral with a static poster transition, slow-motion toggle, and instant preset switching between Spiral, Double Wave, and Starburst.

---

## Quick start

Use Node.js 22 or later.

```sh
npm ci
npm run dev
```

Open [DominoLab in development](http://localhost:3000). Build and preview the production static export locally with:

```sh
npm run build
npm run start
```

The build writes a fully static bundle to `out/` with three trailing-slash routes (`/`, `/playground/`, `/gallery/`). Self-hosted **Newsreader 500** and **Inter Variable** fonts, pre-rendered 3D studio thumbnails, and the Rapier WASM physics engine are all bundled locally with zero external runtime network requests.

---

## Screens

![DominoLab 3D Playground in isometric view displaying the 120-piece Rainbow Spiral with floating tool rail, watch dock, and right-hand style panel](docs/images/playground.jpg)

**Playground (Isometric Studio).** Six creation and inspection tools (`Select V`, `Draw P`, `Line L`, `Shapes S`, `Eraser E`, `Push T`) sit in a minimal left rail, paired with a bottom watch dock (`0.25×`–`2×` speeds, `Iso` / `Top` / `Follow` cameras, live fallen telemetry) and a collapsible right-hand Style & Physics panel.

![DominoLab 3D Playground in true orthographic top-down blueprint mode showing the Heart arrangement in the Candy palette](docs/images/playground-top.jpg)

**Playground (Top-Down Orthographic).** Switch to true orthographic projection for distortion-free curve sketching, gap inspection, and precise tile editing before returning to Isometric or damped Cinematic follow view.

![DominoLab Gallery displaying 12 pre-rendered 3D studio arrangements with category filters and palette swatches](docs/images/gallery.jpg)

**Gallery.** Browse all twelve Rapier-validated arrangements — from the 20-piece *The First Push* to the 200-piece multi-branch *Grand Finale* — with persistent category filtering (`Geometric`, `Organic`, `Patterns`), sorting, Surprise Me selection, and one-click Remix into the Playground.

![Physics Spacing Lab showing 15 side-on dominoes where a 5.4 cm gap causes the chain to stall before piece #3](docs/images/physics-lab.jpg)

**Physics Spacing Lab.** Adjust tile height (`2.0–6.0 cm`) and clear gap (`0.6–5.6 cm`) and run a real Rapier rigid-body trial across 15 side-on dominoes. Partial cascades report the exact stall point and highlight the stopped tile rather than faking a fall.

![Colour Studio showing 30 matte bevelled dominoes on a shallow arc coloured in the Sunset palette with eight selectable swatches](docs/images/colour-studio.jpg)

**Colour Studio.** Compare all eight palettes (*Rainbow*, *Sunset*, *Ocean*, *Candy*, *Citrus*, *Forest*, *Aurora*, *Monochrome*) with a travelling colour ripple and carry the chosen palette straight into the Playground.

---

## Technology stack

| Layer | Technologies | Role in DominoLab |
| --- | --- | --- |
| **Application framework** | Next.js 15 (App Router, Static Export), React 19 | Prerendered static routes (`/`, `/playground/`, `/gallery/`) with `next/dynamic` lazy loading for 3D/WASM bundles |
| **Language & styling** | TypeScript 5, Custom CSS Design System (`helpers/base.css`) | Strict type checking, responsive desktop/mobile layout tokens, and self-hosted `Newsreader 500` & `Inter Variable` |
| **3D rendering** | Three.js, React Three Fiber 9, `@react-three/drei` | Single-`InstancedMesh` bevelled domino geometry, procedural `Lightformer` studio environment, PCF soft shadows, orthographic & follow cameras |
| **Rigid-body physics** | Rapier 3D (`@react-three/rapier`, `@dimforge/rapier3d-compat`) | Centimetre-calibrated deterministic 120 Hz fixed-timestep WASM rigid-body simulation with CCD and manual stepping |
| **State & persistence** | Zustand 5, Web Storage API (`localStorage`) | Single active simulation lock, undo/redo history, pristine reset snapshots, and versioned schema-validated workspace persistence |
| **Procedural audio** | Web Audio API (`src/lib/audio.ts`) | Synthesised matte acrylic clack collisions with velocity scaling, cooldown throttling, and muted-by-default gesture unlock |
| **Quality & delivery** | ESLint 9, Node Test Runner (`tsx`), Playwright, GitHub Actions, GitHub Pages | Geometry & overlap checks, headless Rapier cascade validation, zero-external-request E2E suite, and automated Pages deployment |

---

## Architecture

### Application and rendering overview

Only one WebGL / Rapier simulation is allowed to run at any moment. The Home Hero and Spacing Lab coordinate via `activeSimOwner` and `IntersectionObserver`, while the 3D engine and Rapier WASM module are code-split out of the initial route payload behind a zero-layout-shift static poster.

```mermaid
flowchart TB
  subgraph Routes["Next.js 15 Static Export (App Router)"]
    Home["/ (Home)<br/>Hero · Bento · How It Works · Physics Lab · Colour Studio"]
    Playground["/playground/<br/>Interactive 3D Studio Editor"]
    Gallery["/gallery/<br/>12 Arrangements · Filters · Deep Links"]
  end

  subgraph State["Client State & Persistence"]
    Store["Zustand Store (useDominoStore)<br/>activeSimOwner · Undo/Redo · Pristine Snapshot"]
    Storage["localStorage (dominolab:workspace:v1)<br/>Schema Validation & Corruption Recovery"]
    Bridge["Presets & Geometry Bridge<br/>helpers/presets.mjs · SAT Overlap · Path Split"]
  end

  subgraph Engine["Lazy-Loaded 3D & Physics Runtime"]
    R3F["React Three Fiber Canvas<br/>Single InstancedMesh · Studio Lightformers"]
    Rapier["Rapier 3D WASM<br/>Manually Stepped Fixed 120 Hz Solver + CCD"]
    Audio["Web Audio Synthesizer<br/>Throttled Velocity-Scaled Clacks"]
  end

  Home --> Store
  Playground --> Store
  Gallery --> Storage
  Store <--> Storage
  Store --> Bridge
  Bridge --> R3F
  Store --> R3F
  R3F <--> Rapier
  Rapier --> Audio
```

### Fixed-timestep physics and playback lifecycle

Physics stepping is decoupled from display refresh rates (`dt = 1/120 s`). The canvas runs `frameloop="demand"` while idle, paused, or settled, and switches to `frameloop="always"` during active cascades, colour ripples, and staggered reverse resets.

```mermaid
stateDiagram-v2
  [*] --> Idle: Pristine snapshot loaded
  Idle --> Playing: Push starter(s) or click tile
  Playing --> Paused: Pause / tab hidden / sim owner change
  Paused --> Playing: Resume
  Playing --> Finished: All tiles settled or max duration reached
  Playing --> Resetting: Reset requested
  Paused --> Resetting: Reset requested
  Finished --> Resetting: Reset or Replay
  Resetting --> Idle: Reverse-order staggered stand-up complete
  Resetting --> Playing: Auto-play after Replay reset
```

### Interactive drawing-to-physics pipeline

Freehand strokes, lines, and geometric shapes pass through a deterministic pipeline before committing to the scene so tiles never interpenetrate or exceed the 250-piece budget.

```mermaid
flowchart LR
  Input["Pointer Raycast<br/>on Floor Plane"] --> Jitter["Stroke Jitter Filter<br/>(min step spacing)"]
  Jitter --> Resample["Arc-Length Resampling<br/>(thickness + clear gap)"]
  Resample --> Tangent["Tangent & Yaw<br/>Alignment"]
  Tangent --> SAT["2D SAT Overlap Check<br/>& 250-Piece Quota"]
  SAT --> Commit["Commit to Zustand<br/>+ Push Undo Stack"]
  Commit --> Sync["Sync InstancedMesh<br/>& Rapier CuboidColliders"]
```

---

## Physics calibration and validation

All twelve catalog arrangements are validated directly in headless Rapier 3D (`npm run validate:physics`) rather than relying on geometry checks alone:

- **Centimetre-scale solver:** `lengthUnit = 0.04`, `dt = 1/120 s`, `numSolverIterations = 8`, `numInternalPgsIterations = 2`, `ccd = true`, `friction = 0.58`, `floorFriction = 0.85`, `restitution = 0.16`.
- **5-second rest stability:** All 12 presets stand upright with `0/N` unintended falls (`<= 0.13 mm` max drift).
- **Real rigid-body cascades:** 36/36 multi-trial runs achieve 100% completion across single-start curves and multi-start disconnected paths (*Concentric Circles*, *Double Wave*, *Starburst*, *Butterfly*, *Grand Finale*).
- **Reset fidelity:** 10 consecutive topple-and-reset cycles return to `0.000000 m` positional drift.
- **Speed parity:** `0.25×` and `2.0×` playback speeds advance the exact same fixed `1/120 s` solver ticks, producing identical outcomes.

---

## Verification

```sh
npm run check:helpers
npm run lint
npm run typecheck
npm test
npm run validate:physics
npm run build
npx playwright install chromium
npm run test:e2e
```

`npm run test:e2e` serves only `out/` on loopback, blocks and asserts zero external network requests, verifies self-hosted fonts and zero console/page errors, checks horizontal overflow across `320px`, `390px`, `768px`, `1024px`, `1280px`, and `1440px`, tests corrupt `localStorage` recovery, keyboard shortcut isolation inside text fields, preset replacement confirmation, Gallery filter persistence, and `prefers-reduced-motion`.

---

## GitHub Actions and Pages

[Next.js CI](.github/workflows/nextjs.yml) runs preset helper checks, ESLint, TypeScript checks, unit tests, headless Rapier physics validation, the static export build, and Chromium E2E tests on pushes and pull requests to `main`. It verifies both origin-root (`""`) and GitHub Pages project-path (`/Domino-Lab`) builds.

[Deploy DominoLab to Pages](.github/workflows/pages.yml) builds `out/` using GitHub Pages' configured `base_path` and deploys it to the `github-pages` environment on pushes to `main` (or manual `workflow_dispatch`).

To preview the project-path static export locally:

```sh
NEXT_PUBLIC_BASE_PATH=/Domino-Lab npm run build
NEXT_PUBLIC_BASE_PATH=/Domino-Lab npm run test:e2e
```

---

## Project structure

```text
├── .github/workflows/   # Next.js CI (origin + Pages matrix) & GitHub Pages deployment
├── docs/images/         # High-DPI README screenshots
├── helpers/             # Base CSS tokens, preset/palette definitions, geometry & preview scripts
├── public/
│   ├── assets/          # Brand SVG favicon (dominolab.svg)
│   └── thumbnails/      # 12 pre-rendered 4:3 3D studio arrangement PNGs
├── scripts/             # Headless Rapier validator, 3D thumbnail generator, Playwright QA suite
├── src/
│   ├── app/             # App Router routes (/, /playground/, /gallery/), fonts, globals.css
│   ├── components/      # Home sections, Playground editor, Gallery, and R3F/Rapier canvas
│   ├── lib/             # Physics calibration, presets bridge, storage validation, audio, paths
│   └── store/           # Zustand workspace, undo/redo, playback, and active-sim-owner store
└── tests/               # Core domain & geometry unit tests
```

## Notes and attribution

- Visual design tokens and studio aesthetics follow [DESIGN-sketch.md](DESIGN-sketch.md) (see file for design system attribution).
- Self-hosted **Newsreader 500** and **Inter Variable** fonts are bundled in `src/app/fonts/`.
