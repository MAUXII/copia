# Route Draw

## Sources
- Primary: the stats screen of the Any Distance app. Rebuilt from a screen recording. No code was read.
- Found on: [Spotted in Prod](https://www.spottedinprod.com/staff-picks/32)

## Mechanism
- One number from 0 to 1 drives all: the route (`stroke-dashoffset`), the line of the chart (`clip-path`), both points and the distance.
- The route follows the distance, not the time, so it stops on days without a run, as the line does.
- A new city jumps to 0 and draws in 1.7 s. The old map gets a little smaller while it fades.

## What Copia changed or added
- Run over the chart and the point goes along the way. Leave it and it runs to the end.
- Arrow keys do the same in small steps.
- Maps are plain SVG paths, so no map service and no key are needed.

## Known differences from the original
- The cities of the demo are drawn by a small program. They are not real maps.
