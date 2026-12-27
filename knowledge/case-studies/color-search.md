# Colour Search

## Sources
- Primary: colour search in the [Cosmos](https://www.cosmos.so) app. Only the clip was used.
- Found on: [Spotted in Prod](https://www.spottedinprod.com/apps/cosmos)

## Mechanism
- Each photo is drawn on 18 by 18 pixels and kept in Oklab. A photo scores by how many of its pixels are close to the colour. Lightness counts half.
- The answer comes in three steps, as in the original: grey seats, then sheets of colour, then photos, 45 ms apart.
- The picker is a square for saturation and brightness and a bar for the hue.

## What Copia changed or added
- The colours are read in the browser. No tags, no server.
- Press a photo to search its own strongest colour.
- The square works with arrow keys.

## Known differences from the original
- Cosmos searches millions of pictures. Ours searches the list that you give it.
- Photos from another site need CORS.
