# Splitting Actions

## Sources
- Primary: [Splitting Actions by Nitish Khagwal](https://x.com/nitishkmrk/status/2104845688052031566), found through
  [memorabl.es](https://memorabl.es/work/splitting-actions). Only the video was used. The code is our own.
- The three portraits in the demo are from [Lummi](https://www.lummi.ai).

## Mechanism
- **Who becomes what**: the pressed button turns into the first choice, and its neighbour turns into the round button
  that goes back. Every other choice buds out of the round one, small at first, and slides out from under it.
- **One line of pills**: they all sit on the same middle line, so the liquid outline is one height for every x. The
  heights come from a smooth minimum of the pill distances, found by halving. The result is a path, so the edge is
  sharp and can carry a hairline, a light upper lip and a shadow. A blur filter would turn those to mud.
- **When it melts**: two pills join when the gap is under half the `goo` value. At rest the gap is 0.45 em and `goo`
  is 0.7 em, so they only touch while they swing.
- **Motion**: position, width and half height each have a spring (330, damping from `bounce`). Words change with a
  0.35 em blur in 0.24 s.

## What Copia changed or added
- A choice can split again, as deep as you like. The last one turns the whole row into one pill with the answer.
- Any number of buttons at rest. Arrow keys walk along the row and Escape goes one step back.
- Presses in the middle of a split are fine: every pill goes on from where it is.
- Bounce, goo, how long the answer stays, and every colour are props.

## Known differences from the original
- Our choices lead on to people. In the video they are the last step.
