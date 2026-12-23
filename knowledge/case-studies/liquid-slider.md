# Liquid Slider

## Sources
- Primary: [Liquid Slider](https://kokonutui.com/docs/inputs/liquid-slider) by Kokonut UI. MIT; the code is adapted, not rebuilt (`licenses/kokonutui.md`).

## Mechanism
- A 280 x 360 SVG. The glass is a cylinder seen from a little above: rim, floor and surface are ellipses 9 px tall.
- The surface is a 1D wave of 34 columns, stepped at 120 Hz. Each column is pulled to its neighbours (2600), drags on their speed (22), returns to rest (30) and is damped (2.4). Heights stop at 16 px, and the mean is taken out every step so waves only move liquid around.
- The level chases its target on a 220 / 26 spring, so a quick drag leaves the liquid behind the finger.
- While held, columns near the finger (Gaussian, 2.6 columns wide) are pulled to it, and its sideways speed tilts the surface.
- Rising faster than 0.5 of the glass per second drags in bubbles, 14 at most. Each pops at the surface with a kick of `30 * radius`.
- Paths are written straight to the DOM. The loop stops when the energy per column falls under 0.02.

## What Copia changed or added
- `goal`: a mark on the left wall. Reaching it from below sends 9 quick bubbles up (110 to 200 px/s) and is read out by screen readers.
- `liquidColor` and `surfaceColor`. With only the first set, the surface is a lighter mix of it.
- A `drag` / `release` handle that goes through the same path as a finger.
- Fix: when a controlled parent refused a value, the liquid stayed at the refused level after release.

## Known differences from the original
- None intended in the default look or motion.
