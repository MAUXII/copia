# Morphing Tooltip

## Sources
- Primary: [Morphing Tooltips by Kevin Dukkon](https://x.com/keviduk/status/2127773371941478877), found on [Memorables](https://memorabl.es/work/morphing-tooltips). Only the video was used. The code is our own.

## Mechanism
- **One bubble**: it never closes between buttons. Width, height, place and nose are springs (0.5 s, bounce 0.16) on the measured content.
- **Content**: the old one blurs out in 140 ms, the new one comes in after 70 ms from 8 px of blur. It is pinned to the side of the nose, so it does not jump while the bubble grows.
- **Edges**: the bubble stays 8 px inside the page and the nose keeps pointing at its button.
- **Gauge**: 61 ticks turned round one point. Ticks before the value glow brighter towards it. Moving over it reads any amount.
- **Range**: bars under a bell curve, and the share of the curve left of the pointer as a chance.

## What Copia changed or added
- The toolbar it travels along, with a spot that follows.
- Nine contents exported from the same file: label, text, question, switches, gauge, range, rating, steps and progress.
- Keyboard, touch and Escape. Follows the theme.

## Known differences from the original
- The original shows each tooltip alone on a dark page. Here they belong to one toolbar.
