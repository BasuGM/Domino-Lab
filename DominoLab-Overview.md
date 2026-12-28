# DominoLab

**One little push. A spectacular mess.**

A browser toy with three routes. Visitors can topple a rainbow spiral immediately, draw their own path and remix twelve arrangements. A successful first visit ends with a second push.

## Product boundaries

Build a static Next.js App Router site in TypeScript. Use React Three Fiber, Three.js, Drei as needed, React Three Rapier, Zustand or a small reducer and CSS or Motion for UI transitions. Keep it local, account-free and responsive on an 8 GB M1 Air. No backend, external APIs, separate physics page, video export or project manager. Save one editable workspace locally. Keep rendering and physics client-side with a useful pre-rendered poster while loading.

## Art direction

Follow DESIGN-sketch.md. Let saturated dominoes carry the colour on #f5f5f5. Give each tile softly bevelled edges, a matte plastic finish and an unmarked face. Light from upper left with a broad key and diffuse fill. A soft contact shadow should anchor every tile without outlining it. Blend the horizonless studio floor into the page. No enclosing hero card, numbered pips or background gradient competing with the scene.

Use the reference's licensed Reckless if supplied, otherwise self-host Newsreader 500 and Inter Variable locally. Set the desktop hero to 76/76px at −1.5px tracking, section titles to 44/48px at −1px, card titles to 24/32px and body to 16/24px. Check actual baselines after fonts load. Use Inter tabular numerals for counters. Start with helpers/base.css and bind --newsreader and --inter. Keep the original guide with its attribution intact.

## Home · /

Use a centred 1200px content column inside a 1400px frame with 32px gutters. Place the three-tilted-tile logo and DominoLab wordmark at left in an 80px header, Home, Playground and Gallery in the middle, and sound and Start building at right. Use a compact quiet nav action when the hero already has the glossy halo. Hover or focus topples and restores the logo once.

1. **Play immediately.** A small peach capsule reads “An interactive physics playground”. Centre the two-line headline, break after “push.” and follow with “Draw a path, pick your colours and see how far one push can go.” Give Knock them over a glossy black pill with a restrained four-colour halo. Open playground is secondary. Fit the spiral and starting tile into the first viewport, using a tighter top margin on short screens. The 120-piece Rainbow Spiral is the hero. Mark the outer start with a fine hand-drawn arrow and “Give it a push.” Hide the annotation once playing. A tile click pushes that piece. The primary button launches the arrangement. Offer replay, slow motion and a switch between Spiral, Double Wave and Starburst. Keep the final state visible until replay or reset. Carry the selected layout into the editor.
2. **Small pieces. Big ideas.** Use white 20px-radius cards with 32px padding and 24px gaps. First row spans 2/1/1 columns for Rainbow Spiral, Heart and Infinity. Second spans 1/1/2 for Flower, Concentric Circles and Double Wave. Show a rendered image, serif title, actual count and arrow. A small zoom on focus or hover stays inside the frame. Link each card directly to its preset and finish with Explore all 12.
3. **From a line to a chain reaction.** Three equal cards demonstrate drawing, changing colour and pushing with lightweight SVG sequences. Show a guide stroke filling with tiles, a travelling colour change and a side-on fall. Run once when visible.
4. **How far is too far?** One white panel with height and clear-gap sliders at left and 15 side-on dominoes at right. Test and Reset. Lock edits during a trial or reset it on change. Show actual fallen count, simulated duration and percentage. Mark where the chain stopped. Avoid claiming a cause from a partial result. Suggest a smaller gap or greater height. Reuse the simulation engine.
5. **Find your colours.** Put 30 pieces on a shallow arc above eight named swatches. Animate a 500–900ms colour wave. Use this palette opens the playground with the chosen palette. Provide a visible selection mark and an accessible name.
6. **Your turn to make a mess.** Frame the closing CTA with a curved domino trail. Keep the footer to navigation, sound and a confirmed reset of the saved workspace.

## Playground · /playground

Use 100dvh with a compact 64px bar above a full-bleed canvas. Keep editing and viewing distinct. The bar has logo, editable name, undo, redo, restore, Gallery, sound and Play. Use one shared playback state for top bar and dock.

- **Create.** Float a 56px toolbar at left. Select V, Draw P, Line L, Shapes S, Eraser E, Push T. Ignore shortcuts in text fields. Black active tool, white glyph, keyboard tooltip. Shapes opens Circle, Spiral, Wave, Heart, Star and Infinity. Reuse the supplied curves, with a rounded five-point radial star for Star. Preview scale and position before commit. Start a fresh workspace with 40 pieces on a gentle curve.
- **Draw.** Move overhead, raycast to the floor, filter jitter, resample by distance and show translucent previews with tangent alignment. Reject a zero-length stroke. Highlight collisions and quota excess before commit. Save one undo action per gesture. Select or rotate a tile, move a path, delete, undo and redo. Erasing a middle piece splits the path. Provide explicit zoom, fit, grid and camera buttons.
- **Style.** A 280px collapsible right panel groups eight palettes, solid, gradient, alternating and custom colour. Offer paired sliders and number inputs for height 2–6cm, width 1–3cm, thickness 0.3–1cm and clear gap 0.5–6cm. Changing spacing resamples the original centreline. Collapse physics by default with gravity 0.2–2× and friction 0–1. Show count, path count and length. Confirm Clear.
- **Watch.** A 56px floating dock holds reset, play/pause, speed, camera and sound. Offer 0.25×, 0.5×, 1× and 2×. Show fallen/total, simulation seconds and percentage. Isometric is default, top-down is orthographic, cinematic follows recent impacts with damping. Cancel follow on user orbit. Fit all branches for simultaneous chains. Finish with the real result, Replay, Edit and Try slow motion.
- **Recover.** Keep a pristine edit snapshot. Pause locks the scene. Reset disables physics, interpolates transforms in reverse order and restores exact starting poses. Replay resets then relaunches. Persist a versioned edit snapshot after changes, never transient body poses. Validate finite values, counts and dimensions on restore. Continue in memory on storage failure. Confirm before replacing a modified workspace with a preset.

## Gallery · /gallery

“A little inspiration.” over a brief invitation and Surprise me. Filter All, Geometric, Organic or Patterns. Sort featured, count or name. Use three columns, then two, then one. Each card has a 4:3 preview, name, count, swatches and keyboard-accessible Remix link. Use /playground?preset=rainbow-spiral&palette=Rainbow as the handoff pattern. Validate query values. A saved scene should survive reload without repeated preset imports. Return to the same gallery filter and position.

Use helpers/presets.mjs as the catalog. Preset-Sheet.svg shows actual generated footprints at individual scales. Render final 3D thumbnails from the same transforms, using one shared renderer or precomputed images.

| Arrangement | Pieces | Simultaneous starts on Play |
| --- | ---: | ---: |
| The First Push | 20 | 1 |
| Rainbow Spiral | 120 | 1 |
| Sine Wave | 60 | 1 |
| Heart | 80 | 1 |
| Concentric Circles | 120 | 3 |
| Double Wave | 100 | 2 |
| Infinity | 100 | 2 |
| Starburst | 120 | 12 |
| Butterfly | 140 | 4 |
| Maze | 150 | 1 |
| Flower | 160 | 1 |
| Grand Finale | 200 | 8 |

## Build sequence

Read Engineering.md and Visual-QA.md before implementation. First prove one line, then the hero spiral, one gallery card and the desktop and phone editor frame. Review screenshots and tune the look before scaling. Finish editing, all presets, homepage experiments, gallery, persistence and quality controls. Deliver static output, run instructions, measurements and remaining limitations.
