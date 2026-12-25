# Pass Scanner

## Sources
- Primary: [boarding pass scanner by Mike Barton](https://x.com/mjbarton_/status/2098082543966867524), found through
  [memorabl.es](https://memorabl.es/work/boarding-pass-scanner). Only the video was used. The code is our own.

## Mechanism
- **Paper**: the pass is printed once on a canvas. Each frame draws it again in thin upright slices, every slice moved
  up or down along two sine waves. The slope of the wave decides how dark that part is.
- **Hand**: a stiff spring (780, 44) follows the pointer, and the change in speed feeds the wave, so a jerk runs through
  the paper. In the slot the paper lies flat and cannot turn or go deeper.
- **Reader**: an SVG in two parts, the far lip and the front, with the pass really between them. Its corners, plates and
  vents were measured on a frame of the video, in fortieths of an em. All shades are mixed from one body colour.
- **Letters**: fourteen strokes per letter, the unused ones left at 4 percent.
- **Good swipe**: the pass keeps the speed of the hand, falls and turns ever faster (420 degrees per second, each second),
  and 240 ms later everything fades in 350 ms.
- **Line below**: a dark band runs through the grey words every 2.3 s, clipped to the letters.

## What Copia changed or added
- Every word on the pass comes from `ticket`, and the small lines are optional.
- Enter does a swipe from the keyboard, `swipe()` does one from code, and beeps are a prop.
- `onScan` says how it went: read, too fast, or lifted out.
- `resetAfter` brings the reader back for the next pass. With `null` it stays gone, as in the original.

## What we got wrong first
- The first version had lamps, a stamp and extra messages on the display, and a flat reader. It looked busier and cheaper
  than the original. All of that went away, and the time went into the plastic and the print instead.
