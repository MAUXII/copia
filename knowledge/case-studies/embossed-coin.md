# Embossed Coin

## Sources
- Primary: [post](https://x.com/imharshin/status/2123811084603973725) by Harsh Sharma. No code was found, so this is rebuilt from the clip.
- Found on: [DesignBookmark Inspirations](https://designbookmark.com/inspirations/motion/embossed-token-coin-in-3d-imharshin)

## Mechanism
- Measured on the clip: 18 scallops meeting in sharp notches, thickness 0.13 of the diameter, words centred at 0.74 of the radius with capitals 0.09 high, the mark about 0.57 high, two steps in the rim.
- The design is drawn on a 1024 px canvas and turned into heights: every texel's distance to the outline of its letter is rounded into a bevel. Those heights move about 70,000 points per face, and the same field gives the normals and the shading in the hollows. Nothing is painted on.
- The edge is its own mesh with a crease in every notch.
- Between the letters runs a knurl of tiny pyramids. Where they would be smaller than a pixel they become plain satin, so they do not shimmer.
- The metal only reflects a small studio of soft boxes painted into a 256 x 128 environment. The studio leans against the coin, so light runs over the relief faster than the coin turns.
- A flick rolls out at a friction of 1.15 per second. Under 3.4 rad/s a 21/5.4 spring brings the nearest side round.

## What Copia changed or added
- Striking: new words, a new mark or `relief` press the design into blank metal on a spring.
- The mark can be letters or any SVG path. Metal, relief and roughness are props.
- A press turns it over, the arrow keys choose the way, `onSide` reports the side, `ref.flip()` does it from code.
- Reduced motion: no rocking, turns are instant. Without WebGL a lit picture of each side is shown.

## Known differences from the original
- The app around the coin, its zoom and the slight glow of the highlights are left out.
- Cutting a face takes roughly 0.3 s of main thread time. The two faces are cut one after the other.
- Words, mark and numbers are ours.
