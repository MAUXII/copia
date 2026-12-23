# Liquid Gauge

## Sources
- Primary: [Liquid Gauge](https://kokonutui.com/docs/cards/liquid-gauge) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- The surface is 28 columns joined by springs (spread 2600, restore 18, damping 2.2), stepped at 120 Hz and clamped to 26 px. The end columns use themselves as their neighbour, so waves bounce off the walls.
- The fill line follows the value on its own underdamped spring (90 / 11), so a big change overshoots and settles.
- Each frame writes a `clip-path: polygon()` on two layers: the liquid, and a lighter copy lifted 3 px that reads as the meniscus.
- The liquid layer holds a second copy of the text in its own colour, so the letters change colour exactly at the surface.
- A press pushes the columns under it by 260, fading over 2.5 columns. A sideways drag adds a tilt of `dx * 4.5`. Moving the mouse through the liquid stirs it by `dx * 20`.
- Up to 10 bubbles spawn while the level climbs, faster for a faster climb, and leave a dimple when they pop.
- The loop sleeps when the energy is under 0.02, offscreen and in a background tab. React never renders during the motion.

## What Copia changed or added
- A `ref` with `splash(x, strength)` and `slosh(distance)`: the pushes a pointer makes, available to code. Both do nothing under reduced motion.
- Colours as props: `liquidColor`, `liquidTextColor`, `rimColor`, `warnColor`. With a custom liquid the rim is mixed from it. `status` replaces the bottom line.
- Fix: a read-only gauge still blocked touch scrolling over it, and was announced as a slider. It is now a `meter`.

## Known differences from the original
- The default red is set as a hex value (`#fb2c36`, Tailwind's red-500) instead of the class.
- The demo shows the gauge at 3/4 size where the stage is small, since it is 360 px tall.
