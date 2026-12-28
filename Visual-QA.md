# Visual and interaction acceptance

## Review before component reuse

- Capture 1440×900 and 390×844 after fonts load. Review the hero at rest, mid-collapse and reset, one gallery row and the editor. Fix alignment, camera framing and clipping before adding remaining pages.
- Check desktop 1200px content, 32px gutters where space permits, 96px chapters, 24px gaps, 32px tile padding, 20px corners. A four-unit grid yields 282px singles and 588px doubles. Align card titles despite different preview shapes. Keep the CTA halo soft and local.
- Check 76/76px Newsreader 500 and Inter rather than browser fallback. Inspect descenders, optical centring, awkward wraps and counter jitter. Use 44–48px phone display type, 18px gutters and 56px chapter gaps. Keep a tappable start and the first tile visible without scrolling.
- Inspect contact shadows, bevels, light direction and floor edge. No floating tiles, harsh specular spots, aliasing, clipped shadows, z-fighting or thumbnail mismatches. Keep colours legible on the grey floor, especially Monochrome.

## Motion and access

- Budget 150ms button feedback, 250ms card and panel transitions, 600–900ms camera moves, 120–200ms per-piece placement with overlapping starts, 500–900ms palette sweep and 800–1500ms total reset. No idle camera drift. Reduced motion means stationary camera, instant resets and no autoplay. Keep user-triggered physics and pause available.
- Inspect 320, 390, 768, 1024, 1280 and 1440px. Gallery changes 3/2/1. On phones use a bottom tool strip, collapsible properties sheet, safe-area padding and compact playback. Verify one-finger drawing, two-finger navigation, pointer cancellation and no accidental marks on pinch. Keep page scrolling usable outside editor.
- Give icon controls labels, visible focus and 44px touch targets. Provide keyboard placement via nudging and confirm, accessible sliders and a text summary. Test sound opt-in, mute and Escape. No shortcut should intercept project-name typing.

## Functional evidence

- Run helper checks. Test rest stability for 5s, launch all 12 layouts three times and record fallen/total, duration and first stall. Prioritise a repeatable 120/120 hero. Compare 0.25× and 2× outcomes. Verify manual pushes, pause, interrupted follow and 10 reset cycles without drift.
- Exercise sliders at both extremes, empty canvas, undo/redo, quota, overlap rejection, palette handoff, preset replacement, reload, invalid storage and the spacing experiment. Test route reloads from served static output.
- Run typecheck, lint, tests and production build. Inspect console, network, frame timing and memory on 40, 120 and 250 pieces. Check idle rendering after route changes. Include screenshots, tested hardware, regressions and any unverified targets.
