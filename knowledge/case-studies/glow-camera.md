# Glow Camera

## Sources
- Primary: [the camera in Genie](https://www.spottedinprod.com/apps/genie/793), found on Spotted in Prod. Only the video was used. The code is our own.
- The photos are free pictures from Lummi, credited in `meta.json`.

## Mechanism
- **One value**: 0 is put away, 1 fills the screen. The pull, the spring and the closing all move it. A small case comes out under the top edge first, then it gets wider and wider.
- **Light**: a WebGL shader. Colour runs through a curved field in bands of dark, cool, pale and warm, and bends near the edges as in a lens. While it opens the light leaves the middle and stays along the edge.
- **Window**: the scene keeps its place on the screen, so the case is a window onto it and never stretches the picture.
- **Page**: it moves down a little and blurs with the pull. 230 px of pull open the camera.

## What Copia changed or added
- The picture you take drops back into the page, in the place where the next message goes.
- `live` uses the real camera, and only while it can be seen.
- The wheel, a button for the keyboard, and Escape.

## Known differences from the original
- The original is an app with its own camera screen. Copia shows a shutter and a close button.
