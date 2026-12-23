# Split Flap Text

## Sources
- Primary: [Split Flap Text](https://kokonutui.com/docs/texts/split-flap-text) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- Every tile owns a drum of 44 characters and only turns forward, one flap every 56 ms, until its letter is up. A long trip takes about 2.4 s.
- Tiles start 40 ms apart, left to right.
- A tile is two still halves (the next letter's top, the old letter's bottom) and two moving ones. The old top falls from 0 to -90 degrees in 28 ms, then the new bottom lands from 90 to 0 in the next 28 ms, with a 5em perspective.
- The lower half darkens to 50% black and back during each flip, as if under the falling flap.
- Each half clips a letter twice its height, so both halves line up at any font size. All sizes are in em.

## What Copia changed or added
- `charset`: your own drum. Add accents or symbols the original blanks out, or keep only the letters you use for shorter trips. Repeats are dropped and a blank is always there.
- Colours as props: `tileColor` and `textColor`. `tileClassName` still wins over them.
- Fix: when the text changed while a flap was falling, the tile waited and then flipped the same letter again.
- Fix: a flip could stay frozen on screen when reduced motion was switched on halfway.
- Fix: the board went blank for a turn when `words` got shorter, and characters outside the basic plane were counted twice in the width.

## Known differences from the original
- The tiles stay dark in both themes, like the original: they are the object, not a surface of the page.
- The demo changes line every 3.4 s; the component's default is still 3.8 s.
- W, M and & are drawn narrower (`scaleX`), as on real boards. In Geist the W was cut off by its tile.
