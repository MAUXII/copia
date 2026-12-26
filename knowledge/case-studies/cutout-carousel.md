# Cutout Carousel

## Sources
- Primary: [post](https://x.com/eduardbodak/status/2130970294743445794) by Eduard Bodak, found on [Recent](https://recent.design/i/1ilbdh7-low-fps-drag-carousel). Only the clip was used; no code was read.

## Mechanism
- The loop runs at the full rate but paints only nine times a second. Position, tremble and paper edge all change in that same picture.
- The torn edge is a polygon with 20 points, each pushed in by chance. Its depth is 24% of the width at the sides and almost nothing in the middle.
- The frame is two closed lines whose corners miss by up to 3%. It takes the colour of the card in front.

## What Copia changed or added
- Cards are React nodes, not images.
- At rest it trembles at half the rate, so it does not tire the eye.
- Arrows, a press at a side card, and reduced motion without any tremble.

## Known differences from the original
- The posters are our own.
