# Type Frame

## Sources
- Primary: [post](https://x.com/zehf/status/2120937176938766346) by Zeh Fernandes. No code was found, so this is rebuilt from the clip.
- Found on: [DesignBookmark Inspirations](https://designbookmark.com/inspirations/motion/responsive-type-frame-zehf)

## Mechanism
- Measured on the clip: letters 52 px high in a 1038 x 640 window, their backs at about 0.88 of the distance to the middle, whole copies of the phrase only, a drift of 15 to 20 px a second.
- Letters are traced from the page's own font: drawn once at 260 px, outlined with marching squares, straightened, triangulated and given walls. Any font and any alphabet works.
- The vertex shader lays each point along the rounded border. In a corner the feet of the letters meet in one point, which gives the wedges of the original.
- Depth is one vanishing point in the middle of the frame, so every wall looks inwards.
- The number of copies is a whole number on a 70/13 spring, and together they are always exactly as long as the border. While a copy comes or goes, the letter at the seam is cut to what is left.
- The foil is five colours chosen by where a wall looks and by slow waves. A second pass parts red and blue towards the edges and lets the wandering highlights glow.
- The frame follows a hand on a 620/46 spring and a set size on 74/12.5.

## What Copia changed or added
- Drag inside the frame to slide the words along the border, flick them, or press to send them round.
- All four corners resize it. The bottom right one also takes the arrow keys.
- `children` in the middle, controlled `size`, and all five foil colours as props.
- A highlight follows the pointer. On a light page the foil gets more body.
- Reduced motion: no drift, sizes change at once. Without WebGL the words run round flat.

## Known differences from the original
- The window's title bar and settings button are left out. The frame grows from its middle and not from its top left corner.
- Letters stretch up to about a sixth to close the ring with short phrases, more with one long phrase in a small frame.
