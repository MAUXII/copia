# Angry Sliders

## Sources
- Primary: [sliders by gsimone](https://x.com/ggsimm/status/2099497518627184949), found through
  [bencho.dev](https://bencho.dev/finds/gsimone-angry-sliders). Only the video was used. The code is our own.

## Mechanism
- **Two sliders in one**: up to 9 px off the track the knob slides as usual. From there to 33 px the value goes over to
  the sling, so the mark sweeps across and never jumps. The filled part goes back to where the knob was.
- **Sling**: the band gives at most 58 px however far the hand goes. The shot is as long as the pull sideways times the
  pull down, like a real throw, and as high as the pull down squared.
- **Drawing**: two bands from a small fork to the sides of the knob, 22 dots along the arc, a mark with the value where
  it will land. All of it is SVG moved without React.
- **Flight**: a short pull through the fork, the arc, a squash, two small hops and a little dust. The filled part of the
  track catches up at the end.

## What Copia changed or added
- The ends are walls: a shot that is too long bounces back, and the dots show it before you let go.
- A hard landing makes the knobs of the other rows jump.
- Pull up and it shoots the other way round. Escape calls the shot off.
- Arrow keys step, Home and End leap, a press on the track leaps there, a double press goes back to the start.

## Known differences from the original
- The arc is a little flatter, so the sum of all rows stays in view.
