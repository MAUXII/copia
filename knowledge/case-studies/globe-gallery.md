# Globe Gallery

## Sources
- Primary: [Globe Gallery by Osmo](https://www.osmo.supply/resource/globe-gallery). Only the video was used. The code is our own.

## Mechanism
- **Tiles**: the globe is cut into bands. Each band gets as many tiles as its circle can hold at the same shape, and every second band is shifted by half a tile.
- **One draw**: all tiles are one mesh with the photos in a texture array, so there are no seams between photos. Corners are cut in the shader. The far half is drawn first and fades into the page.
- **Turning**: a drag turns it, a throw keeps going and slows to the resting speed. It leans back to its tilt.
- **Lifting**: pressing a photo finds the copy that needs the least turning, turns the globe to it, and mixes that tile from bent on the globe to a flat card in front of it.

## What Copia changed or added
- Pressing a photo brings it out while the rest steps back. The original only spins.
- Tiles land one by one the first time.
- Arrow keys walk through the photos, Escape puts the photo back. The name of the photo is read out.
- The far side takes the colour of the page, in both themes.

## Known differences from the original
- The original keeps the globe on black. Here it stands on the page.
