# AI View

## Sources
- Started from: [post](https://x.com/rpavlini/status/2089857783537524980) by Robert Pavlinić, found on Recent. Only the clip was used, read frame by frame.

## Mechanism
- The page is one Markdown text. A small reader makes blocks, and each block has two views in the same grid cell, so nothing moves when they change.
- When the sweep starts, both views are drawn on canvases: every word with its own font, colour and place, plus the lines and surfaces. They become textures.
- Two CSS variables cut the real views on both sides of a band. Only a WebGL shader draws inside the band, and at its edges the text stands exactly where the page has it.
- In the band, strips of 2.5 px and slabs of 8 px slide sideways, pieces lose their detail, and the letters get a green copy on one side and a violet one on the other. All of it grows from 0 at the edge to full in the middle.
- The glow is ink dragged along the line in coarse cells with scan lines. On a dark page it adds light, on a light page it covers.
- Every line of text has its own front, up to 50 px before or after the others, so both views mix in the band.
- Two nearly white bars, made of blocks, run with the front.
- The sweep starts at once and takes its time at the end.

## What Copia changed or added
- No second text to keep in step: the machine's view is the source of the page.
- A light theme. The original is dark.
- A button copies the Markdown.
- The sweep can turn back in the middle.
- The view that you do not see is `inert`. With reduced motion, or without WebGL, the view just changes.

## Known differences from the original
- It reads the common part of Markdown. Images and nested lists are not in it.
