# QR Maker

## Sources
- Started from: the QR screen of the [Family](https://www.spottedinprod.com/apps/family) app, seen on Spotted in Prod. Only the clip was used.

## Mechanism
- The encoder is in the file: byte mode, versions 1 to 10, error correction H, all eight masks scored by long runs and solid squares.
- Level H can lose about 30 percent of the code. The picture in the middle hides less than a tenth.
- Every module is a rect. Size, radius and colour change in CSS, with a delay of 16 ms for each module of distance from the centre, so a change runs outwards as a ripple.
- Lines are dots that reach over to their right neighbour, so dots and lines share the same shapes.

## What Copia changed or added
- Three kinds of dots, three kinds of eyes, five colours, a picture of your own in the middle.
- Save writes an SVG with paper and a quiet edge of four modules.

## Known differences from the original
- The app has a slider for the shape of the dots and gradients. Ours has three shapes and plain colours.
- Checked by sampling every look and decoding the result with OpenCV. The data reads in all of them. OpenCV does not find round eyes by itself, so scan your own look with a phone before you print it.
