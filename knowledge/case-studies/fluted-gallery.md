# Fluted Gallery

## Sources
- Primary: [Fluted Gallery](https://designbookmark.com/motion/fluted-gallery) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and photos.

## Mechanism
- A 600x532 canvas shown at 300x266. Two photos are read into pixel buffers and mixed column by column on the CPU.
- A band of glass, 0.48 of the width to each side of its front, crosses the photo. Its strength falls off with smoothstep.
- Ribs are 37 canvas px wide and travel 112px during a move. With f from -1 to 1 across a rib and n = f / sqrt(1.08 - f * f), a column samples `n * 13 + f * 6 + 31` px away.
- Red and blue are sampled 1.3 to 3px to each side of green. Each rib has a sharp glint at f = -0.84 and a soft one at -0.56, and darkens towards its other edge. Rows zoom by up to 6%.
- A move lasts 0.18s + 0.82s times the distance left, with the glass on a 900 / 50 spring. Page dots grow from 5 to 18px on 280 / 22.
- Dragging 78% of the width is a full move. It goes on past 36%, or on a flick over 0.35 px/ms.

## What Copia changed or added
- `ribWidth`: from fine reeds to wide flutes.
- `interval`, or 0 to turn autoplay off.
- Photos from another origin are requested with CORS first. If that fails they are bent strip by strip, without the colour split. A photo that fails to load no longer leaves the previous one on screen.

## Known differences from the original
- The current photo is part of the button's name instead of a separate description.
- With reduced motion photos change at once and nothing plays by itself.
