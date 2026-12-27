# Curved Tabs

## Sources
- Primary: [post](https://x.com/Ryan__Stephen/status/1907802257992618039) by Ryan Stephen, found on [Recent](https://recent.design/i/r01g0hc-curved-browser-tabs). Only the clip was used; no code was read.

## Mechanism
- The edge is one length: flat, a quarter circle, down. A tab is a part of that length, from a to b.
- Its outline is a list of points at both sides of the edge, with the width going down in the last 13 px for the round corners. So the corners are also right in the bend.
- The title is SVG text on the same way, 5 px inside.

## What Copia changed or added
- Closing a tab moves the two ends of every other tab with springs, so they flow round the corner.
- Titles are cut to the free length with dots.
- A real tab list: arrows, Enter and Delete work.

## Known differences from the original
- The wallpaper and the pages are our own.
