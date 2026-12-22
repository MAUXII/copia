# Receipt Printer

## Sources
- Primary: [Receipt Printer](https://kokonutui.com/docs/cards/receipt-printer) by Kokonut UI. MIT; the code is adapted from theirs, not rewritten (see `licenses/kokonutui.md`).

## Mechanism
- The sheet is one absolutely placed `div` in a box that starts at the slot (64 px down) and clips it. Its transform is written every frame from a small simulation.
- Printing: the hidden length drops 15 px at a time, with a 55 to 105 ms stop between lines, and eases there at `34 * dt`. While the motor runs the housing shakes by 0.4 px.
- Physics: Verlet on a fixed 1/120 s step, gravity 2600 px/s², damping 0.996. Hanging, the centre of mass is held on a rigid rod from the hinge and the sheet's angle follows it.
- Pull: the sheet turns 70% of the way towards the hand and stretches up to 18 px (`max * (1 - e^(-d / max))`). Past 72 px of drag, or on a release faster than 900 px/s, it tears.
- Torn, the hinge moves to the grabbed point, so the sheet swings in the hand. Let go, it keeps 60% of the hand's speed, spins, and drifts sideways when tilted (glide 0.35).
- The serrated edge is a mask: an 8 px `conic-gradient` repeated along the bottom, and along the top too once torn.

## What Copia changed or added
- `sound`: a tick for every printed line and a rip on the tear, both short bursts of filtered noise from Web Audio. Off by default.
- `ref` with `print()` and `tear()`.
- `paperColor`, `inkColor`, `mutedInkColor` and `footer` props. The shop, items, order and date moved to the demo.
- Fixes: pointer positions are right inside a scaled parent; a tax like 8.25% is no longer printed as 8%; two items may share a name; no blocked-vibration error before the first tap; with reduced motion, letting go does not start a swing; screen readers skip the receipt while it is inside the printer.

## Known differences from the original
- The demo printer is 440 px tall, not 480, so the preview can show it larger. The component default is still 480.
- The perforation and the dashed rules keep fixed neutral greys.
