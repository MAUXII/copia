# Commit Terrain

## Sources
- Primary: [GitHub Terrain by Enzo Manuel Mangano](https://www.spottedinprod.com/reactiive), found on Spotted in Prod. Only the video was used. The code is our own.

## Mechanism
- **One draw call**: WebGL2 with one box, drawn once per day (3,710 for ten years). Every day knows two places, in the calendar and
  in the land, and the vertex shader moves it between them.
- **Fold**: one spring (95, 18.5) from 0 to 1 drives everything. The four cells of air between strips close, the board turns 45
  degrees, the camera sinks from straight above to 29 degrees, and the columns rise from the middle outwards, the edge 45 percent later.
- **Colour**: four steps between two greens. Half way the mix gets 28 percent more saturation, or it would turn grey.
- **Shade**: worked out once per day from its 24 neighbours: how far they stand above it. Valleys get darker, and so do the feet of
  every column. No real shadows are needed.
- **Fit**: calendar and land are both measured against the box, and the zoom goes from one to the other.

## What Copia changed or added
- On a wide box the calendar stands in two or three columns, and still closes into one land.
- The second layer melts in while the land stands: the hills grow out of the commits. The original only fades between the flat boards.
- Point at a day to lift it and read its number and date.
- Drag turns the land and it rests on the next corner. Arrows do the same, Enter folds.
- On a dark page the two greens trade places, so busy days glow.

## Known differences from the original
- The original has a fine grain over the page. We left it out.
