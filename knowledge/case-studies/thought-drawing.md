# Thought Drawing

## Sources
- Primary: [Visual agent thinking by Shridhar Athinarayanan](https://x.com/shridharathi/status/2113255894423158914), found through
  [memorabl.es](https://memorabl.es/work/visual-agent-thinking). Only the video was used. The code is our own.

## Mechanism
- **Shapes**: eight objects written as distance fields in one shader. Two of them can be mixed, which makes the change from one to the next.
- **Dots**: the shader draws a tiny picture, one pixel for each dot. The page reads it back and puts a square where an 8 by 8 Bayer pattern lets it through. The dots stay on their grid while the object turns, which gives the printed look.
- **A change**: 30% of the dots leave their place in the middle of a change and come back, so the drawing falls apart and gathers.
- **Shading in the dark**: light is turned round, so lit sides hold more dots in both themes.
- **Compile time**: the ray and the four samples for the light share one call of the scene in one loop. With five calls the compiler copied all shapes five times and took many seconds on Windows; now it takes about half a second and does not block the page.

## What Copia changed or added
- Drag to turn the drawing by hand.
- Every earlier thought can be pointed at, and the drawing goes back to it.
- `shape` is a name per step, so the drawing follows what the agent does.

## Known differences from the original
- The shapes are simpler than those in the video, which look like real models.
