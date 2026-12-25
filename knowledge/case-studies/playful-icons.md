# Playful Icons

## Sources
- Primary: [Playful icon animations](https://x.com/Sunnyboss__/status/2112375923551170955) by Sunnyboss, seen on [DesignBookmark](https://designbookmark.com/inspirations/motion/playful-icon-animations-sunnyboss). No code was published: rebuilt from the clip.

## Mechanism
- The clip is a 3 x 3 grid of 240px tiles, edge to edge, looping in 2.07 s. Here a tile is 96px and a joke takes 2 s.
- Every icon is one SVG whose moving parts share a clock: keyframes with explicit times, all ending where they began, so the loop has no seam.
- Each joke prepares, acts and settles: the toaster sinks before the toast flies, the fish turns round at the top of its arc, the egg shakes before it opens.
- An eased arc is two halves: `easeOut` up, `easeIn` down.
- The jokes start evenly spread over the two seconds, so a few tiles are always at their peak and never all at once.
- Every tone comes from the tile's colour with `oklch(from …)`: change one colour and its icon follows.

## What Copia changed or added
- Pressing a tile sends the jokes across the grid in a wave, 95 ms per tile of distance.
- Pointing at a tile, or reaching it with the keyboard, plays only that one. The grid can also play by itself.
- The drawings and the jokes are our own. Icons, order, columns and colours are props.

## Known differences from the original
- Other icons than the clip's, by choice.
- The outer corners are rounded; the clip fills its frame.
