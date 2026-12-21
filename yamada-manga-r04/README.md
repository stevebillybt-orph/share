# Yamada · Motion Manga R04
Full-page, four-panel motion manga prototype based on R03. The original artwork is retained. The assets use exact cutouts from the uploaded source and AI-completed clean plates; minor linework differences can become visible at strong parallax.

## Playback (21.2 s)
- 0–5.5 s — Morning: drifting camera, figure breath, handkerchief mesh driven by wind, smoke.
- 5.5–11.0 s — Inspection: lateral dolly, subtle worker nod, six separately moving clouds.
- 11.0–14.2 s — Rejected: anticipation and short snap push-in, attached stamp/fist, cloud squash, hold.
- 14.2–21.2 s — Mirror: slow pull-back, foreground figure lean, reflection micro-breath and floating puffs, fixed speech bubble.

Film shows one isolated panel at a time. Full page keeps all original printed frames and animates the current panel in place; inactive panels stay static. Original shows the unanimated artwork. Use the progress timeline, shot cards, depth/micro motion sliders and loop option. The current panel layer assets are inspectable.

Three.js renders perspective-projected 2.5D planes with per-panel camera curves, cutout sprites, and mesh deformation for the cloth and smoke. Canvas fallback uses the same transforms and deformations. No runtime CDN, audio or generative API dependency. This is not a full 3D rig or a frame-by-frame animation.

## Authoring
Source `engine-src.js` uses `meta.js` (authored panel layer coordinates). `build/layers.html` holds masks and clean-plate compositing recipe for panels 2–4. R03 layers are reused for panel 1. The source image is included as `assets/page.webp`; generated clean plate is an authoring input only.
Rebuild with `npm install three esbuild`, then `npx esbuild engine-src.js --bundle --minify --format=iife --target=es2022 --outfile=engine.js`.
