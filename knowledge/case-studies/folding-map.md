# Folding Map

## Sources
- Primary: [Fabric map component](https://x.com/AdityaSur11/status/2127319220728074315) by Adi, seen on [DesignBookmark](https://designbookmark.com/inspirations/interface/fabric-map-component-adityasur11). No code was published: rebuilt from the clip.

## Mechanism
- The sheet is 360 x 240, folds in three across and once up, 134px from the top, so a strip of the back stays visible above the cover.
- One grid of 61 x 41 points in three.js, drawn twice: the front side carries the map, the back side the cover and the texts of the two flaps. Both are printed on a 2D canvas at 2x or more.
- `pose()` says where every point is for one moment of the fold, 0 to 1. The lower part swings down first (0 to 0.44), then the right flap (0.3 to 0.76), then the left one (0.54 to 1). 1.3 s to open, 1.15 s to shut.
- A flap is not a door: its angle is worked out per point, with a lag of 0.62 along the flap, so the bend starts at the crease and the free edge trails. The bend has a radius that wraps the layers inside it (4.1px for the three layers, about 1 to 2px for one).
- On top of the pose runs a small cloth: 120 steps a second, each point pulled to its pose and tied to its neighbours (stretch, shear and a long link that only resists bending). While three layers deep the pull is 0.8, so nothing pokes through. For a single flap it is 0.34, which leaves it soft.
- Grabbing frees the sheet within 60px of the hand and holds it more and more firmly up to 250px. A small upward push in a fan around the hand gathers it in folds; without it a grid this regular stays too smooth.
- A passing pointer gives nearby points a kick, eight times stronger at the rim than in the middle. Afterwards the pull stays weak for about a second, or the waves would die at once.
- The light adds up to exactly 1 on a flat sheet, so the open map has its own colour. The shader adds sheen only where the cloth bends towards the light. Shadows are real, on the sheet and on the page.
- The land is drawn on a 180 x 120 canvas: edge cells become the stepped coast, and an ordered 4 x 4 dither turns the height of the hills into dots.

## What Copia changed or added
- The folded map can be pulled open by hand: 190px of travel is the whole way, and past a third it finishes on its own.
- The city, Port Alder, is made up. The map is data: land, hills, bridges, places and the walk are props.
- Pressing a place drops the pin there and opens a small card that rides on the cloth.
- Every place is a button for the keyboard, Escape folds the map, and reduced motion skips the folding.
- Without WebGL the same print is shown flat and everything but the cloth still works.

## Known differences from the original
- The clip wrinkles a little more finely when a corner is dragged far. A finer grid would do it, at a cost in every frame.
- The coast is simpler than the real one in the clip, and there are no contour lines.
- The clip shows a dark sheet only. The pale one for light pages is ours.
