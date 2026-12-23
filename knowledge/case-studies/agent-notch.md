# Agent Notch

## Sources
- Primary: [agent status pill by Kevin Grajeda](https://x.com/k_grajeda/status/2008640405886382541), found through
  [bencho.dev](https://bencho.dev/finds/kevin-agent-pill). Only the video was used. The code is our own.

## Mechanism
- **Hanging tab**: a bar along the top edge and a box under it. The two inner corners are small squares painted
  with a radial gradient that is clear in the middle, so the tab seems to grow out of the edge.
- **Size**: an unseen copy holds the final words and gives the size. The box follows with a spring (420, 30), so
  words that fade out never hold it open.
- **Two lines**: the finished step in grey with its result a little lighter, the current one in white. Each one
  leaves upwards with a 4 px blur while the next one comes from below.
- **Pixels**: a random walk over the grid, brightest where it ends, redrawn every 170 ms. The colour comes from
  the clock (1.4 s each), not from a counter, so it keeps drifting when the words change.

## What Copia changed or added
- A press opens the last five steps, and they fold back into one.
- The pixels settle into a sign: a check, a cross or an exclamation mark.
- Pixels per side, speed, size and every colour are props. The notch is black on light pages and dark grey on dark ones.

## Known differences from the original
- Four pixels per side by default, where the original shows three. `grid={3}` gives that look.
