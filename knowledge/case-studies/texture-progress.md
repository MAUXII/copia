# Texture Progress

## Sources
- Primary: [post](https://x.com/abu_uiuxdesign/status/2131007582081040889) by Abu, found on [Recent](https://recent.design/i/nfyesaf-texture-progress-animations). Only the clip was used; no code was read.

## Mechanism
- All six share one edge. It starts before the card and ends after it, by the width of its own softness, so 0 is really empty and 1 is really full.
- Grain and dust: each pixel has its own chance and is drawn while that is over the fade. Bands and threads: each line has its own end. Diamonds grow with the distance to the edge. Liquid is three waves over each other.
- The number is a column of ten digits for each place.

## What Copia changed or added
- While the value rests, the edge moves at 16 pictures a second. Empty, full or out of view, nothing is drawn.
- Any colour. It has a light theme, with the words in white only where the texture is.
- A real progress bar for screen readers.

## Known differences from the original
- The light theme does not exist in the original.
