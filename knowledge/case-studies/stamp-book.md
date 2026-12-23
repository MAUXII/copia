# Stamp Book

## Sources
- Primary: [Stamp book component](https://x.com/AdityaSur11/status/2126322654156050800) by Adi, seen on [DesignBookmark](https://designbookmark.com/inspirations/interface/stamp-book-component-adityasur11). No code was published: rebuilt from the clip.

## Mechanism
- Measured on the clip (1080px wide): the book is 291 x 339, the stamps about 200 x 296 and 215 x 276. Here everything is drawn at 0.66 of that.
- The cover turns on its left edge under a perspective of about 7.6 times its width: 23° at rest, 36° while pointed at, 64° open. It settles in roughly 0.6 s without overshoot (stiffness 130, damping 21).
- At rest the front stamp leans 14° and shows one corner past the cover. Pointing at the book slides it 74px to the right and lifts the back one over the top edge. Opening straightens both to 0° in a row.
- Each stamp has its own spring, softer the further back it sits, so they never move as one block.
- The perforation is an SVG path: a half-round bite of radius 2.1 every 7.4px or so, fitted to a whole number per side.
- The frosted look is a second, blurred copy of the stamps inside the cover at 35%. A wrapper stretches it by `1 / cos(angle)`, which undoes the cover's foreshortening and keeps each blur over its stamp.

## What Copia changed or added
- The cover can be pulled: 130px of travel opens it, and letting go past a third finishes the move, both ways.
- Keyboard: Enter opens, Escape closes, arrows change the cover colour.
- Cover text turns dark or light with the cover colour, and the pages are derived from it.
- Our own stamp art, a whale and a poppy, drawn as SVG in the demo.

## Known differences from the original
- The book slides left while it opens, so the spread stays in the middle. In the clip it stays put.
- `backdrop-filter` was tried first and dropped: on a rotated layer Chromium painted it only in part.
