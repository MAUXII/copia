# Folder Tabs

## Sources
- Primary: [post](https://x.com/diegohaz/status/2122014119511703753) by Haz, found on [DesignBookmark](https://designbookmark.com/inspirations/motion/tabs-that-move-with-intent-diegohaz). No code was published with it: rebuilt from the clip, which draws its own radii.

## Mechanism
- Tab and panel are one SVG path, redrawn while two values move: the left and the right edge of the tab. Around the tab: outer corner, straight side, inverse corner, bar floor, panel corner, all with the same radius (16 px).
- Closer to the edge than two radii, the inverse corner and the panel's corner get half of what is left each. At 0 both are gone and the side runs straight down. This is the 32, 13 and 0 px sequence of the clip.
- The edge in front is a stiffer spring (620 / 50) than the one behind (400 / 40), so the tab stretches a little on its way and arrives in about 230 ms.
- The labels exist twice. The lit, heavier row is clipped to the same two edges, so a letter changes exactly where the shape crosses it.
- The line between two tabs fades within 14 px of the shape.
- The row is a real scroller without a bar. How much hides on a side (over 28 px) drives that side's arrow and fade directly, so they follow the finger.
- A tab scrolled past the edge sinks into the panel over its last two radii.

## What Copia changed or added
- Drag the active tab with the mouse: the shape takes on each width it passes and settles on the nearest tab.
- `radius` and `inset` props, for the two layouts the clip compares.
- The panel's content slides the way the tab went, and its height follows a spring.
- Full tab pattern: arrows, Home and End, one tab stop, the panel can be focused. The chosen tab always scrolls clear of the arrows.

## Known differences from the original
- The original swaps the panel's text at once.
- The clip's drawing of radii and guides was left out.
- Arrows page by 60 % of the row with the browser's smooth scrolling.
- Scroll arrows are not tested right to left.
