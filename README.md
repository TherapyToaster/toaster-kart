# Mr. Toasty's CyberToaster Kart

A free, just-for-fun 3D kart racer by Coty Lake (Therapy Toaster). Drive Coty's Cybertruck on Monday Errands, Toaster Tide Run, Skullz Graveyard, Toaster Town or Toasty's Prize Floor, or run the Grand Prix. Built with three.js (r160.1, MIT).

Play it live at https://therapytoaster.github.io/toaster-kart/

## Layout
- `src/`: game source modules (concatenated into one file by `build.py`)
- `index.html`: the built single-file game (open in a desktop browser, no server needed)
- `assets/`: the two Coty-photo textures (plate, tailgate sticker)
- `tests/`, `tools/`: Playwright capture/playtest scripts and the art re-encoder
- `vendor/`: three.js

## Branches
- `main`: current game (v0.6.4)
- `tide-run`: snapshot of the earlier Toaster Tide Run (Surf City) track branch, from the former `toaster-kart-tide` folder

## Left out of this repo
`review/` footage, screenshots, test results and the `ref/` reference photos/video (Coty's own photos, see CREDITS.md). Large media is kept off GitHub on purpose.

See `CREDITS.md` for art and library credits.

## v0.6.0 (graphics pass 3)
- Neutral brushed-stainless showroom truck: the warm post grade is removed and the truck reflects a neutral day studio environment.
- Post: tight + wide bloom, blurred ambient occlusion, and a fix for a bloom-buffer feedback loop that had been darkening the chase-camera view. Lighting is rescaled to three.js r160 physical units so daylight stays bright.
- Road shader: faint resurfaced patches, tire lanes and thin tar lines. The Monday Errands underpass ceiling is lit concrete in real mode. Comic speed lines only appear while boosting.
- Night: brighter moonlit lighting and a headlight on the player truck. The Prize Floor neon lights are brighter.
- Particles: additive drift sparks, boost embers and off-road grit, plus a boost glow light (high tier only). Two rings of distant hills add depth on the outdoor tracks.
- Skullz Graveyard: an animated billboard showing Coty Lake's own NFT GLITCHED SKULLZ #014, with an on-board credit.
- Favicon: a toast slice with a skull (inline SVG plus `favicon.ico`).
