# Telescope Zoom

## Sources
- Primary: [Telescope Zoom](https://tympanus.net/Tutorials/TelescopeZoom/) on Codrops. The page did not open for our tools, so this is made from its description. No code was read.

## Mechanism
- The section is 2.4 windows long and its stage is sticky. The photo starts in a slot between the words and gets real width and height, so it is never stretched.
- Five copies lie inside it, each cut to a smaller frame with `clip-path` and scaled up to 2.3 times. Each frame opens a little after the one around it.
- The words are pushed out by the edges of the photo.

## What Copia changed or added
- Rings, zoom and length are props.
- Content comes in at the end, and is out of reach before that.
- No GSAP and no scroll library.

## Known differences from the original
- The order and the look of the frames can differ, because the original could not be measured.
