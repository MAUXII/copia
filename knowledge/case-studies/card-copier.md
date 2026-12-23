# Card Copier

## Sources
- Primary: [Justyna's copier](https://x.com/justyna_framer/status/2114005000619995191), found through
  the finds of bencho.dev. Only the video is public. We read it frame by frame; the code is our own.

## Mechanism
- **All sizes in `em`** on a 25em machine, so one `width` scales every part, shadow and radius.
- **Six states**: idle, open, ready, copying, take, taken (and failed). The display, the lid and the
  button read the state; a run number cancels whatever was playing.
- **Display**: a 5x7 dot font drawn on a canvas. Words longer than the window scroll, short ones are
  centred.
- **Lid**: turns to 101 degrees round its top edge, so its white pad faces you.
- **Scan**: a light bar crosses in 1.35 s. The card lies face down, so its print is only visible
  mirrored and only where the light is: a mask follows the bar over a mirrored copy of the print.
- **Copy**: comes out of the slot in two pushes, with a dark toner frame round it and a slight tilt.
- **Paper** is an SVG `feTurbulence` lit by `feDiffuseLighting`, as a data URI.

## What Copia changed or added
- It copies for real. Taking the copy writes the text to the clipboard, and the display says so, or
  says PAPER JAM when the browser refuses.
- The red button does the whole round: opens, loads the card, scans and closes.
- Full keyboard use, a spoken status, and reduced motion without the travel.

## Known differences from the original
- The reference machine is a render with softer plastic. Ours is CSS.
