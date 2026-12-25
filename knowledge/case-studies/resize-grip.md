# Resize Grip

## Sources
- Primary: [resize handle by Aditya Sur](https://x.com/AdityaSur11/status/2127757107567133163), found through
  [bencho.dev](https://bencho.dev/finds/adi-resize-grip). Only the video was used. The code is our own.

## Mechanism
- **Three dots**: round dots in an L. While you hold the corner they move together and a smooth minimum joins them
  into one drop. At rest they are at a third of the text colour, held at almost full.
- **The tail**: the dots are kept in the space of the page, not of the box. Each follows the corner with its own
  spring (1500, 620 and 330), so a fast hand leaves the lazy ones behind and the drop stretches by itself.
- **Drawing**: a small canvas, one distance per pixel, only while something moves. That gives a clean edge at any
  screen density, without a filter.

## What Copia changed or added
- Both directions, or only one with `axis`. The video only changes the height.
- The height lands on whole steps, so text is never cut in half, and a small label tells how many lines fit.
- Past the limit the box gives a little, one dot stays in the corner and one goes with your hand. Let go and it snaps
  back.
- Arrow keys resize it, Shift makes the steps bigger, and Escape puts back the size from before the drag.

## Known differences from the original
- The dots are larger, because the video zooms in to show them.
