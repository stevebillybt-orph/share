# Yamada Motion Manga · R03 — Depth motion

A first-panel 2.5D motion study, extending R02 without changing the original.
The original ink artwork is cut into the distant city, near balcony and
laundry, printed frame, Yamada, pinned handkerchief, smoke and motion lines.
The hidden city plate is AI-completed. Artwork and text remain pinned to
their intended layers.

- **Drift:** gentle eight-second camera drift/dolly loop.
- **Push-in:** stronger perspective dolly and parallax.
- **Locked:** no automated camera movement; wind and figure micro-motion remain.
- **Depth:** 0–150% strength (65% default). Drag the artwork to steer the camera.
- **Wind:** handkerchief and smoke motion. Layer inspection and original view
  are available for comparison.

The renderer uses calibrated perspective projection of flat layers at
distinct virtual distances, drawn in Three.js; this is not volumetric 3D.
Canvas 2D fallback uses the same projection and cloth deformation. The
printed frame stays screen-locked. The site runs with local assets and no
runtime CDN dependency.

To rebuild the bundle locally: install `three` and `esbuild`, then
`npx esbuild engine-src.js --bundle --minify --format=iife --target=es2022 --outfile=engine.js`.
The layer authoring masks are preserved in `build/layers.html`; the original
image and clean-plate generation outputs are authoring inputs, not runtime
dependencies. Three.js license: THREE-LICENSE.txt.
