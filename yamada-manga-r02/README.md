# Yamada Motion Manga R02
First panel, independently layered. The original character, handkerchief, smoke ink, motion marks and original title are extracted from the supplied manga. A separate AI-generated clean plate reconstructs the original hidden environment. This is not a full-panel UV warp.

The motion uses a pinned, subdivided cloth mesh and independent ink smoke deformation in Three.js, with a Canvas 2D triangle renderer as a fallback. Wind drives a repeatable procedural cloth movement; this is not a full physically simulated fabric solver. Layer isolation, separation, static original and detail view are available.

Serve this directory as a static site. The production engine bundle has no external CDN dependency. Editable source imports three.js; to rebuild locally install Three.js and esbuild, then:
`npx esbuild engine-src.js --bundle --minify --format=iife --target=es2022 --outfile=engine.js`

The reconstructed background has small variations in its ink lines compared with the supplied original. The reference view retains the original first panel. 
