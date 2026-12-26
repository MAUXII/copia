# Velocity Planes

## Sources
- Primary: [Scroll velocity: 3D planes](https://motion.dev/examples/vue-scroll-velocity-linked-offset) by Motion. Only the public clip was used, never the code of paid examples.

## Mechanism
- Each photo has a place on the screen for its distance to the front. That place is turned back into 3D space, so the row stays a clean diagonal in any box.
- The speed of the scroll gives a bend from -1 to 1. It adds a curve that grows with the square of the distance, and tilts every photo.
- The bend comes fast and swings back slowly.

## What Copia changed or added
- Drag with a throw, wheel and arrow keys. It drifts by itself when nobody touches it.
- The photo under the pointer rises and shows its name.
- Bend, angle and drift are props. Light and dark.

## Known differences from the original
- The original is only dark, and has small marks at the corners of the photos.
