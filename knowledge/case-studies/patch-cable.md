# Patch Cable

## Sources
- Primary: [Patch Cable](https://kokonutui.com/docs/inputs/patch-cable) by Kokonut UI. MIT; the code is adapted from theirs, not rewritten (see `licenses/kokonutui.md`).

## Mechanism
- Each cable is 20 Verlet points on a 1/120 s step: gravity 2600, damping 0.985, 14 constraint passes, and a 6% pull towards each neighbour's midpoint so it does not bend sharply.
- The plug is the heavy end: it takes 15% of the last joint's correction, the cable takes 85%.
- Loose, only 9 px of cable stays out. Held or plugged, the length is `span * 1.14 + 22`. It pays out at rate 26 and reels in at rate 7.
- A held plug eases to the hand at 46/s and tilts with vertical speed (up to 0.7 rad). Within 46 px of a socket it lines up 7 px in front of the hole (24/s); released, it goes 21 px in (34/s). Its angle is a spring, 420 / 30.
- The part of the tip inside the hole is cut with `clip-path`. The cable is five strokes of one path: shadow, dark edge, colour, highlight, and the moving signal dash (1.9 s).
- Passing the mouse over a cable nudges its points. The loop stops after 24 calm frames.

## What Copia changed or added
- `carry(source, target)` on the `ref`: takes a plug across in 850 ms along a slight arc, through the same grab, drag and release as a hand. A `null` target pulls the plug out and drops it. Grabbing any plug takes over at once.
- `cableColor`, `tipColor` and `signalColor` props. The apps and their logos moved to the demo.
- Fixes: dragging works inside a scaled parent; changing `targets` no longer leaves old sockets behind; a cable in the hand is not pulled to its old socket when another connection changes.

## Known differences from the original
- The wide layout switches on at 448 px of panel content (a container query) instead of a 640 px window, so a narrow column on a wide page gets the narrow layout.
- With a custom `tipColor` the jack's lighter and darker greys are mixed from it. The default keeps the original greys.
