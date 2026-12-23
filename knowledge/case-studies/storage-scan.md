# Storage Scan

## Sources
- Primary: [the disk scanner by kshvbgde](https://x.com/kshvbgde/status/2120782192385355974), found
  through the finds of bencho.dev. Only the video is public. The code is our own.

## Mechanism
- **Bar**: one canvas, a 4 px grid. Each kind of file has a slow noise field cut into dots by a 4x4
  ordered dither, a glowing rim and a few random white sparks.
- **Scan**: a front crosses the used space. Progress is part ease, part line, part small wave, so it
  stalls and catches up as a real disk does. The dots right behind the front are still white.
- **Numbers** are written straight to the page each frame from the same values as the bar, so text and
  picture never disagree and React does not render per frame.
- **Clearing**: the part shrinks from its right face, which is bitten by per-row noise. About 300
  specks a second leave it, rise, sway and fade. What is on its right slides left with it.
- The canvas is 46 px taller than the bar on both sides, so dust can leave it.

## What Copia changed or added
- `onClear` can return a promise: the ending waits for it, and the blocks come back if it rejects.
- Point at the bar itself, not only at the list.
- Light theme, narrow layout, keyboard, spoken results. It only draws while it is on screen.

## Known differences from the original
- The reference is dark only.
