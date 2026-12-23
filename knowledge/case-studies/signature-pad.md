# Signature Pad

## Sources
- Primary: [Signature Pad](https://kokonutui.com/docs/inputs/signature-pad) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- The pen tip trails the pointer on a spring (2600 / 78) stepped at 240 Hz, which irons out jitter. A point is laid down every 0.6 px of travel.
- Width follows speed: 3.6 px standing still, 1.1 px at 1800 px/s, eased by 8% per step. A real pen's pressure multiplies it by 0.45 to 1.35.
- Both ends of a stroke taper over 7 points, down to 35% plus a share of the rest.
- Each piece is a quad plus a circle, all wound the same way and filled as one path, so the joins show no seams. While drawing, only new points are painted.
- The SVG is one filled outline per stroke, not a centre line, so the varying width survives.
- Clear repaints a shrinking share of all the points over 420 ms with a cubic ease in and out, so the ink lifts in reverse order.
- In the dark theme the canvas is inverted and hue-rotated 180 degrees, which keeps the blue and makes it light.

## What Copia changed or added
- A `ref` with `write(strokes)`, `undo()` and `clear()`. `write` feeds timed points to the same spring, so a scripted signature gets the same ink. It resolves true when done and false if a person takes the pen. Under reduced motion the signature appears at once.
- `inkColor`, for the pad and the SVG. When set it is used as given in both themes, without the dark theme filter, and recolours what is already signed.
- Fix: a second finger or a resting palm started a new stroke in the middle of the first. Only the pointer that started a stroke moves it now.
- Fix: `preventDefault` on the press kept the pad from taking focus, so Ctrl+Z after drawing did nothing.

## Known differences from the original
- The demo's signature is a set of SVG paths sampled into points, slower in the curves.
