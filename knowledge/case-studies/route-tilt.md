# Route Tilt

## Sources
- Primary: [the route card by Erencan Arica](https://x.com/imeronn/status/2132254734820274408), found
  through the finds of bencho.dev. Only the video is public. The code is our own.

## Mechanism
- **2D canvas, no 3D library.** Points go through Catmull-Rom, are resampled to 220 even steps, then
  turned by yaw and flattened by pitch (orthographic). Height is subtracted from y.
- **The curtain** is the line itself drawn 68 times, each copy lower and fainter: alpha
  `0.12 * (1 - f)^1.8`. Quads between points would show seams and double up where the path crosses
  its own shadow. Strokes do not.
- **One spring** (90, damping 15) runs flat to leaning, 52 degrees. Labels come in over its last part.
- **Turning**: 0.0105 rad per px, thrown on release, slowed by `exp(-3.2 t)`. Going flat, it returns
  to north the short way.
- **Theme**: the canvas inherits the text colour with a 1 ms colour transition, and `transitionend`
  asks for a redraw. No observer on the page's class.
- It stops drawing when nothing moves.

## What Copia changed or added
- Follow the line with the pointer to read distance and height at that spot, flat or leaning.
- Throw, arrow keys, controlled and uncontrolled use, any units.

## Known differences from the original
- The reference route has a real street map's shape. Ours is a drawn path.
