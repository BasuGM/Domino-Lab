# Build DominoLab

Implement the complete frontend-only DominoLab in this workspace using Next.js App Router, TypeScript, React Three Fiber and Rapier. Preserve unrelated files. Deliver exactly /, /playground and /gallery as a static export. Keep going through implementation and QA.

Read DominoLab-Overview.md for product behaviour, DESIGN-sketch.md for visual rules, Engineering.md for physics and Visual-QA.md for acceptance. Inspect Preset-Sheet.svg. Use helpers/base.css, helpers/presets.mjs and helpers/playback.mjs as starting code. Run node helpers/check.mjs before integration and after changes. Regenerate the sheet with node helpers/preview.mjs after geometry changes.

**Treat visual polish as a release requirement.** Build a working 20-piece line first, then the playable 120-piece Rainbow Spiral hero, one bento row and the editor frame. Inspect actual screenshots at 1440×900 and 390×844. Refine whitespace, card padding, text baselines, line breaks, camera composition, lighting and animation timing before reusing components. Continue without waiting for approval.

Follow the Sketch guide closely. Use self-hosted Newsreader 500 unless licensed Reckless is available, plus Inter Variable. Check 76/76px desktop display type, 44–48px phone headings, 1200px content width, 32px desktop gutters and card padding, 96px section rhythm, 24px gaps and 20px corners. Use soft grey, white cards and a glossy black action with a restrained pastel halo. Let the matte bevelled dominoes provide the colour. Make the studio floor seamless, with soft shadows and crisp edges.

Polish drawing previews, colour ripple, camera follow, collision feedback and staggered reset. Respect reduced motion. Use real rigid-body collisions and measured results. Validate every preset in Rapier, including simultaneous starts on disconnected paths. Geometry checks alone cannot prove a successful cascade.

Complete all 12 arrangements, eight palettes, six tools, three cameras, four speeds, spacing demo, local save and mobile controls. Generate faithful thumbnails, keep only one active simulation and optimise for an 8 GB M1 Air. Verify the production export, deep links, keyboard and touch flows. Inspect final screenshots, repair defects and provide run instructions, test evidence and honest performance limitations.
