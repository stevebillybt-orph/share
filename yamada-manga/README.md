# Yamada Motion Manga R01

20-second motion manga built in Three.js with the original 1024 × 1536 artwork. Static host: serve this directory. No CDN or AI service required.

- `index.html`: reader interface
- `engine.js`: self-contained production bundle
- `engine-src.js`: editable Three.js source
- `manga.webp`: original comic

To rebuild using Three.js and esbuild, install both locally then run `npx esbuild engine-src.js --bundle --minify --format=iife --target=es2022 --outfile=engine.js`.

The current animation is UV deformation of the flattened comic, not independently segmented animation layers. Motion amount and original page comparison are available in the reader.
