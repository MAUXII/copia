# Swipe to Send

## Sources
- Primary: [Swipe to Send by Yogi Suria](https://memorabl.es/work/swipe-to-send), filmed on a phone. Only
  the video was used. The shader and the code are our own.

## Mechanism
- **One shader, six numbers**: `rest`, `glow`, `arrow`, `rise`, `halo`, `edge`. The drag sets `glow`, and short
  tweens play the others.
- **Rest light**: a pool shaped like the button (distance to a segment), stretched upwards and broken by the
  same mist. It follows the button, and widens from 0.10 to 0.19 of the short side with the pull. While it
  only waits, one frame in two is drawn; with reduced motion it stands still.
- **Arrow**: two segments and a stem as distances, with a tight core, wide air around it and wisps of noise
  below. Leaving, it starts where the button was let go, then climbs from 0.5 to 1.35 of the height in 0.5 s.
- **Halo**: a ring that opens in 0.95 s while the receipt sharpens inside it. Its light then stays on the
  edge of the stage, turning slowly.
- **Two colours** swap sides with a slow turn. It is a direction divided by `length + 0.45`, not `atan`: an
  angle has no value at its centre, and the colours pinched into a visible point there.
- **Light page**: white light cannot be seen on white, so the core gets deeper instead of whiter.

## What Copia changed or added
- It fills its container instead of sitting in a small card.
- A light behind the button before you touch it, so the button looks like it can be pulled.
- The amount sits in the middle, sized to its number of digits, and the button comes closer to it on tall stages.
- `onSend` can return a promise. The arrow waits for it, and falls back if it rejects.
- A tap never sends: the button only hops to show the way. A key press does, and plays the whole trip.

## Known differences from the original
- No tilt from the phone's motion sensor, and no table of fees.
