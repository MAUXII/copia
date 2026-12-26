# Arc Sections

## Sources
- Primary: [Arc Scroll Transition](https://www.osmo.supply/resource/arc-scroll-transition) by Osmo. Only the public clip was used, never the code of the members' area.

## Mechanism
- The edge is a `clip-path` with one curve. Its height is a half sine of the way through the window: flat at the bottom, deepest in the middle, flat at the top.
- The cut would leave a hole, so the section moves over its neighbour by the same height.

## What Copia changed or added
- No scroll library. It works in the page or in any scroller.
- `reveal` bends the bottom edge of the section that leaves. A curve below 0 bends down.

## Known differences from the original
- The original keeps the arc at its full height for longer.
- Sections must be at least as tall as the window.
