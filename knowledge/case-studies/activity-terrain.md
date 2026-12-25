# Activity Terrain

## Sources
- Primary: [Activity Terrain](https://kokonutui.com/docs/cards/activity-terrain) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.
- Strips that close into one land: [GitHub Terrain by Enzo Manuel Mangano](https://www.spottedinprod.com/reactiive). Only the video was used.

## Mechanism
- One 2D canvas. Each day is a box projected by hand (yaw, pitch, no perspective), sorted back to front, with only the faces that look at the camera drawn: top, front 22% darker, side 38% darker.
- Flat is a pitch of 0, the terrain 56 degrees with an 18 degree turn. Pitch is a critically damped spring (stiffness 140). The board is refitted to the canvas on every frame.
- Height is `0.06 + norm^0.85 * 4.2` cells. Columns rise in a wave from where you grabbed, the far end lagging by 0.7 of the rise, each with a small overshoot (easeOutBack, 1.4).
- Dragging turns 0.32 degrees per px and tilts 0.36. Past 38 degrees of turn it gives like rubber. Let go and the spin halves every 0.16 s; the edge pulls back at stiffness 180.
- The view it lands on is where the throw is heading: pitch plus 0.15 s of its speed, against half the terrain's tilt.
- The day under the pointer lifts 0.45 cells on a bouncy spring (400, 70% damping). Month and weekday labels fade as the board rises.
- With `wrap`, a longer history folds into strips of that many weeks. Flat, 1.7 cells of air lie between two strips. The air closes with the rise, so three years become one land.

## What Copia changed or added
- `wrap` for several years, with the year at the start of each strip and only as many months as fit.
- `flat` and `onFlatChange` control the view. If the parent refuses a change, the board swings back.
- Shift with the arrows turns the board 10 degrees or tilts it; before, the keyboard could not turn it.
- `color` (steps below mixed at 15, 38 and 70%), `emptyColor`, `accentColor`, in any CSS colour format. `unit`, `label` and `legend`.
- Fix: new `data` of the same length did not repaint, and the day being read kept its old count.
- Fix: the theme was only watched on `<html>`, so a theme class on any other ancestor left the old colours.
- Fix: with reduced motion the flat view stayed turned by 18 degrees.
- Fix: pointer positions were off when a parent scales the board, and a second finger stole the drag.
- Fix: the board had `role="img"`, which keeps screen readers from passing the arrow keys on.

## Known differences from the original
- Restyled surface: one soft tone, no border. The count is the heading, its description the quiet line under it, and the view switch has a sliding thumb. The two palest steps are a little stronger to show on that tone.
- The title is now only the accessible name. `data` and `endDate` are required; the sample data lives in the demo.
