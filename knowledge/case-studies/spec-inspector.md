# Spec Inspector

## Sources
- Primary: [post](https://x.com/svenma3/status/2108632759765737494) by Sven, found on [Bencho](https://bencho.dev/finds/svenma3-spec-inspector). Only the clip was used; no code was read.

## Mechanism
- It walks through the children and reads the real boxes: `getBoundingClientRect` for surfaces, `Range.getClientRects` for lines of text, and the padding.
- A space is the distance between two parts next to each other. Tags show it in black, and sizes in blue.
- The plan is one SVG over the interface, cut to the frame.

## What Copia changed or added
- Works on any interface. Nothing is prepared by hand.
- A press takes the smallest surface under the pointer. Enter takes all of it.
- It measures again when a size or a text changes.

## Known differences from the original
- The original also shows the radius at the corners of the frame. Ours draws the corners, without a number.
