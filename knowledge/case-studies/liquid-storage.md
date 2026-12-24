# Liquid Storage

## Sources
- Primary: [storage bar by Alim Joldaspayev](https://x.com/alimdesigner_/status/2111076529421635891), found through
  [bencho.dev](https://bencho.dev/finds/alimdesigner_-liquid-storage). Only the video was used. The code is our own.

## Mechanism
- **Surface**: 96 columns, each tied to its neighbours by a spring (13000) and weakly to the resting level (16), stepped
  120 times a second. With a weak pull to the level, waves travel from wall to wall instead of bobbing in place.
- **Push**: the bar follows the hand on a spring, and its acceleration pushes the liquid. Half of the push leans the whole
  surface, the other half acts only at the walls, which is where a real wave starts.
- **Colours**: the cuts between the parts lean with the liquid at the top and stay put at the bottom.
- **Volume**: what rises on one side is taken from the other, and a wave that hits the ceiling throws a few drops.
- **Pointed part**: a swell of 17 % of the height with soft edges, while the others fade to 36 %.

## What Copia changed or added
- Every part can be emptied and poured back from the legend, not only the cache.
- Move the pointer through the bar and the surface follows it.
- `tilt` rocks it from code, for a scroll position or the lean of a phone.
- Light theme, a plain bar before the script loads, thickness and strength as props.

## Known differences from the original
- The original shakes the whole card. Here the bar itself is pulled, up to 90 px, so it can sit in any layout.
