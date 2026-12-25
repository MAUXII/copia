# Signed Badge

## Sources
- Primary: [signing a badge by Caleb Wu](https://x.com/saradu/status/2063037780239008179), found through
  [bencho.dev](https://bencho.dev/finds/caleb-badge-sleeve). Only the video was used. The code is our own.
- The portrait is from [Lummi](https://www.lummi.ai).

## Mechanism
- **Three steps**: sign, hold, saved. The second one starts 0.65 s after the pen lifts, if there is enough ink.
- **Pen**: points at least 0.08 em apart, joined through the middle of every two. They are stored in em, so the
  signature follows when the badge changes size. The card lies flat while the pointer is over the line.
- **Sleeve**: two clear sheets and a strip with a real hole in it, cut from below by `clip-path`. One value drives
  the cut, the thin line under the words and the card, which shrinks by 3.5 percent. Let go and it slides back up.
- **Turning**: springs for both tilts. After saving, a drag turns the badge, and the speed of the throw decides
  on which side it comes to rest.

## What Copia changed or added
- A strap drops in and takes the weight: the badge sinks a little, swings, and hangs from it.
- A back, with a bar code made from the name.
- `onSave` gives the signature as SVG. A handle can sign, hold and reset from code.
- With a keyboard, Enter signs with your name, holding Enter closes the sleeve, and Enter then turns the badge.

## Known differences from the original
- The two buttons on the card are gone. In their place are small notes about what the pass is good for.
