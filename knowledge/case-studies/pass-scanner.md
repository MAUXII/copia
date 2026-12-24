# Pass Scanner

## Sources
- Primary: [boarding pass scanner by Mike Barton](https://x.com/mjbarton_/status/2098082543966867524), found through
  [memorabl.es](https://memorabl.es/work/boarding-pass-scanner). Only the video was used. The code is our own.

## Mechanism
- **Paper**: the pass is printed once on a canvas. Each frame draws it again in thin upright slices, every slice moved
  up or down along two sine waves. The slope of the wave decides how dark that part is.
- **Hand**: a stiff spring (780, 44) follows the pointer, and the change in speed feeds the wave, so a jerk runs through
  the paper. In the slot the paper lies flat and cannot turn or go deeper.
- **Reader**: plain CSS in three layers: the far lip, the pass, the front. The pass really is between them.
- **Letters**: fourteen strokes per letter, the unused ones left at 5 percent.

## What Copia changed or added
- The reader judges the swipe: too fast (under 0.2 s), too slow, backwards or lifted out, and it says which.
- Eight small lamps show how far the swipe got, and "GO LEFT" when you start in the middle.
- A good swipe comes back with a stamp on it. Enter does a swipe from the keyboard, and beeps are a prop.

## Known differences from the original
- After a good swipe the original clears the screen. Here the pass returns, so you can do it again.
