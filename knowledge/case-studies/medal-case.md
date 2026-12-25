# Medal Case

## Sources
- Primary: [badge case by aron](https://x.com/designbyaron/status/2115855159884698076), found through
  [bencho.dev](https://bencho.dev/finds/designbyaron-badge-case). Only the video was used. The code is our own.

## Mechanism
- **The case**: real geometry in three.js. The foam is one flat shape with the outlines of the medals cut out of it,
  so a hole always fits its medal. One light with soft shadows does the rest.
- **Opening**: two latches flip down one after the other, then a spring (36, 9.6) swings the lid to 97 degrees while
  the camera moves back just enough to keep everything in the picture.
- **Medals falling in**: 0.95 s each, 0.21 s apart. Height and tumbling follow the same curve, `(1 - t)^2.4`, so the
  last half turn is slow. A dip of 0.05 marks the landing, then the stone flashes and a small star blinks.
- **Stones**: a ring of flat facets round a table. No facet shares its corners, so each one takes its own light.

## What Copia changed or added
- A medal can be taken out: it floats in front of the lid, turns under your finger and comes round to its face.
- The inside of the lid was empty. Now it shows the set, and tells the story of the medal you point at or hold.
- A medal that is not earned leaves its hole empty. Press the hole to read how to get it.
- Real buttons lie over the drawing, so keyboard and screen readers work. Colours, shapes and words are props.

## Known differences from the original
- The stones have more facets, and the lid carries your title and three stickers made from your medals.
