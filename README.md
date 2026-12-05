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
- `main`: current game (v0.5.x)
- `tide-run`: snapshot of the earlier Toaster Tide Run (Surf City) track branch, from the former `toaster-kart-tide` folder

## Left out of this repo
`review/` footage, screenshots, test results and the `ref/` reference photos/video (Coty's own photos, see CREDITS.md). Large media is kept off GitHub on purpose.

See `CREDITS.md` for art and library credits.
