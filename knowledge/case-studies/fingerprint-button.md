# Fingerprint Button

## Sources
- Primary: [post](https://x.com/unrootdesign/status/2095546630313304351) by Adam Kowalski (@unrootdesign). No code was found, so this is rebuilt from the clip.
- Found on: [Memorables](https://memorabl.es/work/realistic-button)

## Mechanism
- The key is two layers: a dark side that stands still and a face that goes down 5 px in 60 ms and comes back in 260 ms with a small overshoot.
- A print is 25 loops around a core on a small canvas, with broken lines and soft edges. It is blended as light (`screen`).
- Prints fade over 14 s, drawn ten times a second. At most five stay.

## What Copia changed or added
- Every print is drawn from a number, so no two are the same. The original seems to use one picture.
- The face leans up to 3 degrees to the place that you press.
- Colour, depth and fade are props. Keyboard presses sink it, and leave no print.

## Known differences from the original
- The hand cursor of the clip is not included.
