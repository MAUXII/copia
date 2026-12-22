# Image Comparison

## Sources
- Primary: [Image Comparison](https://motion-primitives.com/docs/image-comparison) by Motion Primitives (MIT). The code is adapted, not rewritten; see `licenses/motion-primitives.md`.
- Demo photo: [Tobias Reich on Unsplash](https://unsplash.com/photos/JLl83G_pFpc). The flat version is the same file with saturation at 35% and lifted, lower contrast.

## Mechanism
- Two images fill the frame. Each is cut by a `clip-path: inset()` driven by one 0 to 100 motion value, and the line sits at the same percentage.
- The value goes through `useSpring`. With the default `{ bounce: 0, duration: 0 }` it sticks to the pointer; `{ bounce: 0.3 }` makes it trail and overshoot.
- `enableHover` follows the pointer without pressing.
- The demo uses the original's custom slider: an 8 px line at 50% opacity with a 24 x 32 px grip.

## What Copia changed or added
- `orientation="vertical"`: the divider moves up and down.
- The line is a keyboard slider: arrows move 2, with Shift 10, Home and End go to the edges.
- `value`, `defaultValue` and `onValueChange`, and a `color` prop for the line.
- Fixed: the drag ended when the pointer left the frame. Pointer capture now keeps it.
- Fixed: pressing on an image could start the browser's own image drag and freeze the divider.
- With reduced motion the spring is skipped.

## Known differences from the original
- `position="left"` now shows on the left. In the original the names were swapped: the "left" image was clipped to the right of the divider.
- Touch: a swipe across the divider's axis scrolls the page, one along it moves the divider.
