# Wire Carousel

## Sources
- Primary: [post](https://x.com/YousufSoomroDev/status/2088657289410687111) by Yousuf, found on [Recent](https://recent.design/i/rih5dm6-portfolio-carousel-component). Only the clip was used; no code was read.

## Mechanism
- One shader draws everything as distances: a round box for each photo and a thin line between two of them, joined with a smooth minimum.
- Past its edge a photo gives its last pixels again. The wire uses those pixels of both ends and mixes them on the way, so it looks pulled out of the photos.
- The ring and the chain are the same circle. The radius grows from 39% of the box until one photo fills the middle, and the step between photos goes from 360 / n to about 21 degrees.
- Over 1.2 photos a second the wire goes to zero. At rest it grows back in about half a second.

## What Copia changed or added
- The wire is a string: the pointer pushes it aside and it swings back.
- All photos are on one texture, so sixteen photos need one draw call.
- Drag, wheel, arrows and a list of names. Works on touch.

## Known differences from the original
- The original breaks the names with a glitch. Ours change with a blur.
