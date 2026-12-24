# Progress Button

## Sources
- Primary: [progress button by Aviral](https://x.com/aviralj02/status/2109600408251584896), found through
  [bencho.dev](https://bencho.dev/finds/aviralj02-progress-button). Only the video was used. The code is our own.

## Mechanism
- **One outline**: a pill and a circle in a distance field with a smooth minimum, walked by marching squares into one
  SVG path. The path is the shape and also the clip of the fill. The melting radius shrinks as the drop moves away, so
  the neck gets thin and snaps. At rest it is almost zero, or the drop inside would make the pill bulge.
- **Springs**: the width follows the measured word (420, 32), the drop leaves with a bounce (250, 21) and comes back
  without one (250, 30). Both stay centred as a pair.
- **Words**: each letter is keyed by its place and itself, so "Updat" stays and only "e", "ing" and "ed" blur over.
- **Arrow**: falls out of a small window and comes back in at the top, once every 1.05 s.
- **Stop**: the fill runs back to the left quickly instead of vanishing.

## What Copia changed or added
- `task` runs real work with progress and an `AbortSignal`. Stop aborts it.
- A second press pauses. `await report(0.4)` waits too, so a real task stops with it.
- When the work fails the button turns red, shakes and offers another try.

## Known differences from the original
- On light pages the button is dark. The original only shows the dark page.
