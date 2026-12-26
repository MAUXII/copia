# Bloom Select

## Sources
- Started from: [post](https://x.com/omer_assa/status/2083862523640496179) by Omerico, found on Recent. Only the clip was used, read frame by frame.

## Mechanism
- `selectionchange` gives the rectangles of the range. Rectangles on the same line are joined and get the full line height, because the browser paints the highlight that high.
- Each line has slots, above and below, every `100 / density` px. Selection, slot and row seed the plant, so a flower stays the same while the selection grows, and is new the next time.
- One number from 0 to 1 draws a plant: stem until 0.42, a ball on its end from 0.26, petals one after the other from 0.4 to 0.9, the heart last. Folding runs the same number back.
- Every plant has its own age. It grows in about 0.6 s, stays open for about 0.7 s and folds in 0.4 s, also while the hand still moves. So the garden follows the hand as a wave.
- A petal is a circle joined to the middle by its two tangents. A width a little over 1 makes the petals overlap, which gives the full, fat flower.
- Eight families set the number of petals, their width and the colour of the heart. Slots next to each other often share a family, so colours come in clumps.
- All sizes come from the line height. A flower is about 1.2 lines wide.
- The selected lines are cut out of the canvas with an even-odd clip, so stems come from behind the line.

## What Copia changed or added
- Works on any children, over many lines, on touch and with Ctrl+A, where the flowers open as a wave.
- `life` sets how long a flower stays open. `stay` keeps the garden as long as the words are selected.
- `petals` takes your own colours.
- With reduced motion the flowers just appear and go.

## Known differences from the original
- The clip is small, so the shading inside the petals is a guess.
