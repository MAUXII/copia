# Melting Title

## Sources
- Primary: [Gooey Title by Dwayne](https://x.com/dwayneferdib/status/2124505490000593150), found through
  [memorabl.es](https://memorabl.es/work/gooey-title). Only the video was used. The code is our own.

## Mechanism
- **Distance**: the title is drawn on a canvas and turned into a distance field, so the shader knows for every pixel how far
  the nearest letter is. Letters far from the drop come from a sharp copy and stay crisp.
- **Joining**: letters and drop are merged with a smooth minimum. Its reach is 0.27 em: at that distance the letters swell,
  closer by they throw a bridge of ink.
- **Melting**: near the drop the letters are looked up at a shifted place, drawn towards it and sagging in uneven drips.
  When it leaves, the shift goes to zero and the letters are whole again.
- **Drop**: a spring follows the route or the pointer, and two smaller drops follow it, so it stretches when it hurries.

## What Copia changed or added
- The drop follows your pointer.
- A press splashes it into smaller drops that are drawn home through the letters.
- `dropColor` gives the drop a colour of its own, which mixes into the letters it touches.
- Any font and text. The real title stays in the page for readers and search engines.

## Known differences from the original
- The original's drop has a darker core. Ours is one even shade.
