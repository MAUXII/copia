# Pull to Refresh

## Sources
- Primary: [Pull to refresh](https://designbookmark.com/motion/pull-refresh) by DesignBookmark (one HTML file, own spring loop)

## Mechanism
- Rubber band: the first 180 px of drag move the list at 0.55×; past that it eases toward 159 px (`99 + 60 * (1 - 1 / ((d - 180) * .55 / 60 + 1))`).
- A 44×6 handle and a 32 px drop sit inside one layer with an SVG goo filter (`feGaussianBlur` 7, alpha matrix `22 -10`, `atop` composite), so the drop looks pulled out of the handle.
- The drop's center follows half the pull (min 5 px), and its scale grows from 0.25 to 1 at the threshold (88 px). It stretches along its velocity: `1 + min(|v| / 1600, .35)` on Y, divided on X.
- Crossing the threshold kicks the drop's scale (a pop). On release past it, the list springs to 64 px (260 / 18), and a clean disc with a spinning arc fades in over the goo drop.
- When the refresh ends, the list springs home and a new row enters (opacity, −16 px, scale .96, blur 4px, 700 ms `cubic-bezier(.16,1,.3,1)`).

## What Copia changed or added
- Trackpad and wheel: scrolling up at the top pulls, and a 160 ms pause releases.
- Keyboard: R or Enter on the focused region refreshes.
- `ref.pull()` plays a full pull from code, for a refresh button (and the demo).
- Async `onRefresh` keeps the spinner until it settles. `onStateChange` reports idle, pulling, armed or refreshing, and a haptic tick fires when it arms.
- Pointer capture starts only after 4 px of pull, so buttons inside the content still get their clicks.
- Built on Motion values (`useTransform`, `useVelocity`), so a drag does not re-render the tree.

## Known differences from the original
- The arm pop is a keyframe (`+0.3 → 0` on scale) rather than a velocity kick on the spring.
