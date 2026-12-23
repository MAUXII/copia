# Detent Dial

## Sources
- Primary: [Detent Dial](https://kokonutui.com/docs/inputs/detent-dial) by Kokonut UI. MIT; the code is adapted, not rebuilt (`licenses/kokonutui.md`).

## Mechanism
- One raw motion value holds the unsnapped position. Rotation, ticks and readout all derive from it. The sweep is 270°, starting at -135°.
- Detents: between notches the indicator keeps only 35% of its distance to the nearest one (`DETENT_PULL` 0.65), so it seems to click over.
- Past an end the angle is damped, `16 * (1 - exp(-d / 16))` degrees, so the knob winds up and springs back.
- Ticks (56 at most) grow by `9 * exp(-(d / 12)²)` px near the indicator. Lengths go straight to the SVG lines, only when they change by 0.1 px.
- Release speed is read over the last 80 ms. Under 0.4 of the range per second it settles (spring, 0.35 s, bounce 0.2). Above, it lands on the notch nearest `position + velocity * 0.3` with a 140 / 24 spring that carries the velocity.
- Each character of the readout rolls 10 px with 2 px of blur in 160 ms, so only changed digits move.
- Pointer moves within 14 px of the centre are ignored, and the wheel works only while the knob has focus.

## What Copia changed or added
- `origin`: lit ticks run between it and the value. It defaults to `min`, which looks like the original.
- `accentColor` prop, and a `turnTo` handle that uses the flick spring.
- Fix: an uncontrolled value stayed outside the range when `min` or `max` changed. It is now clamped.
- The focus ring offset uses the theme background.

## Known differences from the original
- None intended in the default look or motion.
