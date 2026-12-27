# Cutout Carousel

## Sources
- Primary: [post](https://x.com/eduardbodak/status/2130970294743445794) by Eduard Bodak, found on [Recent](https://recent.design/i/1ilbdh7-low-fps-drag-carousel). Only the clip was used; no code was read.

## Mechanism
- The cards glide at the full rate and slow down over about half a second. Measured in the clip: every picture differs while it moves, and none at rest.
- The torn edge is a polygon with 26 points. Each card keeps its own shape. The depth grows to 18% of the width at the sides and is zero in the middle.
- The frame is two closed lines, bent once on every side. It stays in its place while the cards pass under it, and takes the colour of the card in front.

## What Copia changed or added
- Cards are React nodes, not images.
- While it moves, the paper and the frame are cut again nine times a second (`fps`). At rest nothing is painted.
- Arrows, a press at a side card, and reduced motion without a glide.

## Known differences from the original
- The posters are our own.
