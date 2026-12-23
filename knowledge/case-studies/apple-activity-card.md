# Apple Activity Card

## Sources
- Primary: [Apple Activity Card](https://kokonutui.com/docs/cards/apple-activity-card) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.
- The design it recreates: the activity rings of Apple Watch.

## Mechanism
- Each ring is a 16px stroke driven by `stroke-dashoffset`, written straight to the DOM. One value in laps (1 is the goal, 3 the most) paints the ring and its count, so they stay in step.
- A lap takes 1.2s, plus up to 0.6s for what goes past the goal, with `[0.23, 1, 0.32, 1]`. Rings start 0.18s apart on the first draw. Later changes carry on from where the ring stands.
- Past the goal the first lap stays full. A second circle draws on top, led by a round cap with a drop shadow, so it reads as lying over the start.
- When a ring closes, a circle at the top grows to 2.4x and fades in 560ms.
- Light mode caps the lightness of the neon hues with relative `oklch`, keeping hue and chroma.

## What Copia changed or added
- The kick: a ring that closes gets a spring impulse (520 / 16), and its neighbours get a smaller one 70ms later per ring.
- One large number that follows the ring in focus. It counts over in 0.6s while the line under it rolls.
- `active` can be controlled, `size` and `colorEnd` are optional, and three props override the ring colours.
- Fixed: when a value went down, the count jumped to the new number at once while the ring was still unwinding.
- Fixed: a value going to 0 snapped instead of unwinding.

## Known differences from the original
- Sample data is not built in: `activities` is required.

## Visual redesign
- The card is the rings, one 72px number and one quiet line on a muted surface. The original's title and list are the optional `title` and `details`.
