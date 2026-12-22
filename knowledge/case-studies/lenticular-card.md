# Lenticular Card

## Sources
- Primary: [Lenticular Card](https://kokonutui.com/docs/cards/lenticular-card) by Kokonut UI. MIT; the code is adapted from theirs, not rewritten (see `licenses/kokonutui.md`).

## Mechanism
- Each picture, with its words, is drawn to a 2D canvas and uploaded as one layer of a WebGL 2 texture array. One fragment shader draws the card.
- The shader works per rib (4 px, rounded to whole device pixels). The view angle gets `(rib centre - 0.5) * 0.5` added, so the change sweeps across instead of happening everywhere at once.
- Between two pictures a rib shows part of both: `smoothstep(0.36, 0.64, t + s * 0.13)`, where `s` runs from -1 to 1 across the rib. Red and blue are sampled to either side of green, most at the halfway point.
- Prints are 1.1 times the card, and each shifts by 4.5% as it leaves, for depth. Ribs are lit as half cylinders (specular power 220) and grooves are 20% darker.
- The card turns up to 24° and leans up to 12° under a 900 px perspective. View and lean are springs, 120 / 17, in four substeps a frame. The intro turns once to each side in 2.6 s.

## What Copia changed or added
- `sway`: the card keeps turning, 4.8 s there and back, pauses under a pointer and stops once someone picks a picture. Off by default, and off with reduced motion.
- `textColor`, `shadeColor` and `glintColor` props. Changing them, or `rib`, updates the card in place instead of rebuilding it.
- Without WebGL 2 the current picture is shown as a plain image, and the buttons still switch it (before: an empty grey card).
- Fixes: two quick arrow presses move two pictures; Up and Down work too; new frames reset the selected button; two pictures may share a title; a changed `detail` is reprinted.

## Known differences from the original
- The demo's Tokyo picture is another night photo by the same photographer, Jezael Melgoza. We could not find the original's photo page to credit it.
- The glint colour is `#fffcf5`, the nearest hex to the shader's `(1, 0.99, 0.96)`.
