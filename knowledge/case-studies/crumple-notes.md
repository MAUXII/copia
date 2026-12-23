# Crumple Notes

## Sources
- Primary: [post](https://x.com/ann_nnng/status/2112494977637126157) by Ann Nguyen. No code was found, so this is rebuilt from the clip.
- Found on: [DesignBookmark Inspirations](https://designbookmark.com/inspirations/web/crumpled-paper-changelog-ann-nnng)

## Mechanism
- Measured on the clip: a sheet of 328 x 465 px, a ball about 0.41 of the sheet's width, ten ruler steps per sheet. The paper swaps at the ball, half way between two sheets.
- The sheet is 40 x 56 points held by distance links that hardly stretch. It is split into 260 facets: links inside a facet are stiff (0.55), links across two facets are not (0.012). That difference is what makes it read as paper and not cloth.
- A hand pinches one spot. The crumpled patch grows out from there while the rest is only dragged along, then the whole sheet is pressed into a sphere and by 22 flat palms, which give the ball its corners.
- The paper cannot pass through itself: points closer than 0.024 of the width push apart.
- 156 steps are simulated once, 9 ms at a time between frames, and every fourth is kept as a film of 40 frames. Scrubbing plays that film either way. There are three films, with different pinches, used in turn.
- Normals are smooth inside a facet and hard over a crease. A lamp at the upper left casts real shadows, and points deep in the ball are darkened. The soft shadow on the page is a CSS `drop-shadow` of the canvas.
- Prints are drawn on a canvas: marker lettering, dry spots, rubbed edges and white fold lines.
- Springs: 420/41 while held, 15/7.7 once released, about 1.6 s from sheet to sheet.

## What Copia changed or added
- Drag sideways on the sheet itself to crumple it, not only on the ruler. A click still brings the next one.
- Arrow keys, Home and End on the ruler, and the open sheet is read out.
- Any notes and colours, `inkColor` and `wear` as props.
- Reduced motion: choosing a sheet swaps it at once. Without WebGL the sheets show flat.

## Known differences from the original
- The first film takes about a second after load. Until then the sheet stays flat.
- The caption, the title and the play button of the original page are left out.
- The sheets, words and pictures are ours.
