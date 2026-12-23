# Wheel Picker

## Sources
- Primary: [Wheel Picker](https://kokonutui.com/docs/inputs/wheel-picker) by Kokonut UI (MIT). The code is adapted; see `licenses/kokonutui.md`.

## Mechanism
- A real cylinder: rows sit 20 degrees apart with `rotateX() translateZ()`, on the radius that makes neighbours touch (`h / 2 / tan(10deg)`, 124.77 px for 44 px rows). The whole drum turns with one transform. Only the rows up to 5 either side of the middle exist.
- It is drawn twice. The muted drum has the band cut out with `clip-path`; the other shows only inside the band.
- A flick is worth 0.32 s of its release speed (measured over 80 ms), rounded to a whole row, then a 140 / 24 spring carries that velocity to it. Slow releases and taps snap with a 0.4 s spring, bounce 0.15. Past an end without a loop, the drum gives at most 1.2 rows.
- With `linked`, each wheel counts how often it rolls over one option. Each time, it turns the wheel named in `turns` by one row with the snap spring, from where that wheel is heading. The hour turns AM / PM at 12, not at 1.

## What Copia changed or added
- `linked`, and a `ref` with `spin(column, options)`.
- Larger rows (`itemHeight`, 36 to 44 px), a larger bold copy inside the band (28 px against 24), and a closer camera (616 px at the default size, 1000 before).
- `showLabels` and `selectedColor`. Keyboard focus rings the row that the keys change.

Fixed:
- A controlled parent that refuses an option gets its wheel back. It used to stay on the refused one.
- Dragging follows the finger inside a scaled parent, and taps allow for the perspective.
- Scrolling counts lines as well as pixels, and no longer fights a drag.

## Known differences from the original
- A soft surface without a border, and no hairline ticks beside the band.
- `linked` is off by default, as in the original, where the wheels are independent. The demo turns it on.
