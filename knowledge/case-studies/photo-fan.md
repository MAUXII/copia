# Photo Fan

## Sources
- Primary: [post](https://x.com/CorentinBerndu/status/2128940904920551502) by Corentin Bernadou. No code was found, so this is rebuilt from the clip.
- Found on: [Memorables](https://memorabl.es/work/a-study-of-a-fan)

## Mechanism
- Every photo is a sheet of 26 x 32 parts in three.js. All turn around one point below the left corner, 6.2 degrees apart.
- The pull is a vector: speed plus distance from the seat. Points behind the finger, along that vector, roll up and stay behind. The slope gives the shade.
- Past 0.75 of the sheet's half width, or faster than 4.5 a second, it flies off, falls, and comes back at the end of the fan.

## What Copia changed or added
- The bend starts where you hold the sheet.
- It is thrown with your own speed. A small pull lets it come back.
- Arrow keys throw it left or right, and the name of the photo is read out.

## Known differences from the original
- The original has more photos and a harder light on the paper.
