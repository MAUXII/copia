# Woven Curtain

## Sources
- Primary: [post](https://x.com/egorvert/status/2118372794568450289) by Egor. No code was found, so this is rebuilt from the clip.
- Found on: [DesignBookmark Inspirations](https://designbookmark.com/inspirations/web/homepage-hero-woven-into-a-rug-egorvert)

## Mechanism
- Measured on the clip: hung from about 24 points, gathered to 0.64 of its width in roughly 0.7 s with the hem swinging in later, every other gap falling forwards. A lifted corner folds over the sheet and shows a greyer back.
- The cloth is 81 x 49 points in a position based simulation: 240 steps a second, 3 rounds each. Threads do not stretch, diagonals give (0.22), and links two apart (0.07 and 0.1) set how wide the folds are. No point may hang further from its ring than the cloth is long, which keeps the hem from sagging.
- 21 rings carry it. When they close up, a tiny push alternates from gap to gap so the slack knows which way to fold.
- The weave is a chart of 372 x 224 stitches. Each stitch picks a yarn from the pair of its band, with worn streaks; outlines are knitted crosswise. The shader makes every stitch round and fades that out when stitches get smaller than a pixel.
- One lamp casts shadows on the cloth and on the page behind it. The simulation sleeps when nothing moves.

## What Copia changed or added
- A rail with rings that can be pulled, and `side`, so the folds collect left, right or in the middle.
- `children` behind the curtain, usable once it is drawn.
- Seven colours as props. Arrow keys, Home, End and Enter work it as a slider.
- Reduced motion: it changes at once. Without WebGL the cloth shows flat.

## Known differences from the original
- The original prints the real HTML of a page on the cloth. Ours weaves in one text and a caption, and has no live buttons on it.
- The cloth does not collide with itself, so in a hard throw one layer can pass through another.
- The page around it is left out. The pattern and words are ours.
