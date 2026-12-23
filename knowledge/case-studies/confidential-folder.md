# Confidential Folder

## Sources
- Primary: [Adi's folder](https://x.com/AdityaSur11/status/2113095498575810588), found through the
  finds of bencho.dev. Only the video is public. We read it frame by frame; the code is our own.

## Mechanism
- **Three sheets in one perspective** (3.4 times the width): back board, page, cover. The cover hangs
  on its left edge.
- **Hover** opens the cover to -35 degrees on a spring (210, damping 22). The page leans out with its
  edge showing, and a line printed up that edge.
- **One playhead for the page.** `trip` runs 0 to 2 in 0.95 s: 0 tucked in, 1 pulled clear of the
  cover, 2 lying in front, face up. Position, depth and turn are all functions of it, so it can be
  stopped, reversed or dragged anywhere.
- The page only starts to turn once it is clear (0.9), and depth peaks in the middle of the turn, so
  it never cuts through the cover.
- It comes to rest at -7 degrees, because a page dropped by hand is never straight.

## What Copia changed or added
- Drag the page out by hand. Letting go past 40% finishes the trip, anything less tucks it back.
- Keyboard: focus peeks, Enter opens, Escape returns. The text is out of reach of screen readers
  until the page is out.
- Any content on the page, every colour as a prop, and a still version for reduced motion.

## Known differences from the original
- Our page text and mark are our own. The reference has a longer legal notice.
