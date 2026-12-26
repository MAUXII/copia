# Photo Drum

## Sources
- Primary: [post](https://x.com/gabriell_lab/status/2080660215037415927) by Gabriel. No code was found, so this is rebuilt from the clip.
- Found on: [Bencho](https://bencho.dev/finds/gabriel-image-drum)

## Mechanism
- Each photo is a plane of 28 parts, bent to its piece of the drum in three.js. A shader cuts the round corners and crops the photo.
- The camera is 21 degrees below, so the front stands high and the inside of the back shows under it, 55% darker and not mirrored.
- A throw runs out, and under 0.55 radians a second the nearest photo pulls the drum to the front.

## What Copia changed or added
- A press brings that photo round by the short way. Arrow keys turn one photo.
- The photo under the pointer rises, and the view leans to the pointer.
- Gap, speed, tilt and shade are props.

## Known differences from the original
- The original has eight photos. Ours takes any number.
