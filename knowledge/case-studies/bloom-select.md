# Bloom Select

## Sources
- Started from: [post](https://x.com/omer_assa/status/2083862523640496179) by Omerico, found on Recent. Only the clip was used.

## Mechanism
- `selectionchange` gives the rectangles of the range. Rectangles on the same line are joined.
- Each line has slots, above and below, every `100 / density` px. A slot number and a row number seed the plant, so the same place always gives the same flower while the selection grows.
- A plant is a quadratic stem, up to two leaves and a head (round, daisy, heart or bud). One number from 0 to 1 draws it: stem until 0.55, leaves from 0.25, petals one after the other from 0.45.
- The selected lines are cut out of the canvas with an even-odd clip, so stems come from behind the line.
- 0.7 s after you let go, the number runs back 2.1 times a second. Then the canvas stops.

## What Copia changed or added
- Works on any children, also over many lines and on touch.
- `stay` keeps the garden as long as the words are selected.
- With reduced motion the flowers just appear and go.

## Known differences from the original
- The original has fewer kinds of flower, drawn by hand. Ours come from numbers.
