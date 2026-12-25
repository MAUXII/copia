# Effort Slider

## Sources
- Primary: [effort slider by Manu Arora](https://x.com/mannupaaji/status/2122303638857228706), found through
  [bencho.dev](https://bencho.dev/finds/mannupaaji-effort-slider). Only the video was used. The code and the face are our own.

## Mechanism
- **Gooey neck**: the track and a circle share an SVG filter (blur, then a steep alpha). As the circle rises the neck
  stretches and snaps. The crisp shapes are put back on top.
- **Springs, no timeline**: thumb (900, 52), head (210, 19), lift (300, 20). The head is slower than the thumb, so it
  lags, and its speed tilts it by up to 30 degrees.
- **Pull**: past an end, the track gives `26 * (1 - exp(-d / 80))` px and gets thinner, and the head lets go of it.
- **Heat**: on the last level a gradient floods the track, and turbulence displaces it with a new seed 14 times a second.
- **Face**: eyes, lids, brows and mouth are curves of one number, the effort. It dozes, wakes, smiles, frowns, then panics.

## What Copia changed or added
- One drawn face instead of the original's photos, so every point between two levels has its own look. `faces` still
  takes your own pictures.
- Arrow keys, Page Up, Page Down, Home and End, and the level's name for screen readers.
- Any number of levels. Reduced motion keeps the face and drops the shake.
- No frames are drawn once it rests, except on the last level, which keeps shaking.

## Known differences from the original
- The original swaps meme photos with a blur. We do not ship those photos.
