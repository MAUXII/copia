# Money Pull

## Sources
- Primary: [money drag by Martin Strba](https://x.com/m_strba/status/2103104160472129847), found through
  [bencho.dev](https://bencho.dev/finds/martin-money-pull). Only the video was used. The code is our own.
- The portraits in the demo are free photos from [Lummi](https://www.lummi.ai), credited in `meta.json`.

## Mechanism
- **One liquid**: rings, neck and drops are circles and a tapered capsule in one distance field, melted together
  with a polynomial smooth minimum (24 to 34 units). Marching squares on a 4 unit grid turn it into a single SVG
  path every frame, so edges stay sharp at any size and the colour can be anything.
- **Neck**: 22 units thick at rest, thinner in the middle the further the drop goes. At 190 units it breaks and
  leaves a tip on both sides and a bead, which shrink away in about 0.3 s.
- **Drop**: a spring to the hand (900, 48) while held, a loose one (190, 15) on the way home. It is drawn under the
  faces, so it slides in behind them. Its size follows the sum.
- **Landing**: the ring swells by a kick to its radius, both balances count for half a second, and 0.4 s later the
  next drop grows out of your face.

## What Copia changed or added
- Hold the drop between two friends: it waits beside them, grows an arm to each (the melting radius goes from 34 to
  80 units), says "2 × $28", and splits when you let go.
- Press the sum somebody got and the last payment flows back.
- The drop refuses with a shake when you do not have that much. A press on a face pays without a drag, arrow keys
  change the sum, and Escape calls the drag off.

## Known differences from the original
- Adding and removing people, and dragging one friend on another to make a group, are left out.
