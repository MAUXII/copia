# Caffeine Curve

## Sources
- Primary: [caffeine tracker by Charles Postiaux](https://x.com/PostiauxCharles/status/2119801461278146758), found through
  [bencho.dev](https://bencho.dev/finds/postiauxcharles-caffeine-curve). Only the video was used. The code is our own.

## Mechanism
- **Curve**: each cup is taken up at 4 parts an hour and halves every 5 hours. The day is the sum of all cups, so moving
  one cup redraws everything after it.
- **Dots**: a grid with a pitch of 6.5 px on a canvas. A dot's size and light come from how far it is under the curve and
  how fresh the caffeine is: full until the crest, then gone with a time constant of 16 minutes, 46 for the chosen cup.
- **Trail**: every column eases to its new value on its own, up at a rate of 22, down at 9. Light comes fast and leaves
  slowly, so a dragged spike pulls a tail behind it.
- **Labels**: peak and bedtime hang from thin lines at the top. The peak is searched in steps of 4 minutes, so its line
  does not hop from dot to dot.

## What Copia changed or added
- Bedtime can be dragged too, and turns orange when more is left in you than the limit.
- Press the chart to add a cup there. Pull a cup down and let go to throw it away.
- Cups and bedtime are sliders for the keyboard: arrows move them 5 minutes, Delete removes a cup.
- The line at the bottom works out how late the last cup could be.
- Light theme. On a phone the peak label takes a second row, so the two never touch.

## Known differences from the original
- The model is a common textbook one, so its numbers differ from the video by a few mg.
