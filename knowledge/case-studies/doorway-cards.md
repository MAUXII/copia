# Doorway Cards

## Sources
- Primary: [post](https://x.com/adriankuleszo/status/2128308269613736088) by Adrian, found on [DesignBookmark](https://designbookmark.com/inspirations/web/doorway-hover-states-adriankuleszo). No code was published: rebuilt from the clip.

## Mechanism
- Each card is about 0.54 as wide as it is tall, with 6 px between them. A small number and a heading sit at the top, the drawing stands on a dotted floor line at 87% of the height, and a line of small capitals between two arrows closes it.
- Drawing and scene share one 300 x 552 sheet, so they line up exactly. Pointing at a card crossfades them in about 280 ms, together with the text colour. The last lit card stays lit.
- The page takes the scene's main colour, and so do the dots on the other cards.
- The original scenes are pictures. Ours are drawn in SVG: mitred panels with a different shade on each edge, brass gradients, blurred contact shadows, light pools screened on top and a fine grain.

## What Copia changed or added
- Lamps on their own layer. They flicker on over 750 ms, starting a quarter of the way in, once the scene is there.
- Three doors of our own: a townhouse, a brass lift and a theatre. Pass your own `{ Line, Scene, Lamps, color }` for others.
- Focus lights a card like the pointer does, and the arrow keys walk along the row.
- The two arrows close in on the words of a lit card.

## Known differences from the original
- The original shows a hotel trolley, a front door, a server rack and a shop. We drew only doors, and three of them.
- The page tint is in the demo: use `onActiveChange` and `art.color` to colour your own page.
- The scenes are illustrations, not photographs.
