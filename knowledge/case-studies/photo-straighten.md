# Photo Straighten

## Sources
- Primary: [Photo Straighten](https://kokonutui.com/docs/media/photo-straighten) by Kokonut UI. MIT; the code is adapted, not rebuilt (`licenses/kokonutui.md`).
- Demo photo by [Pietro De Grandi](https://unsplash.com/photos/T7K4aEPoGGk), the same one the original uses.

## Mechanism
- One motion value holds the correction. The photo turns by `tilt + angle` and scales by `cos θ + ratio * sin θ`, just enough that no corner of the crop shows a gap.
- The ruler runs from -45° to 45° at 9 px per degree and slides under a fixed mark. Past an end it gives at most 3° more, `3 * (1 - exp(-over / 6))`.
- A release carries on for 0.18 s of its speed. Within 0.6° of level it lands on 0, otherwise on a tenth of a degree (spring, 0.45 s, bounce 0.1).
- A 6 by 6 grid fades in over 200 ms while the angle changes.

## What Copia changed or added
- `drawHorizon`: draw a line on the photo and it levels to it. Lines nearer upright are made vertical, and Auto then returns to that angle.
- `levelColor` prop, and a `turnTo` handle.
- `src` and `alt` are required and `tilt` defaults to 0; the original's photo and its 4.2° tilt moved to the demo. With no tilt and no drawn line, Auto is disabled and the badge is hidden.
- Fixes: a key press during a settle left the grid on for good; a second finger could move the ruler; `onAngleChange` fired every frame with the same value; Ctrl+0 was captured; the ruler ran at the wrong speed inside a CSS scale; the animation kept running after unmount.

## Known differences from the original
- Keyboard steps show the grid for 600 ms.
- A plain `<img>` replaces `next/image`.
